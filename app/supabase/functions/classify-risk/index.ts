import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
import { consumeUsage } from "../_shared/usage.ts";

const GEMINI_URL =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    // 1. AUTH
    const authorization = req.headers.get("Authorization");
    if (!authorization) throw new Error("Usuario nao autenticado");

    const supabaseUser = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authorization } } },
    );

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      (Deno.env.get("SB_SECRET_KEY") ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"))!,
    );

    const { data: userData } = await supabaseUser.auth.getUser();
    if (!userData.user) throw new Error("Usuario nao autenticado");

    // 2. INPUT
    const { campanha_id, conteudo, tipo_conteudo = "texto" } = await req.json();
    if (!campanha_id || !conteudo) {
      throw new Error("campanha_id e conteudo sao obrigatorios");
    }

    // 3. VALIDAR ACESSO
    const { data: campanha } = await supabaseUser
      .from("campanhas")
      .select("id, nome_candidato, sg_partido, sg_uf, cargo_enum, product")
      .eq("id", campanha_id)
      .single();

    if (!campanha) throw new Error("Campanha nao encontrada ou sem acesso");
    if (campanha.product && campanha.product !== "radar_eleitoral") {
      throw new Error("Esta funcao e exclusiva do Radar Eleitoral");
    }

    await consumeUsage(supabaseUser, campanha_id, "ai_requests");

    // 4. PROMPT DE CLASSIFICAÇÃO
    const prompt = `Voce e um analista de risco eleitoral especializado em legislacao brasileira.
Analise o conteudo abaixo e classifique os riscos.

CANDIDATO: ${campanha.nome_candidato} (${campanha.cargo_enum ?? "candidato"}, ${campanha.sg_partido} - ${campanha.sg_uf})
TIPO: ${tipo_conteudo}

CONTEUDO A ANALISAR:
"""
${conteudo.substring(0, 3000)}
"""

CRITERIOS DE ANALISE:
1. Risco politico: promessas irreais, ataques pessoais, polarizacao excessiva
2. Risco juridico: violacao legislacao eleitoral, propaganda antecipada, compra de votos, uso de maquina publica
3. Risco comunicacional: tom inadequado, gafes potenciais, ambiguidade perigosa
4. Risco reputacional: associacoes negativas, incoerencia com historico

Responda EXCLUSIVAMENTE em JSON valido:
{
  "risco_politico": 0-10,
  "risco_juridico": 0-10,
  "risco_comunicacional": 0-10,
  "risco_reputacional": 0-10,
  "risco_geral": 0-10,
  "classificacao": "baixo|medio|alto|critico",
  "problemas": ["lista de problemas encontrados"],
  "recomendacoes": ["lista de ajustes recomendados"],
  "precisa_sinal_verde": true/false,
  "resumo": "analise em 1-2 frases"
}`;

    // 5. CHAMAR GEMINI
    const geminiKey = Deno.env.get("GEMINI_API_KEY");
    if (!geminiKey) throw new Error("GEMINI_API_KEY nao configurada");

    const geminiResponse = await fetch(`${GEMINI_URL}?key=${geminiKey}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.2,
          maxOutputTokens: 2048,
          responseMimeType: "application/json",
        },
      }),
    });

    const geminiData = await geminiResponse.json();
    if (!geminiResponse.ok) {
      throw new Error(geminiData?.error?.message ?? "Falha na classificacao Gemini");
    }

    const text = geminiData?.candidates?.[0]?.content?.parts?.[0]?.text ?? "{}";
    const cleaned = text.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
    const resultado = JSON.parse(cleaned);

    // 6. AUDIT LOG
    await supabaseAdmin.from("audit_logs").insert({
      user_id: userData.user.id,
      campanha_id,
      acao: "classify_risk",
      tabela: "narratives",
      dados_novos: {
        tipo_conteudo,
        risco_geral: resultado.risco_geral,
        classificacao: resultado.classificacao,
      },
    });

    // 7. RESPOSTA
    return new Response(
      JSON.stringify({ ok: true, resultado }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (error) {
    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : "Erro interno",
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }
});
