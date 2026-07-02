import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";

function response(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const authorization = req.headers.get("Authorization");
    if (!authorization) return response({ error: "Nao autenticado" }, 401);

    const url = Deno.env.get("SUPABASE_URL")!;
    const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
    const userClient = createClient(url, anon, { global: { headers: { Authorization: authorization } } });
    const { data: authData } = await userClient.auth.getUser();
    if (!authData.user) return response({ error: "Nao autenticado" }, 401);

    const admin = createClient(url, (Deno.env.get("SB_SECRET_KEY") ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"))!);
    const { data: platformAdmin } = await admin
      .from("platform_admins")
      .select("role, ativo")
      .eq("user_id", authData.user.id)
      .eq("ativo", true)
      .single();
    if (!platformAdmin) return response({ error: "Acesso restrito ao Console Mestre" }, 403);

    const body = await req.json().catch(() => ({}));
    const action = body.action ?? "overview";

    if (action === "overview") {
      const [
        campaigns,
        members,
        plans,
        usage,
        reports,
        audits,
        accessKeys,
        payments,
        entitlements,
        usersResult,
      ] = await Promise.all([
        admin.from("campanhas").select("*").order("created_at", { ascending: false }),
        admin.from("campaign_members").select("*").order("created_at", { ascending: false }),
        admin.from("account_plans").select("*").order("updated_at", { ascending: false }),
        admin.from("account_usage_monthly").select("*").order("period", { ascending: false }),
        admin.from("relatorios").select("id, campanha_id, titulo, tipo, storage_path, gerado_por, created_at").order("created_at", { ascending: false }).limit(100),
        admin.from("audit_logs").select("*").order("created_at", { ascending: false }).limit(100),
        admin.from("access_keys").select("id, email, product, campaign_id, role, expires_at, used_at, used_by, created_at").order("created_at", { ascending: false }).limit(100),
        admin.from("payment_orders").select("*").order("created_at", { ascending: false }).limit(100),
        admin.from("payment_entitlements").select("*").order("created_at", { ascending: false }).limit(100),
        admin.auth.admin.listUsers({ page: 1, perPage: 1000 }),
      ]);

      const users = usersResult.data?.users?.map((user) => ({
        id: user.id,
        email: user.email,
        created_at: user.created_at,
        last_sign_in_at: user.last_sign_in_at,
        email_confirmed_at: user.email_confirmed_at,
        banned_until: user.banned_until,
      })) ?? [];

      return response({
        adminRole: platformAdmin.role,
        generatedAt: new Date().toISOString(),
        campaigns: campaigns.data ?? [],
        members: members.data ?? [],
        plans: plans.data ?? [],
        usage: usage.data ?? [],
        reports: reports.data ?? [],
        audits: audits.data ?? [],
        accessKeys: accessKeys.data ?? [],
        payments: payments.data ?? [],
        entitlements: entitlements.data ?? [],
        users,
      });
    }

    if (platformAdmin.role !== "superadmin" && platformAdmin.role !== "suporte") {
      return response({ error: "Permissao insuficiente" }, 403);
    }

    if (action === "update-member") {
      const { memberId, role, ativo } = body;
      const { error } = await admin.from("campaign_members").update({ role, ativo }).eq("id", memberId);
      if (error) throw error;
    } else if (action === "update-plan") {
      if (platformAdmin.role !== "superadmin") return response({ error: "Permissao insuficiente" }, 403);
      const { userId, planCode, active } = body;
      const { error } = await admin.from("account_plans").upsert(
        { user_id: userId, plan_code: planCode, active, updated_at: new Date().toISOString() },
        { onConflict: "user_id" },
      );
      if (error) throw error;
    } else if (action === "set-user-access") {
      const { userId, banned } = body;
      const { error } = await admin.auth.admin.updateUserById(userId, {
        ban_duration: banned ? "876000h" : "none",
      });
      if (error) throw error;

    } else if (action === "extend-trial") {
      // Estende o trial de uma campanha por N dias a partir de hoje ou do fim atual
      const { campanhaId, dias } = body;
      const { data: camp, error: fetchErr } = await admin
        .from("campanhas").select("trial_fim").eq("id", campanhaId).single();
      if (fetchErr) throw fetchErr;
      const base = camp?.trial_fim && new Date(camp.trial_fim) > new Date()
        ? new Date(camp.trial_fim)   // estende a partir do fim atual
        : new Date();                // expirado → começa do zero hoje
      base.setDate(base.getDate() + Number(dias));
      const { error } = await admin.from("campanhas").update({
        plano: "trial",
        trial_fim: base.toISOString(),
      }).eq("id", campanhaId);
      if (error) throw error;

    } else if (action === "grant-full-access") {
      // Concede acesso total temporário (pro) por N dias
      const { campanhaId, dias } = body;
      const fim = new Date();
      fim.setDate(fim.getDate() + Number(dias));
      const { error } = await admin.from("campanhas").update({
        plano: "pro",
        trial_fim: fim.toISOString(),
      }).eq("id", campanhaId);
      if (error) throw error;

    } else if (action === "set-plano") {
      // Define o plano diretamente: trial / basic / pro
      const { campanhaId, plano } = body;
      const update: Record<string, unknown> = { plano };
      if (plano === "trial") {
        const fim = new Date();
        fim.setDate(fim.getDate() + 7);
        update.trial_inicio = new Date().toISOString();
        update.trial_fim = fim.toISOString();
      }
      const { error } = await admin.from("campanhas").update(update).eq("id", campanhaId);
      if (error) throw error;

    } else {
      return response({ error: "Acao invalida" }, 400);
    }

    await admin.from("audit_logs").insert({
      user_id: authData.user.id,
      acao: `platform_admin:${action}`,
      tabela: "platform",
      dados_novos: body,
      ip: req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null,
      user_agent: req.headers.get("user-agent"),
    });

    return response({ ok: true });
  } catch (error) {
    return response({ error: error instanceof Error ? error.message : "Erro interno" }, 500);
  }
});
