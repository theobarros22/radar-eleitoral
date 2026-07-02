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

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Metodo nao permitido" }, 405);

  const webhookSecret = Deno.env.get("ASAAS_WEBHOOK_SECRET") ?? Deno.env.get("PAYMENT_WEBHOOK_SECRET");
  const receivedSecret =
    req.headers.get("asaas-access-token") ??
    req.headers.get("x-asaas-token") ??
    req.headers.get("x-webhook-secret");

  // Fail-closed: sem secret configurado no ambiente, nenhum webhook e aceito.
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

    // Replay: o mesmo provider_event_id ja processado nao gera novo processamento.
    if (payload.id) {
      const { data: duplicate } = await admin
        .from("payment_webhook_events")
        .select("id")
        .eq("provider", "asaas")
        .eq("provider_event_id", payload.id)
        .eq("processed", true)
        .maybeSingle();
      if (duplicate) return json({ ok: true, already_processed: true });
    }

    const { data: event, error: eventError } = await admin
      .from("payment_webhook_events")
      .insert({
        provider: "asaas",
        event_type: eventType,
        provider_event_id: payload.id ?? null,
        provider_payment_id: providerPaymentId,
        provider_subscription_id: providerSubscriptionId,
        payload,
      })
      .select("id")
      .single();
    if (eventError) throw eventError;
    eventId = event.id;

    if (!providerPaymentId) throw new Error("Evento sem payment.id");

    const { data: order } = await admin
      .from("payment_orders")
      .select("*")
      .eq("provider", "asaas")
      .eq("provider_payment_id", providerPaymentId)
      .maybeSingle();

    if (!order) throw new Error(`Pedido nao encontrado para pagamento ${providerPaymentId}`);

    const paid = status === "confirmed" || status === "received";
    const update: Record<string, unknown> = {
      status,
      provider_subscription_id: providerSubscriptionId,
      raw_payload: payload,
      updated_at: new Date().toISOString(),
    };
    if (paid) update.paid_at = new Date().toISOString();

    await admin.from("payment_orders").update(update).eq("id", order.id);

    if (paid) {
      const { data: existingEntitlement } = await admin
        .from("payment_entitlements")
        .select("id")
        .eq("order_id", order.id)
        .eq("status", "active")
        .maybeSingle();

      if (existingEntitlement) {
        await admin
          .from("payment_webhook_events")
          .update({ processed: true, processed_at: new Date().toISOString() })
          .eq("id", eventId);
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

      await admin.from("payment_entitlements").insert({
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

      const emailResult = await sendPaymentAccessEmail({
        accessKey,
        checkoutUrl: order.checkout_url,
        durationDays,
        email: order.email,
        planName: order.plan_snapshot?.name ?? order.plan_code,
      });

      await admin.from("audit_logs").insert({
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
    }

    await admin
      .from("payment_webhook_events")
      .update({ processed: true, processed_at: new Date().toISOString() })
      .eq("id", eventId);

    return json({ ok: true });
  } catch (error) {
    if (eventId) {
      await admin
        .from("payment_webhook_events")
        .update({
          processed: false,
          processing_error: error instanceof Error ? error.message : "Erro no webhook",
          processed_at: new Date().toISOString(),
        })
        .eq("id", eventId);
    }
    return json({ error: error instanceof Error ? error.message : "Falha no webhook" }, 500);
  }
});
