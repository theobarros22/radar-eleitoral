import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
import { consumeUsage } from "../_shared/usage.ts";

// ============================================
// EDGE FUNCTION: gerar-briefing
// Gera briefing estratégico territorial via Gemini 2.5 Flash
// Input: campanha_id + cd_municipio (ou nr_zona)
// Output: texto estruturado com recomendações
// ============================================

const GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const authorization = req.headers.get("Authorization");
    if (!authorization) throw new Error("Usuario nao autenticado");

    const userClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authorization } } }
    );
    const { data: userData } = await userClient.auth.getUser();
    if (!userData.user) throw new Error("Usuario nao autenticado");

    const adminClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      (Deno.env.get("SB_SECRET_KEY") ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"))!
    );
    const geminiKey = Deno.env.get("GEMINI_API_KEY");
    if (!geminiKey) throw new Error("GEMINI_API_KEY não configurada");

    const { campanha_id, cd_municipio, nr_zona, perfil = "coordenador" } = await req.json();

    // 1. Buscar dados do território
    let query = userClient
      .from("scores_territoriais")
      .select("*")
      .eq("campanha_id", campanha_id)
      .eq("cd_municipio", cd_municipio);

    if (nr_zona) query = query.eq("nr_zona", nr_zona);

    const { data: scores } = await query;
    if (!scores?.length) {
      return new Response(
        JSON.stringify({ error: "Scores não encontrados para este território" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // 2. Buscar perfil demográfico
    const { data: perfil_eleitorado } = await adminClient
      .from("tse_perfil_eleitorado")
      .select("*")
      .eq("cd_municipio", cd_municipio)
      .order("ano_eleicao", { ascending: false })
      .limit(1);

    // 3. Buscar campanha
    const { data: campanha } = await userClient
      .from("campanhas")
      .select("*")
      .eq("id", campanha_id)
      .single();

    if (!campanha) throw new Error("Campanha nao encontrada ou sem acesso");
    await consumeUsage(userClient, campanha_id, "ai_requests");

    // 4. Montar prompt para Gemini
    const prompt = montarPromptBriefing({
      scores,
      perfil_eleitorado: perfil_eleitorado?.[0] ?? null,
      campanha,
      perfil,
    });

    // 5. Chamar Gemini
    const geminiResponse = await fetch(`${GEMINI_URL}?key=${geminiKey}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.3,
          maxOutputTokens: 2048,
          responseMimeType: "application/json",
        },
      }),
    });

    const geminiData = await geminiResponse.json();
    const briefingText = geminiData?.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!briefingText) throw new Error("Gemini não retornou conteúdo");

    let briefing;
    try {
      briefing = JSON.parse(briefingText);
    } catch {
      briefing = { texto: briefingText };
    }

    // 6. Salvar relatório
    const { data: relatorio } = await adminClient
      .from("relatorios")
      .insert({
        campanha_id,
        tipo: "briefing_territorial",
        titulo: `Briefing ${campanha?.nome_candidato ?? ""} — Município ${cd_municipio}`,
        conteudo: briefing,
        formato: "json",
        gerado_por: "gemini-3.5-flash",
      })
      .select()
      .single();

    return new Response(
      JSON.stringify({ ok: true, briefing, relatorio_id: relatorio?.id }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (e: any) {
    return new Response(
      JSON.stringify({ error: e.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

function montarPromptBriefing({
  scores,
  perfil_eleitorado,
  campanha,
  perfil,
}: {
  scores: any[];
  perfil_eleitorado: any;
  campanha: any;
  perfil: string;
}) {
  const scoreResumo = scores.map((s) => ({
    zona: s.nr_zona,
    ioc: s.ioc,
    iat: s.iat,
    cvp: s.cvp,
    risco: s.risco,
    classificacao: s.classificacao,
  }));

  const perfilMap: Record<string, string> = {
    coordenador: "coordenador de campanha que precisa de ações práticas e imediatas",
    marketing: "diretor de marketing político que precisa de recomendações de comunicação e mídia",
    candidato: "candidato que precisa de um resumo executivo rápido e motivacional",
    advogado: "advogado eleitoral que precisa identificar riscos jurídicos e compliance",
  };

  return `Você é um analista de inteligência eleitoral do Brasil.
Gere um briefing estratégico territorial para um ${perfilMap[perfil] ?? perfilMap.coordenador}.

CANDIDATO: ${campanha?.nome_candidato ?? "N/A"}
CARGO: ${campanha?.cargo ?? "N/A"}
PARTIDO: ${campanha?.sg_partido ?? "N/A"}
UF: ${campanha?.sg_uf ?? "N/A"}

SCORES DO TERRITÓRIO:
${JSON.stringify(scoreResumo, null, 2)}

PERFIL DEMOGRÁFICO:
${perfil_eleitorado ? JSON.stringify(perfil_eleitorado, null, 2) : "Não disponível"}

RESPONDA EM JSON com esta estrutura:
{
  "resumo_executivo": "string (max 3 frases)",
  "oportunidades": ["string", "string", "string"],
  "riscos": ["string", "string"],
  "acoes_imediatas": [
    {"acao": "string", "responsavel": "string", "prazo": "string"}
  ],
  "recomendacao_midia": {
    "investir_mais": ["zonas/regiões"],
    "reduzir": ["zonas/regiões"],
    "testar": ["zonas/regiões"]
  },
  "narrativa_sugerida": "string (tema principal de comunicação para este território)"
}

Seja direto, prático e baseado nos dados. Sem jargão acadêmico.`;
}
