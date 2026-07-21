import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = (Deno.env.get("SB_SECRET_KEY") ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"))!;

const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) throw new Error("Usuario nao autenticado");

    const authClient = createClient(SUPABASE_URL, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user }, error: authError } = await authClient.auth.getUser();
    if (authError || !user) throw new Error("Usuario nao autenticado");

    const body = await req.json();
    const { profile, strategy } = body ?? {};
    if (!profile?.nome || !profile?.cargo || !profile?.estado || !profile?.partido) {
      throw new Error("Dados obrigatorios ausentes");
    }

    await admin.from("campanhas").update({ status: "inativa" }).eq("user_id", user.id).neq("status", "arquivada");

    const redes = profile.redes_sociais ?? {};
    const { data: campaign, error: campError } = await admin
      .from("campanhas")
      .insert({
        user_id: user.id,
        nome_candidato: profile.nome,
        cargo: profile.cargo,
        sg_uf: profile.estado,
        sg_partido: profile.partido,
        nr_candidato: profile.numero ?? null,
        nm_municipio: profile.cidadeBase ?? null,
        url_foto: profile.url_foto ?? null,
        status: "ativa",
        links_redes: redes,
        plano: "pro",
      })
      .select()
      .single();

    if (campError || !campaign) throw new Error(campError?.message ?? "Falha ao criar campanha");

    if (Array.isArray(strategy?.temasDefender) || typeof strategy?.temasDefender === "string") {
      await admin.from("candidato_perfil").insert({
        campanha_id: campaign.id,
        arquetipo: "NOVO CANDIDATO",
        resumo_executivo: strategy?.objetivoCampanha || `Candidato a ${profile.cargo} por ${profile.estado}`,
        temas_principais: String(strategy?.temasDefender ?? "")
          .split(",")
          .map((t: string) => t.trim())
          .filter(Boolean)
          .slice(0, 3)
          .map((t: string, i: number) => ({ sigla: t.slice(0, 4).toUpperCase(), titulo: t.toUpperCase(), prioridade: `PRIORIDADE 0${i + 1}` })),
        temas_secundarios: {
          list: String(strategy?.temasDefender ?? "").split(",").map((t: string) => t.trim()).filter(Boolean),
          bandeiras: strategy?.bandeiras ?? "",
          temas_evitar: strategy?.temasEvitar ?? "",
          publico_prioritario: strategy?.publicoPrioritario ?? "",
          territorios_prioritarios: strategy?.territoriosPrioritarios ?? "",
          adversarios: strategy?.adversarios ?? "",
        },
        tom_comunicacao: strategy?.tomComunicacao ?? "Empático e propositivo",
        espectro_ideologico: "A definir",
      });
    }

    return new Response(JSON.stringify({ ok: true, campaign_id: campaign.id }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : "Falha ao criar campanha" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
