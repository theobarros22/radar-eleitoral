import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
import { consumeUsage } from "../_shared/usage.ts";

const GEMINI_URL =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent";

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
    const { campanha_id, recomendacao_id } = await req.json();
    if (!campanha_id || !recomendacao_id) {
      throw new Error("campanha_id e recomendacao_id sao obrigatorios");
    }

    // 3. VALIDAR ACESSO
    const { data: campanha } = await supabaseUser
      .from("campanhas")
      .select("id, nome_candidato, sg_partido, sg_uf, cargo_enum, product")
      .eq("id", campanha_id)
      .single();

    if (!campanha) throw new Error("Campanha nao encontrada ou sem acesso");

    await consumeUsage(supabaseUser, campanha_id, "ai_requests");

    // 4. BUSCAR RECOMENDAÇÃO
    const { data: recomendacao } = await supabaseAdmin
      .from("recomendacoes")
      .select("*")
      .eq("id", recomendacao_id)
      .eq("campanha_id", campanha_id)
      .single();

    if (!recomendacao) throw new Error("Recomendacao nao encontrada");

    // 5. BUSCAR CONTEXTO (scores + inteligência do território)
    let contexto_scores = "";
    const { data: scores } = await supabaseAdmin
      .from("scores_territoriais")
      .select("sg_uf, nm_municipio, ioc, iat, cvp, score_prioridade")
      .eq("campanha_id", campanha_id)
      .order("score_prioridade", { ascending: false })
      .limit(5);

    if (scores && scores.length > 0) {
      contexto_scores = scores
        .map((s: any) => `${s.nm_municipio ?? s.sg_uf}: IOC=${s.ioc}, IAT=${s.iat}, CVP=${s.cvp}, Prioridade=${s.score_prioridade}`)
        .join("\n");
    }

    // 6. PROMPT
    const prompt = `Voce e um consultor estrategico eleitoral.
Explique de forma clara e pratica a seguinte recomendacao para a equipe de campanha.

CANDIDATO: ${campanha.nome_candidato} (${campanha.cargo_enum ?? "candidato"}, ${campanha.sg_partido} - ${campanha.sg_uf})

RECOMENDACAO:
Tipo: ${recomendacao.tipo ?? "estrategica"}
Titulo: ${recomendacao.titulo ?? ""}
Conteudo: ${recomendacao.conteudo ?? recomendacao.descricao ?? ""}
Territorio: ${recomendacao.territorio ?? "geral"}
Prioridade: ${recomendacao.prioridade ?? "media"}

DADOS TERRITORIAIS:
${contexto_scores || "Sem dados de scores disponiveis."}

Responda EXCLUSIVAMENTE em JSON valido:
{
  "explicacao_simples": "explicacao em linguagem nao-tecnica (max 200 palavras)",
  "por_que_importa": "impacto eleitoral concreto",
  "como_executar": ["passo 1", "passo 2", "passo 3"],
  "recursos_necessarios": ["recurso 1", "recurso 2"],
  "prazo_sugerido": "em X dias/semanas",
  "risco_de_nao_fazer": "o que acontece se ignorar",
  "metricas_de_sucesso": ["metrica 1", "metrica 2"]
}`;

    // 7. CHAMAR GEMINI
    const geminiKey = Deno.env.get("GEMINI_API_KEY");
    if (!geminiKey) throw new Error("GEMINI_API_KEY nao configurada");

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
    if (!geminiResponse.ok) {
      throw new Error(geminiData?.error?.message ?? "Falha na explicacao Gemini");
    }

    const text = geminiData?.candidates?.[0]?.content?.parts?.[0]?.text ?? "{}";
    const cleaned = text.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
    const resultado = JSON.parse(cleaned);

    // 8. AUDIT LOG
    await supabaseAdmin.from("audit_logs").insert({
      user_id: userData.user.id,
      campanha_id,
      acao: "explain_recommendation",
      tabela: "recomendacoes",
      registro_id: recomendacao_id,
    });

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
