import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
import { sendPaymentAccessEmail } from "../_shared/payment-email.ts";

const encoder = new TextEncoder();
const TRIAL_PLAN_CODE = "radar_trial_3d";
const TRIAL_DURATION_DAYS = 3;
const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Metodo nao permitido" }, 405);

  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    (Deno.env.get("SB_SECRET_KEY") ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"))!,
  );
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";

  try {
    // Rate limit por IP: reaproveita access_activation_attempts (mesmo padrao do ativar-acesso).
    const recentLimit = new Date(Date.now() - 15 * 60 * 1000).toISOString();
    const { count } = await admin
      .from("access_activation_attempts")
      .select("id", { count: "exact", head: true })
      .eq("ip", ip)
      .gte("created_at", recentLimit);
    if ((count ?? 0) >= 10) throw new Error("Muitas tentativas. Aguarde 15 minutos.");

    const { email } = await req.json();
    const normalizedEmail = String(email ?? "").trim().toLowerCase();
    if (!emailRegex.test(normalizedEmail)) throw new Error("Informe um email valido");

    // 1 teste gratuito por email, para sempre (P2: nao inventar acesso extra, sem abuso).
    const { data: existingEntitlement } = await admin
      .from("payment_entitlements")
      .select("id")
      .eq("email", normalizedEmail)
      .eq("plan_code", TRIAL_PLAN_CODE)
      .maybeSingle();
    if (existingEntitlement) throw new Error("Este email ja utilizou o teste gratuito de 3 dias");

    const accessKey = randomAccessKey();
    const codeHash = await sha256(accessKey);
    const startsAt = new Date();
    const endsAt = new Date(startsAt.getTime() + TRIAL_DURATION_DAYS * 24 * 60 * 60 * 1000);
    const activationKeyExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

    const { data: key, error: keyError } = await admin
      .from("access_keys")
      .insert({
        code_hash: codeHash,
        email: normalizedEmail,
        product: "radar_eleitoral",
        role: "admin",
        expires_at: activationKeyExpiresAt,
      })
      .select("id")
      .single();
    if (keyError) throw keyError;

    const { error: entitlementError } = await admin.from("payment_entitlements").insert({
      order_id: null,
      email: normalizedEmail,
      product: "radar_eleitoral",
      plan_code: TRIAL_PLAN_CODE,
      status: "active",
      access_key_id: key.id,
      starts_at: startsAt.toISOString(),
      ends_at: endsAt.toISOString(),
      limits: {},
    });
    if (entitlementError) throw entitlementError;

    const emailResult = await sendPaymentAccessEmail({
      accessKey,
      checkoutUrl: null,
      durationDays: TRIAL_DURATION_DAYS,
      email: normalizedEmail,
      planName: "Teste gratis - 3 dias",
    }).catch((error) => ({ ok: false as const, skipped: true as const, reason: String(error) }));

    await admin.from("audit_logs").insert({
      acao: "trial:access_key_generated",
      tabela: "payment_entitlements",
      dados_novos: {
        email: normalizedEmail,
        plan_code: TRIAL_PLAN_CODE,
        access_key_id: key.id,
        access_key_email_sent: emailResult.ok,
      },
    });

    await admin.from("access_activation_attempts").insert({ ip, email: normalizedEmail, success: true });

    // Retorna a chave diretamente (fluxo sincrono, cliente esta esperando na Hero) e tambem tenta enviar por email.
    return json({ ok: true, accessKey, email: normalizedEmail, durationDays: TRIAL_DURATION_DAYS, emailSent: emailResult.ok });
  } catch (error) {
    await admin.from("access_activation_attempts").insert({ ip, success: false });
    return json({ error: error instanceof Error ? error.message : "Falha ao gerar teste gratuito" }, 400);
  }
});
