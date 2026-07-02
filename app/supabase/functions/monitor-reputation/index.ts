import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
import { consumeUsage } from "../_shared/usage.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_KEY = (Deno.env.get("SB_SECRET_KEY") ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"))!;
const GEMINI_KEY = Deno.env.get("GEMINI_API_KEY")!;

const adminClient = createClient(SUPABASE_URL, SUPABASE_KEY);

interface MentionInput {
  title: string;
  url: string;
  source: string;
  snippet: string;
}

// Search Google News RSS
async function searchGoogleNewsRSS(term: string): Promise<MentionInput[]> {
  const results: MentionInput[] = [];
  const seenUrls = new Set<string>();

  try {
    const rssUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(term)}&hl=pt-BR&gl=BR&ceid=BR:pt-419`;
    const res = await fetch(rssUrl);
    const xml = await res.text();

    const items = xml.match(/<item>([\s\S]*?)<\/item>/g) ?? [];

    for (const item of items.slice(0, 5)) {
      const title = item.match(/<title>(.*?)<\/title>/)?.[1]
        ?.replace(/<!\[CDATA\[(.*?)\]\]>/g, "$1")
        ?.replace(/&amp;/g, "&")
        ?.replace(/&lt;/g, "<")
        ?.replace(/&gt;/g, ">")
        ?.replace(/&quot;/g, '"') ?? "";

      const url = item.match(/<link>(.*?)<\/link>/)?.[1]
        ?? item.match(/<link\/>\s*(.*?)(?=\s*<)/)?.[1] ?? "";

      const source = item.match(/<source.*?>(.*?)<\/source>/)?.[1] ?? "";

      if (title && url && !seenUrls.has(url)) {
        seenUrls.add(url);
        results.push({
          title,
          url,
          source,
          snippet: title,
        });
      }
    }
  } catch (e) {
    console.error(`[RSS ERROR] Failed searching term "${term}":`, e);
  }

  return results;
}

// Classify with Gemini
async function classifyMention(
  mention: MentionInput,
  term: string,
  candidateName: string
): Promise<{
  sentiment: "positivo" | "neutro" | "negativo" | "critico" | "oportunidade";
  reputational_risk: number;
  political_risk: number;
  communication_risk: number;
  legal_attention_level: number;
  urgency_score: number;
  ai_summary: string;
  ai_recommendation: string;
  recommended_action: "monitorar" | "responder" | "preparar_nota" | "escalar_para_crise" | "enviar_para_sinal_verde" | "ignorar";
  recommended_tone?: "técnico" | "institucional" | "empático" | "firme/defensivo" | "conciliador" | "preventivo";
}> {
  const prompt = `Você é um analista de inteligência reputacional de elite para a campanha eleitoral de ${candidateName}.
Classifique esta menção pública encontrada com o termo de busca "${term}":

TÍTULO/TEXTO: "${mention.title}"
FONTE: "${mention.source}"
URL: "${mention.url}"

Classifique de 0 a 10 os seguintes riscos:
- reputational_risk (dano à imagem do candidato)
- political_risk (custo político/alianças)
- communication_risk (necessidade de resposta ou risco de viralização)
- legal_attention_level (risco de infringir regras do TSE ou sofrer processos. ATENÇÃO: se for >= 7, NUNCA dê um parecer jurídico definitivo, apenas mencione "recomendar envio para validação no Sinal Verde").
- urgency_score (nível de pressa de 1 a 10)

Determine o sentimento: "positivo", "neutro", "negativo", "critico", ou "oportunidade".
Determine a ação recomendada: "monitorar", "responder", "preparar_nota", "escalar_para_crise", "enviar_para_sinal_verde" ou "ignorar".
Determine um tom recomendado de resposta se necessário ("técnico", "institucional", "empático", "firme/defensivo", "conciliador", "preventivo").

Retorne EXATAMENTE este JSON:
{
  "sentiment": "positivo | neutro | negativo | critico | oportunidade",
  "reputational_risk": 0-10,
  "political_risk": 0-10,
  "communication_risk": 0-10,
  "legal_attention_level": 0-10,
  "urgency_score": 0-10,
  "ai_summary": "resumo de uma frase do fato",
  "ai_recommendation": "diretriz estratégica para a equipe",
  "recommended_action": "monitorar | responder | preparar_nota | escalar_para_crise | enviar_para_sinal_verde | ignorar",
  "recommended_tone": "técnico | institucional | empático | firme/defensivo | conciliador | preventivo"
}

REGRAS DE SEGURANÇA E LIMITES DA IA:
- Não invente fatos, não acuse pessoas sem provas e não sugira fake news ou ataques pessoais.
- Não dê parecer jurídico definitivo.
- Se legal_attention_level >= 7, recomende enviar para validação no Sinal Verde.

Retorne apenas o JSON limpo.`;

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GEMINI_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.1,
            responseMimeType: "application/json",
          },
        }),
      }
    );

    const data = await res.json();
    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text ?? "{}";
    const cleanText = rawText.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
    const result = JSON.parse(cleanText);

    return {
      sentiment: result.sentiment ?? "neutro",
      reputational_risk: Math.min(10, Math.max(0, Number(result.reputational_risk) || 0)),
      political_risk: Math.min(10, Math.max(0, Number(result.political_risk) || 0)),
      communication_risk: Math.min(10, Math.max(0, Number(result.communication_risk) || 0)),
      legal_attention_level: Math.min(10, Math.max(0, Number(result.legal_attention_level) || 0)),
      urgency_score: Math.min(10, Math.max(0, Number(result.urgency_score) || 0)),
      ai_summary: result.ai_summary ?? mention.title,
      ai_recommendation: result.ai_recommendation ?? "Nenhuma recomendação disponível.",
      recommended_action: result.recommended_action ?? "monitorar",
      recommended_tone: result.recommended_tone ?? "preventivo",
    };
  } catch (err) {
    console.error("[GEMINI ERROR] Classificação falhou:", err);
    return {
      sentiment: "neutro",
      reputational_risk: 0,
      political_risk: 0,
      communication_risk: 0,
      legal_attention_level: 0,
      urgency_score: 0,
      ai_summary: mention.title,
      ai_recommendation: "Erro ao classificar menção.",
      recommended_action: "monitorar",
      recommended_tone: "preventivo",
    };
  }
}

// Handler Principal
serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  let job_id: string | null = null;
  let campaign_id: string | null = null;

  try {
    const authorization = req.headers.get("Authorization");
    if (!authorization) throw new Error("Usuário não autenticado");

    // Validar usuário autenticado
    const userClient = createClient(SUPABASE_URL, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: authorization } },
    });
    const { data: userData, error: userError } = await userClient.auth.getUser();
    if (userError || !userData.user) throw new Error("Usuário não autenticado");

    const body = await req.json();
    campaign_id = body.campaign_id;

    if (!campaign_id) {
      return new Response(JSON.stringify({ error: "campaign_id obrigatório" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Validar se o usuário tem acesso à campanha (membro ou dono)
    const { data: campanha, error: campError } = await userClient
      .from("campanhas")
      .select("id, nome_candidato, sg_partido, cargo, user_id")
      .eq("id", campaign_id)
      .single();

    if (campError || !campanha) {
      return new Response(JSON.stringify({ error: "Campanha não encontrada ou acesso negado" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    await consumeUsage(userClient, campaign_id, "news_scans");
    await consumeUsage(userClient, campaign_id, "ai_requests");

    // Criar job de monitoramento
    const { data: jobData, error: jobErr } = await adminClient
      .from("monitoring_jobs")
      .insert({
        campaign_id,
        status: "executando",
        started_at: new Date().toISOString(),
      })
      .select()
      .single();

    if (jobErr) throw jobErr;
    job_id = jobData.id;

    // 1. Buscar termos monitorados
    let { data: terms, error: termsErr } = await adminClient
      .from("monitored_terms")
      .select("*")
      .eq("campaign_id", campaign_id)
      .eq("is_active", true);

    if (termsErr) throw termsErr;

    // Se não houver termos, criar termos padrão do candidato
    if (!terms || terms.length === 0) {
      const defaultTerms = [
        { campaign_id, term: campanha.nome_candidato, term_type: "candidato", is_active: true, source_scope: "all" },
        { campaign_id, term: `${campanha.nome_candidato} ${campanha.sg_partido}`, term_type: "candidato", is_active: true, source_scope: "all" },
        { campaign_id, term: `eleições 2026 ${campanha.nome_candidato}`, term_type: "candidato", is_active: true, source_scope: "all" },
      ];

      const { data: insertedTerms, error: insertErr } = await adminClient
        .from("monitored_terms")
        .insert(defaultTerms)
        .select();

      if (insertErr) {
        console.error("Erro inserindo termos padrão:", insertErr);
      } else {
        terms = insertedTerms ?? [];
      }
    }

    let totalMentionsFound = 0;
    let totalMentionsInserted = 0;
    let totalDuplicatesIgnored = 0;
    let totalAlertsCreated = 0;

    const allMentionsToProcess: Array<{ mention: MentionInput; termId: string; termText: string }> = [];

    // 2. Buscar no Google News RSS para cada termo
    for (const termObj of terms) {
      const fetched = await searchGoogleNewsRSS(termObj.term);
      totalMentionsFound += fetched.length;

      for (const m of fetched) {
        allMentionsToProcess.push({
          mention: m,
          termId: termObj.id,
          termText: termObj.term,
        });
      }
    }

    // 3. Processar menções coletadas
    for (const item of allMentionsToProcess) {
      // Deduplicação no banco por URL
      const { data: existing } = await adminClient
        .from("reputation_mentions")
        .select("id")
        .eq("campaign_id", campaign_id)
        .eq("source_url", item.mention.url)
        .maybeSingle();

      if (existing) {
        totalDuplicatesIgnored++;
        continue;
      }

      // Classificar com Gemini
      const classification = await classifyMention(item.mention, item.termText, campanha.nome_candidato);

      // Inserir menção no Supabase
      const { data: insertedMention, error: mentionInsertErr } = await adminClient
        .from("reputation_mentions")
        .insert({
          campaign_id,
          monitored_term_id: item.termId,
          source_name: item.mention.source,
          source_url: item.mention.url,
          title: item.mention.title,
          summary: item.mention.snippet,
          sentiment: classification.sentiment,
          reputational_risk: classification.reputational_risk,
          political_risk: classification.political_risk,
          communication_risk: classification.communication_risk,
          legal_attention_level: classification.legal_attention_level,
          urgency_score: classification.urgency_score,
          ai_summary: classification.ai_summary,
          ai_recommendation: classification.ai_recommendation,
          recommended_action: classification.recommended_action,
          status: "novo",
          raw_payload: { original: item.mention, classification },
        })
        .select()
        .single();

      if (mentionInsertErr) {
        console.error("Erro ao inserir menção:", mentionInsertErr);
        continue;
      }

      totalMentionsInserted++;

      // 4. Se risco alto (>=7), gerar alerta de crise
      const isHighRisk =
        classification.reputational_risk >= 7 ||
        classification.political_risk >= 7 ||
        classification.communication_risk >= 7;

      if (isHighRisk) {
        let severity: "baixo" | "medio" | "alto" | "critico" = "medio";
        if (classification.reputational_risk >= 9 || classification.urgency_score >= 9) {
          severity = "critico";
        } else if (classification.reputational_risk >= 7) {
          severity = "alto";
        }

        const { error: alertErr } = await adminClient.from("crisis_alerts").insert({
          campaign_id,
          mention_id: insertedMention.id,
          alert_type: "reputacao",
          severity,
          title: `Alerta Reputacional: ${insertedMention.title.substring(0, 80)}...`,
          description: classification.ai_summary,
          recommended_response: classification.ai_recommendation,
          recommended_tone: classification.recommended_tone ?? "preventivo",
          status: "aberto",
        });

        if (alertErr) {
          console.error("Erro criando crisis_alert:", alertErr);
        } else {
          totalAlertsCreated++;
        }
      }
    }

    // 5. Finalizar job de monitoramento
    await adminClient
      .from("monitoring_jobs")
      .update({
        status: "concluido",
        finished_at: new Date().toISOString(),
        terms_processed: terms.length,
        mentions_found: totalMentionsFound,
        mentions_inserted: totalMentionsInserted,
        duplicates_ignored: totalDuplicatesIgnored,
        alerts_created: totalAlertsCreated,
      })
      .eq("id", job_id);

    return new Response(
      JSON.stringify({
        status: "ok",
        terms_processed: terms.length,
        mentions_found: totalMentionsFound,
        inserted: totalMentionsInserted,
        duplicates_ignored: totalDuplicatesIgnored,
        alerts_created: totalAlertsCreated,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err: any) {
    console.error("Erro no processamento da reputação:", err);

    if (job_id) {
      await adminClient
        .from("monitoring_jobs")
        .update({
          status: "erro",
          finished_at: new Date().toISOString(),
          error_message: err.message,
        })
        .eq("id", job_id);
    }

    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
