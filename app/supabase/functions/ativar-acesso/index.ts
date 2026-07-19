import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";

const encoder = new TextEncoder();
const strongPassword = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{12,}$/;
const RATE_WINDOW_MS = 15 * 60 * 1000;
const RATE_LIMIT_IP = 10;
const RATE_LIMIT_EMAIL = 10;

async function sha256(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(value));
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

/** IP do cliente: cf-connecting-ip > último hop de x-forwarded-for (não o primeiro, spoofável). */
function clientIp(req: Request): string {
  const cf = req.headers.get("cf-connecting-ip")?.trim();
  if (cf) return cf;

  const xff = req.headers.get("x-forwarded-for");
  if (xff) {
    const hops = xff.split(",").map((s) => s.trim()).filter(Boolean);
    if (hops.length > 0) return hops[hops.length - 1];
  }

  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  return "unknown";
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    (Deno.env.get("SB_SECRET_KEY") ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"))!,
  );
  const ip = clientIp(req);
  let normalizedEmail = "";

  try {
    const recentLimit = new Date(Date.now() - RATE_WINDOW_MS).toISOString();

    // Fail-closed: erro na contagem = bloqueia (não libera)
    const { count: ipCount, error: ipCountErr } = await admin
      .from("access_activation_attempts")
      .select("id", { count: "exact", head: true })
      .eq("ip", ip)
      .gte("created_at", recentLimit);

    if (ipCountErr) {
      console.error("[ativar-acesso] rate limit IP query failed:", ipCountErr.message);
      throw new Error("Rate limit indisponivel. Tente novamente em instantes.");
    }
    if ((ipCount ?? 0) >= RATE_LIMIT_IP) {
      throw new Error("Muitas tentativas. Aguarde 15 minutos.");
    }

    const { email, password, accessKey } = await req.json();
    normalizedEmail = String(email ?? "").trim().toLowerCase();
    const normalizedKey = String(accessKey ?? "").trim();
    if (!normalizedEmail || !strongPassword.test(String(password ?? "")) || normalizedKey.length < 16) {
      throw new Error("Dados de ativacao invalidos");
    }

    // Limite complementar por e-mail (fail-closed)
    const { count: emailCount, error: emailCountErr } = await admin
      .from("access_activation_attempts")
      .select("id", { count: "exact", head: true })
      .eq("email", normalizedEmail)
      .gte("created_at", recentLimit);

    if (emailCountErr) {
      console.error("[ativar-acesso] rate limit email query failed:", emailCountErr.message);
      throw new Error("Rate limit indisponivel. Tente novamente em instantes.");
    }
    if ((emailCount ?? 0) >= RATE_LIMIT_EMAIL) {
      throw new Error("Muitas tentativas para este e-mail. Aguarde 15 minutos.");
    }

    const codeHash = await sha256(normalizedKey);
    const { data: key } = await admin
      .from("access_keys")
      .select("id, email, product, expires_at, used_at, campaign_id, role")
      .eq("code_hash", codeHash)
      .is("used_at", null)
      .gt("expires_at", new Date().toISOString())
      .single();

    if (
      !key ||
      key.product !== "radar_eleitoral" ||
      (key.email && key.email.toLowerCase() !== normalizedEmail)
    ) {
      throw new Error("Chave de acesso invalida ou expirada");
    }

    const reservedAt = new Date().toISOString();
    const { data: reservedKey, error: reserveError } = await admin
      .from("access_keys")
      .update({ used_at: reservedAt })
      .eq("id", key.id)
      .is("used_at", null)
      .select("id")
      .single();
    if (reserveError || !reservedKey) throw new Error("Chave de acesso ja utilizada");

    const { data: created, error: createError } = await admin.auth.admin.createUser({
      email: normalizedEmail,
      password,
      email_confirm: true,
      user_metadata: { product: "radar_eleitoral" },
    });
    if (createError || !created.user) {
      await admin.from("access_keys").update({ used_at: null }).eq("id", key.id).eq("used_at", reservedAt);
      throw new Error(createError?.message ?? "Falha ao ativar acesso");
    }

    const { error: updateError } = await admin
      .from("access_keys")
      .update({ used_by: created.user.id })
      .eq("id", key.id)
      .eq("used_at", reservedAt);
    if (updateError) {
      await admin.auth.admin.deleteUser(created.user.id);
      throw updateError;
    }

    if (key.campaign_id) {
      const { error: memberError } = await admin.from("campaign_members").upsert(
        {
          campanha_id: key.campaign_id,
          user_id: created.user.id,
          role: key.role ?? "leitura",
          email: normalizedEmail,
          ativo: true,
        },
        { onConflict: "campanha_id,user_id" },
      );
      if (memberError) {
        await admin.auth.admin.deleteUser(created.user.id);
        await admin.from("access_keys").update({ used_at: null, used_by: null }).eq("id", key.id);
        throw memberError;
      }
    }

    const { data: entitlement } = await admin
      .from("payment_entitlements")
      .select("id, plan_code, starts_at, ends_at, limits")
      .eq("access_key_id", key.id)
      .eq("status", "active")
      .maybeSingle();

    if (entitlement) {
      const { error: planError } = await admin.from("account_plans").upsert(
        {
          user_id: created.user.id,
          plan_code: entitlement.plan_code,
          limits: entitlement.limits ?? {},
          license_starts_at: entitlement.starts_at,
          license_ends_at: entitlement.ends_at,
          active: true,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id" },
      );
      if (planError) {
        await admin.auth.admin.deleteUser(created.user.id);
        await admin.from("access_keys").update({ used_at: null, used_by: null }).eq("id", key.id);
        throw planError;
      }

      const { error: entUpdErr } = await admin
        .from("payment_entitlements")
        .update({ user_id: created.user.id, updated_at: new Date().toISOString() })
        .eq("id", entitlement.id);
      if (entUpdErr) {
        console.error("[ativar-acesso] entitlement update:", entUpdErr.message);
      }
    }

    const { error: attemptOkErr } = await admin.from("access_activation_attempts").insert({
      ip,
      email: normalizedEmail,
      success: true,
    });
    if (attemptOkErr) {
      console.error("[ativar-acesso] attempt log ok failed:", attemptOkErr.message);
    }

    return new Response(JSON.stringify({ ok: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    const { error: attemptFailErr } = await admin.from("access_activation_attempts").insert({
      ip,
      email: normalizedEmail || null,
      success: false,
    });
    if (attemptFailErr) {
      console.error("[ativar-acesso] attempt log fail failed:", attemptFailErr.message);
    }
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Falha ao ativar acesso" }),
      { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
