import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
import { sendPaymentAccessEmail } from "../_shared/payment-email.ts";

const encoder = new TextEncoder();

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

async function sha256(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(value));
  return Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function randomAccessKey() {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes).map((byte) => byte.toString(16).padStart(2, "0")).join("").toUpperCase();
}

function mapPaymentStatus(event: string, status?: string) {
  if (event === "PAYMENT_RECEIVED") return "received";
  if (event === "PAYMENT_CONFIRMED") return "confirmed";
  if (event === "PAYMENT_OVERDUE") return "overdue";
  if (event === "PAYMENT_REFUNDED") return "refunded";
  if (event === "PAYMENT_CHARGEBACK_REQUESTED") return "chargeback";
  if (status === "RECEIVED") return "received";
  if (status === "CONFIRMED") return "confirmed";
  if (status === "OVERDUE") return "overdue";
  return "created";
}

function isUniqueViolation(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  if (err.code === "23505") return true;
  const msg = (err.message ?? "").toLowerCase();
  return msg.includes("duplicate key") || msg.includes("unique constraint");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Metodo nao permitido" }, 405);

  const webhookSecret = Deno.env.get("ASAAS_WEBHOOK_SECRET") ?? Deno.env.get("PAYMENT_WEBHOOK_SECRET");
  const receivedSecret =
    req.headers.get("asaas-access-token") ??
    req.headers.get("x-asaas-token") ??
    req.headers.get("x-webhook-secret");

  // Fail-closed: sem secret configurado, nenhum webhook é aceito.
  if (!webhookSecret || receivedSecret !== webhookSecret) {
    return json({ error: "Webhook nao autorizado" }, 401);
  }

  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    (Deno.env.get("SB_SECRET_KEY") ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"))!,
  );

  let eventId: string | null = null;
  try {
    const payload = await req.json();
    const eventType = String(payload.event ?? "unknown");
    const payment = payload.payment ?? {};
    const providerPaymentId = payment.id ?? null;
    const providerSubscriptionId = payment.subscription ?? null;
    const status = mapPaymentStatus(eventType, payment.status);
    const providerEventId = payload.id != null ? String(payload.id) : null;

    // Replay rápido se já processado (melhor esforço; corrida coberta pelo UNIQUE 078)
    if (providerEventId) {
      const { data: duplicate, error: dupErr } = await admin
        .from("payment_webhook_events")
        .select("id, processed")
        .eq("provider", "asaas")
        .eq("provider_event_id", providerEventId)
        .maybeSingle();
      if (dupErr) throw dupErr;
      if (duplicate?.processed) return json({ ok: true, already_processed: true });
      if (duplicate && !duplicate.processed) {
        // Evento existe mas falhou antes — reprocessa usando o mesmo id
        eventId = duplicate.id;
      }
    }

    if (!eventId) {
      const { data: event, error: eventError } = await admin
        .from("payment_webhook_events")
        .insert({
          provider: "asaas",
          event_type: eventType,
          provider_event_id: providerEventId,
          provider_payment_id: providerPaymentId,
          provider_subscription_id: providerSubscriptionId,
          payload,
        })
        .select("id")
        .single();

      if (eventError) {
        // Corrida: outro worker inseriu o mesmo evento
        if (isUniqueViolation(eventError) && providerEventId) {
          const { data: raced } = await admin
            .from("payment_webhook_events")
            .select("id, processed")
            .eq("provider", "asaas")
            .eq("provider_event_id", providerEventId)
            .maybeSingle();
          if (raced?.processed) return json({ ok: true, already_processed: true });
          if (raced) eventId = raced.id;
          else throw eventError;
        } else {
          throw eventError;
        }
      } else {
        eventId = event.id;
      }
    }

    if (!providerPaymentId) throw new Error("Evento sem payment.id");

    const { data: order, error: orderErr } = await admin
      .from("payment_orders")
      .select("*")
      .eq("provider", "asaas")
      .eq("provider_payment_id", providerPaymentId)
      .maybeSingle();
    if (orderErr) throw orderErr;
    if (!order) throw new Error(`Pedido nao encontrado para pagamento ${providerPaymentId}`);

    const paid = status === "confirmed" || status === "received";
    const update: Record<string, unknown> = {
      status,
      provider_subscription_id: providerSubscriptionId,
      raw_payload: payload,
      updated_at: new Date().toISOString(),
    };
    if (paid) update.paid_at = new Date().toISOString();

    const { error: orderUpdErr } = await admin
      .from("payment_orders")
      .update(update)
      .eq("id", order.id);
    if (orderUpdErr) throw orderUpdErr;

    if (paid) {
      const { data: existingEntitlement, error: entSelErr } = await admin
        .from("payment_entitlements")
        .select("id")
        .eq("order_id", order.id)
        .maybeSingle();
      if (entSelErr) throw entSelErr;

      if (existingEntitlement) {
        const { error: markErr } = await admin
          .from("payment_webhook_events")
          .update({ processed: true, processed_at: new Date().toISOString(), processing_error: null })
          .eq("id", eventId);
        if (markErr) throw markErr;
        return json({ ok: true, already_processed: true });
      }

      const accessKey = randomAccessKey();
      const codeHash = await sha256(accessKey);
      const durationDays = Number(order.duration_days ?? order.plan_snapshot?.duration_days ?? 90);
      const startsAt = new Date();
      const endsAt = new Date(startsAt.getTime() + durationDays * 24 * 60 * 60 * 1000);
      const activationKeyExpiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();

      const { data: key, error: keyError } = await admin
        .from("access_keys")
        .insert({
          code_hash: codeHash,
          email: order.email,
          product: "radar_eleitoral",
          role: "admin",
          expires_at: activationKeyExpiresAt,
        })
        .select("id")
        .single();
      if (keyError) throw keyError;

      const { error: entInsErr } = await admin.from("payment_entitlements").insert({
        order_id: order.id,
        email: order.email,
        product: "radar_eleitoral",
        plan_code: order.plan_code,
        status: "active",
        access_key_id: key.id,
        starts_at: startsAt.toISOString(),
        ends_at: endsAt.toISOString(),
        limits: order.plan_snapshot?.limits ?? {},
      });

      if (entInsErr) {
        // Corrida: outro worker criou entitlement — não marca processed sem saber estado
        if (isUniqueViolation(entInsErr)) {
          const { error: markRace } = await admin
            .from("payment_webhook_events")
            .update({ processed: true, processed_at: new Date().toISOString(), processing_error: null })
            .eq("id", eventId);
          if (markRace) throw markRace;
          return json({ ok: true, already_processed: true });
        }
        throw entInsErr;
      }

      const emailResult = await sendPaymentAccessEmail({
        accessKey,
        checkoutUrl: order.checkout_url,
        durationDays,
        email: order.email,
        planName: order.plan_snapshot?.name ?? order.plan_code,
      });

      const { error: auditErr } = await admin.from("audit_logs").insert({
        acao: "payment:approved_access_key_generated",
        tabela: "payment_orders",
        registro_id: order.id,
        dados_novos: {
          email: order.email,
          plan_code: order.plan_code,
          provider_payment_id: providerPaymentId,
          access_key_id: key.id,
          access_key_preview: `${accessKey.slice(0, 6)}...${accessKey.slice(-4)}`,
          access_key_email_sent: emailResult.ok,
          access_key_email_skipped: emailResult.ok ? false : emailResult.skipped,
          access_key_email_reason: emailResult.ok ? null : emailResult.reason ?? null,
        },
      });
      if (auditErr) {
        console.error("[payment-webhook] audit_logs insert:", auditErr.message);
      }

      // Não marca processed=true se e-mail foi skipped por config ausente?
      // Mantém processed=true (entitlement criado) — e-mail skip é pendência operacional (Resend).
      // Motivo: reprocessar geraria UNIQUE no entitlement. Outbox/reenvio é G futuro.
    }

    const { error: finalMarkErr } = await admin
      .from("payment_webhook_events")
      .update({ processed: true, processed_at: new Date().toISOString(), processing_error: null })
      .eq("id", eventId);
    if (finalMarkErr) throw finalMarkErr;

    return json({ ok: true });
  } catch (error) {
    if (eventId) {
      const { error: failMarkErr } = await admin
        .from("payment_webhook_events")
        .update({
          processed: false,
          processing_error: error instanceof Error ? error.message : "Erro no webhook",
          processed_at: new Date().toISOString(),
        })
        .eq("id", eventId);
      if (failMarkErr) {
        console.error("[payment-webhook] fail mark:", failMarkErr.message);
      }
    }
    return json({ error: error instanceof Error ? error.message : "Falha no webhook" }, 500);
  }
});
