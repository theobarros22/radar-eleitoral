import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
import { consumeUsage } from "../_shared/usage.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const SUPABASE_SERVICE_ROLE_KEY = (Deno.env.get("SB_SECRET_KEY") ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"))!;
const GEMINI_KEY = Deno.env.get("GEMINI_API_KEY")!;
const GEMINI_URL =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent";

const adminClient = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

type IntentName =
  | "territorial_prioritization"
  | "digital_prioritization"
  | "field_prioritization"
  | "hybrid_strategy"
  | "electoral_potential"
  | "audience_analysis"
  | "competitor_analysis"
  | "thematic_opportunity"
  | "content_strategy"
  | "crisis_analysis"
  | "data_quality"
  | "unsupported";

type ExecutorKey =
  | "territorial_strategy"
  | "news_scan"
  | "reputation_scan"
  | "content_strategy"
  | "crisis_strategy"
  | "data_quality"
  | "general_guidance";

interface IntentResult {
  primary_intent: IntentName;
  secondary_intents: IntentName[];
  geography: {
    uf: string | null;
    granularity: "municipio" | "zona" | "estado" | "indefinido";
    municipios: string[];
  };
  needs: {
    electoral_data: boolean;
    digital_data: boolean;
    territorial_news: boolean;
    reputation_data: boolean;
  };
  action_preference: "analyze" | "collect" | "generate";
  confidence: number;
}

interface CoverageItem {
  status: "available" | "partial" | "insufficient" | "not_connected" | "error";
  coverage: number;
  records: number;
  source: string;
  updated_at: string | null;
  note: string;
}

interface CoverageSummary {
  eleitoral: CoverageItem;
  digital: CoverageItem;
  noticias: CoverageItem;
  reputacao: CoverageItem;
}

interface StructuredResponse {
  executor_key: ExecutorKey;
  title: string;
  summary: string;
  sections: Array<{ heading: string; body: string }>;
  recommended_actions: string[];
  evidence: string[];
  limitations: string[];
  metadata?: Record<string, unknown>;
}

function normalizeText(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function heuristicIntent(message: string): IntentResult {
  const lower = normalizeText(message);

  const base: IntentResult = {
    primary_intent: "unsupported",
    secondary_intents: [],
    geography: {
      uf: lower.includes("sp") || lower.includes("sao paulo") ? "SP" : null,
      granularity: lower.includes("zona") ? "zona" : lower.includes("cidade") || lower.includes("municip") ? "municipio" : "indefinido",
      municipios: [],
    },
    needs: {
      electoral_data: false,
      digital_data: false,
      territorial_news: false,
      reputation_data: false,
    },
    action_preference: "analyze",
    confidence: 0.45,
  };

  if (/(crise|ataque|reputa|denuncia|escandalo|escandalo)/.test(lower)) {
    return {
      ...base,
      primary_intent: "crisis_analysis",
      needs: { ...base.needs, reputation_data: true, territorial_news: true },
      confidence: 0.7,
    };
  }

  if (/(instagram|tiktok|conteudo|post|midia|trafego|anuncio|campanha digital)/.test(lower)) {
    return {
      ...base,
      primary_intent: "content_strategy",
      secondary_intents: ["digital_prioritization"],
      needs: { ...base.needs, digital_data: true, territorial_news: true },
      action_preference: "generate",
      confidence: 0.72,
    };
  }

  if (/(varr|busque|busca|colet|atualiz).*(notic|dor|bairro|pauta)/.test(lower)) {
    return {
      ...base,
      primary_intent: "thematic_opportunity",
      needs: { ...base.needs, territorial_news: true },
      action_preference: "collect",
      confidence: 0.78,
    };
  }

  if (/(presencial|porta a porta|caminhada|corpo a corpo|regioes|melhores regioes|onde fazer campanha|onde estao os votos)/.test(lower)) {
    return {
      ...base,
      primary_intent: /(internet|online|digital)/.test(lower) ? "hybrid_strategy" : "territorial_prioritization",
      secondary_intents: /(internet|online|digital)/.test(lower) ? ["field_prioritization", "digital_prioritization"] : ["field_prioritization"],
      needs: { ...base.needs, electoral_data: true, digital_data: /(internet|online|digital)/.test(lower), territorial_news: true },
      confidence: 0.75,
    };
  }

  if (/(potencial eleitoral|quantos votos|meta eleitoral|crescimento)/.test(lower)) {
    return {
      ...base,
      primary_intent: "electoral_potential",
      needs: { ...base.needs, electoral_data: true },
      confidence: 0.7,
    };
  }

  if (/(audiencia|publico|perfil do eleitor|demograf)/.test(lower)) {
    return {
      ...base,
      primary_intent: "audience_analysis",
      needs: { ...base.needs, electoral_data: true, digital_data: true },
      confidence: 0.68,
    };
  }

  if (/(concorr|adversar)/.test(lower)) {
    return {
      ...base,
      primary_intent: "competitor_analysis",
      needs: { ...base.needs, territorial_news: true, electoral_data: true },
      confidence: 0.65,
    };
  }

  if (/(dado|base|qualidade|consistencia|audit)/.test(lower)) {
    return {
      ...base,
      primary_intent: "data_quality",
      confidence: 0.65,
    };
  }

  return base;
}

async function classifyIntent(
  message: string,
  campaign: any,
  conversation: Array<{ role: string; content: string }>,
): Promise<IntentResult> {
  const fallback = heuristicIntent(message);
  if (!GEMINI_KEY) return fallback;

  try {
    const prompt = `Classifique a intencao do pedido abaixo para o Radar Eleitoral.

Campanha:
- Candidato: ${campaign.nome_candidato}
- Cargo: ${campaign.cargo}
- UF: ${campaign.sg_uf}

Historico recente:
${conversation.slice(-6).map((item) => `- ${item.role}: ${item.content}`).join("\n")}

Pedido atual:
${message}

Retorne SOMENTE JSON valido:
{
  "primary_intent": "territorial_prioritization|digital_prioritization|field_prioritization|hybrid_strategy|electoral_potential|audience_analysis|competitor_analysis|thematic_opportunity|content_strategy|crisis_analysis|data_quality|unsupported",
  "secondary_intents": ["..."],
  "geography": {
    "uf": "sigla ou null",
    "granularity": "municipio|zona|estado|indefinido",
    "municipios": ["nomes"]
  },
  "needs": {
    "electoral_data": true,
    "digital_data": false,
    "territorial_news": true,
    "reputation_data": false
  },
  "action_preference": "analyze|collect|generate",
  "confidence": 0.0
}`;

    const response = await fetch(`${GEMINI_URL}?key=${GEMINI_KEY}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: "application/json",
        },
      }),
    });

    const data = await response.json();
    const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? "{}";
    const parsed = JSON.parse(raw);
    return {
      primary_intent: parsed.primary_intent ?? fallback.primary_intent,
      secondary_intents: Array.isArray(parsed.secondary_intents) ? parsed.secondary_intents : fallback.secondary_intents,
      geography: {
        uf: parsed?.geography?.uf ?? fallback.geography.uf,
        granularity: parsed?.geography?.granularity ?? fallback.geography.granularity,
        municipios: Array.isArray(parsed?.geography?.municipios) ? parsed.geography.municipios : fallback.geography.municipios,
      },
      needs: {
        electoral_data: Boolean(parsed?.needs?.electoral_data ?? fallback.needs.electoral_data),
        digital_data: Boolean(parsed?.needs?.digital_data ?? fallback.needs.digital_data),
        territorial_news: Boolean(parsed?.needs?.territorial_news ?? fallback.needs.territorial_news),
        reputation_data: Boolean(parsed?.needs?.reputation_data ?? fallback.needs.reputation_data),
      },
      action_preference: parsed.action_preference ?? fallback.action_preference,
      confidence: Math.min(1, Math.max(0, Number(parsed.confidence) || fallback.confidence)),
    };
  } catch {
    return fallback;
  }
}

function officeFilter(cargo: string): { dsCargo: string; anoEleicao: number } {
  const normalized = normalizeText(cargo);
  if (normalized.includes("federal")) return { dsCargo: "DEPUTADO FEDERAL", anoEleicao: 2022 };
  if (normalized.includes("estadual")) return { dsCargo: "DEPUTADO ESTADUAL", anoEleicao: 2022 };
  if (normalized.includes("vereador")) return { dsCargo: "VEREADOR", anoEleicao: 2024 };
  if (normalized.includes("prefeito")) return { dsCargo: "PREFEITO", anoEleicao: 2024 };
  return { dsCargo: cargo.toUpperCase(), anoEleicao: 2024 };
}

async function getCoverage(campaign: any): Promise<CoverageSummary> {
  const office = officeFilter(campaign.cargo ?? "");
  const [electoral, digital, news, reputation] = await Promise.all([
    adminClient
      .from("vw_diretor_territorial_eleitoral")
      .select("municipio_id,data_atualizacao", { count: "exact" })
      .eq("sg_uf", campaign.sg_uf)
      .eq("ano_eleicao", office.anoEleicao)
      .eq("ds_cargo", office.dsCargo)
      .eq("status_dados", "validado_por_cargo")
      .limit(1),
    adminClient
      .from("social_analytics")
      .select("id,periodo_fim,created_at", { count: "exact" })
      .eq("campanha_id", campaign.id)
      .order("periodo_fim", { ascending: false })
      .limit(1),
    adminClient
      .from("inteligencia_territorial")
      .select("id,data_publicacao,criado_em,url_fonte", { count: "exact" })
      .eq("campanha_id", campaign.id)
      .eq("ativo", true)
      .not("url_fonte", "is", null)
      .order("data_publicacao", { ascending: false })
      .limit(1),
    adminClient
      .from("reputation_mentions")
      .select("id,published_at,collected_at,source_url", { count: "exact" })
      .eq("campaign_id", campaign.id)
      .not("source_url", "is", null)
      .order("collected_at", { ascending: false })
      .limit(1),
  ]);

  const electoralCount = electoral.count ?? 0;
  const digitalCount = digital.count ?? 0;
  const newsCount = news.count ?? 0;
  const reputationCount = reputation.count ?? 0;
  const electoralRow = electoral.data?.[0];
  const digitalRow = digital.data?.[0];
  const newsRow = news.data?.[0];
  const reputationRow = reputation.data?.[0];

  return {
    eleitoral: {
      status: electoral.error ? "error" : electoralCount > 0 ? "available" : "insufficient",
      coverage: electoralCount > 0 ? 1 : 0,
      records: electoralCount,
      source: "vw_diretor_territorial_eleitoral",
      updated_at: electoralRow?.data_atualizacao ? String(electoralRow.data_atualizacao) : null,
      note: electoral.error
        ? `Falha ao consultar a base eleitoral: ${electoral.error.message}`
        : electoralCount > 0
          ? `${electoralCount} municipios com historico TSE validado para ${office.dsCargo}/${office.anoEleicao} em ${campaign.sg_uf}.`
          : `Sem dados TSE validados para ${campaign.cargo} em ${campaign.sg_uf}. Importe os dados do SQLite local primeiro.`,
    },
    digital: {
      status: digital.error ? "error" : digitalCount > 0 ? "partial" : "not_connected",
      coverage: digitalCount > 0 ? 0.4 : 0,
      records: digitalCount,
      source: "Uploads oficiais da campanha em social_analytics",
      updated_at: digitalRow?.periodo_fim ?? digitalRow?.created_at ?? null,
      note: digital.error
        ? `Falha ao consultar analytics: ${digital.error.message}`
        : digitalCount > 0
          ? `${digitalCount} uploads de analytics; cobertura agregada da campanha, sem audiencia municipal.`
          : "Nenhum analytics social conectado a campanha.",
    },
    noticias: {
      status: news.error ? "error" : newsCount > 0 ? "partial" : "insufficient",
      coverage: newsCount > 0 ? 0.6 : 0,
      records: newsCount,
      source: "Fontes publicas com URL em inteligencia_territorial",
      updated_at: newsRow?.data_publicacao ?? newsRow?.criado_em ?? null,
      note: news.error
        ? `Falha ao consultar noticias: ${news.error.message}`
        : newsCount > 0
          ? `${newsCount} sinais territoriais com URL de origem; classificacao automatica exige revisao.`
          : "Sem inteligencia territorial citavel para esta campanha.",
    },
    reputacao: {
      status: reputation.error ? "error" : reputationCount > 0 ? "partial" : "not_connected",
      coverage: reputationCount > 0 ? 0.5 : 0,
      records: reputationCount,
      source: "Fontes publicas com URL em reputation_mentions",
      updated_at: reputationRow?.published_at ?? reputationRow?.collected_at ?? null,
      note: reputation.error
        ? `Falha ao consultar reputacao: ${reputation.error.message}`
        : reputationCount > 0
          ? `${reputationCount} mencoes reputacionais com URL de origem.`
          : "Nenhuma mencao reputacional real conectada.",
    },
  };
}

async function maybeRunNewsScan(
  authorization: string,
  campaign: any,
  municipios: string[],
): Promise<Record<string, unknown>> {
  const municipio = municipios[0] ?? campaign.nm_municipio ?? null;
  const response = await fetch(`${SUPABASE_URL}/functions/v1/varrer-noticias`, {
    method: "POST",
    headers: {
      Authorization: authorization,
      apikey: SUPABASE_ANON_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      campanha_id: campaign.id,
      municipio,
      uf: campaign.sg_uf,
    }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data?.error ?? "Falha ao acionar varrer-noticias");
  }
  return data;
}

async function loadTopTerritories(campaign: any, requestedMunicipalities: string[] = []) {
  const office = officeFilter(campaign.cargo ?? "");
  const limit = requestedMunicipalities.length ? 700 : 8;

  const requested = new Set(requestedMunicipalities.map(normalizeText));
  const filterRequested = (rows: any[]) => requested.size
    ? rows.filter((row) => requested.has(normalizeText(String(row.municipio_nome ?? ""))))
    : rows;


    const [volumeRes, shareRes] = await Promise.all([
    adminClient
      .from("vw_diretor_territorial_eleitoral")
      .select("municipio_id,municipio_nome,eleitorado,votos_validos,volume_historico_bloco,share_historico_bloco,comparecimento_historico,ranking_volume_historico,fonte,data_atualizacao,status_dados")
      .eq("sg_uf", campaign.sg_uf)
      .eq("ano_eleicao", office.anoEleicao)
      .eq("ds_cargo", office.dsCargo)
      .eq("status_dados", "validado_por_cargo")
      .order("ranking_volume_historico", { ascending: true })
      .limit(limit),
    adminClient
      .from("vw_diretor_territorial_eleitoral")
      .select("municipio_id,municipio_nome,eleitorado,votos_validos,volume_historico_bloco,share_historico_bloco,comparecimento_historico,ranking_share_historico,fonte,data_atualizacao,status_dados")
      .eq("sg_uf", campaign.sg_uf)
      .eq("ano_eleicao", office.anoEleicao)
      .eq("ds_cargo", office.dsCargo)
      .eq("status_dados", "validado_por_cargo")
      .order("ranking_share_historico", { ascending: true })
      .limit(limit),
  ]);

  if (volumeRes.error) throw new Error(`Falha no ranking eleitoral: ${volumeRes.error.message}`);
  if (shareRes.error) throw new Error(`Falha no ranking de afinidade: ${shareRes.error.message}`);

  return {
    office,
    rankingVolume: filterRequested(volumeRes.data ?? []).slice(0, 8),
    rankingShare: filterRequested(shareRes.data ?? []).slice(0, 8),
    requestedMunicipalities,
  };
}

async function loadTopIntelligence(campaignId: string, requestedMunicipalities: string[] = []) {
  const { data, error } = await adminClient
    .from("inteligencia_territorial")
    .select("municipio,titulo,tema,sentimento,urgencia,resumo,fonte,url_fonte,data_publicacao,confianca,processado_por")
    .eq("campanha_id", campaignId)
    .eq("ativo", true)
    .not("url_fonte", "is", null)
    .order("urgencia", { ascending: false })
    .limit(50);
  if (error) throw new Error(`Falha ao consultar inteligencia territorial: ${error.message}`);

  const requested = new Set(requestedMunicipalities.map(normalizeText));
  return (data ?? [])
    .filter((row: any) => !requested.size || requested.has(normalizeText(String(row.municipio ?? ""))))
    .slice(0, 8);
}

async function loadSocialSummary(campaignId: string) {
  const { data, error } = await adminClient
    .from("vw_social_analytics_resumo")
    .select("plataforma,ultimo_periodo,alcance_acumulado,impressoes_acumuladas,taxa_engajamento_media_pct,investimento_total,uploads_realizados")
    .eq("campanha_id", campaignId)
    .limit(5);
  if (error) throw new Error(`Falha ao consultar analytics sociais: ${error.message}`);
  return data ?? [];
}

async function loadReputationSummary(campaignId: string) {
  const { data, error } = await adminClient
    .from("reputation_mentions")
    .select("title,source_name,source_url,published_at,collected_at,sentiment,reputational_risk,urgency_score,ai_summary,recommended_action")
    .eq("campaign_id", campaignId)
    .not("source_url", "is", null)
    .order("collected_at", { ascending: false })
    .limit(8);
  if (error) throw new Error(`Falha ao consultar reputacao: ${error.message}`);
  return data ?? [];
}

function chooseExecutor(intent: IntentResult, message: string): ExecutorKey {
  const normalized = normalizeText(message);
  if (intent.primary_intent === "data_quality") return "data_quality";
  if (intent.primary_intent === "crisis_analysis") return "crisis_strategy";
  if (intent.needs.reputation_data || /(reputa|mencao|boato|ataque|denuncia|escandalo|crise)/.test(normalized)) return "reputation_scan";
  if (intent.action_preference === "collect" || /(varr|atualiz|busque).*(notic|dor)/.test(normalized)) return "news_scan";
  if (intent.primary_intent === "content_strategy" || intent.primary_intent === "digital_prioritization") return "content_strategy";
  if (
    intent.primary_intent === "territorial_prioritization" ||
    intent.primary_intent === "field_prioritization" ||
    intent.primary_intent === "hybrid_strategy" ||
    intent.primary_intent === "electoral_potential"
  ) {
    return "territorial_strategy";
  }
  return "general_guidance";
}

function territoryLine(row: any, mode: "volume" | "share"): string {
  const principal = mode === "volume"
    ? `${Number(row.volume_historico_bloco ?? 0).toLocaleString("pt-BR")} votos historicos do bloco de referencia`
    : `${Number(row.share_historico_bloco ?? 0).toLocaleString("pt-BR")}% de share historico do bloco de referencia`;
  const total = `total de votos validos do cargo ${Number(row.votos_validos ?? 0).toLocaleString("pt-BR")}`;
  return `${row.municipio_nome}: ${principal}; ${total}.`;
}

async function executeTerritorialStrategy(
  campaign: any,
  intent: IntentResult,
  coverage: CoverageSummary,
): Promise<StructuredResponse> {
  const { office, rankingVolume, rankingShare, requestedMunicipalities } = await loadTopTerritories(
    campaign,
    intent.geography.municipios,
  );
  const topIntel = await loadTopIntelligence(campaign.id, intent.geography.municipios);
  const digital = await loadSocialSummary(campaign.id);

  const volumeBlock = rankingVolume.length
    ? rankingVolume.slice(0, 5).map((row: any) => territoryLine(row, "volume")).join("\n")
    : "Nao ha ranking eleitoral validado por cargo para exibir.";
  const shareBlock = rankingShare.length
    ? rankingShare.slice(0, 5).map((row: any) => territoryLine(row, "share")).join("\n")
    : "Nao ha ranking de afinidade disponivel.";
  const intelBlock = topIntel.length
    ? topIntel.slice(0, 5).map((item: any) => {
      const date = item.data_publicacao ? new Date(item.data_publicacao).toLocaleDateString("pt-BR") : "data nao informada";
      return `${item.municipio}: ${item.tema} / urgencia classificada ${item.urgencia}/10 / ${item.titulo} / ${item.fonte} / ${date} / ${item.url_fonte}`;
    }).join("\n")
    : "Nenhum sinal territorial citavel disponivel para o recorte.";
  const digitalBlock = digital.length
    ? digital.map((item: any) => `${item.plataforma}: alcance ${item.alcance_acumulado ?? 0}, engajamento medio ${item.taxa_engajamento_media_pct ?? 0}%, uploads ${item.uploads_realizados}.`).join("\n")
    : "Nao ha analytics digitais conectados.";

  const limitations = [
    coverage.digital.note,
    coverage.eleitoral.note,
    "Volume e share sao historicos do bloco partidario de referencia; nao sao votos atuais nem intencao de voto do candidato.",
    "O bloco de referencia e uma hipotese analitica fixa e deve ser configurado por campanha em uma proxima etapa.",
    "Nao existe audiencia digital por municipio enquanto nao houver fonte oficial conectada.",
  ];

  return {
    executor_key: "territorial_strategy",
    title: "Leitura territorial com historico TSE validado",
    summary: `Recorte factual de ${office.dsCargo}/${office.anoEleicao} em ${campaign.sg_uf}${requestedMunicipalities.length ? ` para ${requestedMunicipalities.join(", ")}` : ""}.`,
    sections: [
      { heading: "Volume historico do bloco de referencia", body: volumeBlock },
      { heading: "Afinidade historica do bloco de referencia", body: shareBlock },
      { heading: "Sinais territoriais com fonte", body: intelBlock },
      { heading: "Analytics conectados", body: digitalBlock },
    ],
    recommended_actions: [
      "Use volume e share historicos como triagem inicial, nunca como previsao de votos.",
      "Valide os municipios priorizados com pesquisa, operacao local e dados atuais da campanha antes de investir.",
      topIntel.length
        ? "Revise manualmente as fontes territoriais citadas antes de transformar sinais em narrativa."
        : "Colete noticias locais citaveis antes de recomendar narrativa territorial.",
    ],
    evidence: [
      `vw_diretor_territorial_eleitoral: ${office.dsCargo}/${office.anoEleicao}/${campaign.sg_uf}; status validado_por_cargo; ${rankingVolume.length} linhas retornadas.`,
      ...topIntel.slice(0, 5).map((item: any) => `${item.fonte}: ${item.url_fonte}`),
      digital.length ? `vw_social_analytics_resumo: ${digital.length} plataformas com upload.` : "social_analytics: 0 uploads.",
    ],
    limitations,
    metadata: {
      ranking_volume_count: rankingVolume.length,
      ranking_share_count: rankingShare.length,
      intel_count: topIntel.length,
      digital_count: digital.length,
    },
  };
}

async function executeNewsScan(
  authorization: string,
  campaign: any,
  intent: IntentResult,
): Promise<StructuredResponse> {
  const scanResult = await maybeRunNewsScan(authorization, campaign, intent.geography.municipios);
  const topIntel = await loadTopIntelligence(campaign.id, intent.geography.municipios);

  return {
    executor_key: "news_scan",
    title: "Varredura automatica de noticias",
    summary: "O Radar acionou automaticamente o coletor de noticias e reclassificou o material no banco territorial.",
    sections: [
      {
        heading: "Resultado da varredura",
        body: `Municipio alvo: ${String(scanResult.municipio ?? campaign.nm_municipio ?? "nao definido")}/${String(scanResult.uf ?? campaign.sg_uf)}.\nNoticias encontradas: ${String(scanResult.noticias_encontradas ?? 0)}.\nClassificadas: ${String(scanResult.classificadas ?? 0)}.\nSalvas: ${String(scanResult.salvas ?? 0)}.`,
      },
      {
        heading: "Top sinais territoriais apos a coleta",
        body: topIntel.length
          ? topIntel.slice(0, 5).map((item: any) => `${item.municipio}: ${item.tema} / urgencia ${item.urgencia} / ${item.titulo}`).join("\n")
          : "Nenhum sinal territorial relevante foi salvo apos a varredura.",
      },
    ],
    recommended_actions: [
      "Revisar as 3 dores mais urgentes e transformar em narrativa de campanha.",
      "Atualizar briefing do municipio se a coleta trouxe novos temas recorrentes.",
      "Repetir a varredura apenas quando houver municipio prioritario ou nova pauta relevante.",
    ],
    evidence: [
      "Acionamento interno da Edge Function varrer-noticias.",
      ...topIntel.slice(0, 5).map((item: any) => `${item.fonte}: ${item.url_fonte}`),
    ],
    limitations: [
      "A varredura depende de cobertura publica de Google News RSS.",
      "A coleta identifica sinal territorial; nao substitui validacao politica humana.",
    ],
    metadata: scanResult,
  };
}

async function maybeRunReputationScan(
  authorization: string,
  campaign: any,
): Promise<Record<string, unknown>> {
  const response = await fetch(`${SUPABASE_URL}/functions/v1/monitor-reputation`, {
    method: "POST",
    headers: {
      Authorization: authorization,
      apikey: SUPABASE_ANON_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      campaign_id: campaign.id,
    }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data?.error ?? "Falha ao acionar monitor-reputation");
  }
  return data;
}

async function executeReputationScan(
  authorization: string,
  campaign: any,
  coverage: CoverageSummary,
): Promise<StructuredResponse> {
  const scanResult = await maybeRunReputationScan(authorization, campaign);
  const reputation = await loadReputationSummary(campaign.id);

  return {
    executor_key: "reputation_scan",
    title: "Monitoramento reputacional automatizado",
    summary: "O Radar acionou a coleta reputacional real e atualizou mencoes, sinais e alertas ligados a campanha.",
    sections: [
      {
        heading: "Resultado da coleta",
        body: `Termos processados: ${String(scanResult.terms_processed ?? 0)}\nMenções encontradas: ${String(scanResult.mentions_found ?? 0)}\nInseridas: ${String(scanResult.inserted ?? 0)}\nDuplicadas ignoradas: ${String(scanResult.duplicates_ignored ?? 0)}\nAlertas criados: ${String(scanResult.alerts_created ?? 0)}`,
      },
      {
        heading: "Últimas menções reais",
        body: reputation.length
          ? reputation.slice(0, 5).map((item: any) => `${item.sentiment} | ${item.source_name} | ${item.title} | ${item.source_url}`).join("\n")
          : "A coleta terminou sem novas menções publicadas no momento.",
      },
    ],
    recommended_actions: [
      "Revisar termos monitorados e ampliar com concorrentes diretos e variações do nome da candidata.",
      "Se surgirem menções críticas, abrir a Sala de Crise e responder com linguagem preventiva.",
      "Rodar a coleta novamente após novas publicações ou movimentação de imprensa local.",
    ],
    evidence: [
      "Acionamento interno da Edge Function monitor-reputation.",
      ...reputation.slice(0, 5).map((item: any) => `${item.source_name}: ${item.source_url}`),
    ],
    limitations: [
      coverage.reputacao.note,
      "A coleta depende de monitoramento ativo e fontes públicas indexadas.",
    ],
    metadata: scanResult,
  };
}

async function executeContentStrategy(
  campaign: any,
  coverage: CoverageSummary,
  intent: IntentResult,
): Promise<StructuredResponse> {
  const digital = await loadSocialSummary(campaign.id);
  const intel = await loadTopIntelligence(campaign.id, intent.geography.municipios);

  if (!digital.length && !intel.length) {
    return executeInsufficientData("content_strategy", coverage, [
      "analytics sociais oficiais",
      "sinais territoriais com URL de origem",
    ]);
  }

  return {
    executor_key: "content_strategy",
    title: "Estrategia de conteudo automatica",
    summary: digital.length && intel.length
      ? "O Radar cruzou uploads de analytics com sinais territoriais citaveis."
      : digital.length
        ? "O Radar encontrou analytics oficiais, mas nao encontrou sinais territoriais citaveis."
        : "O Radar encontrou sinais territoriais citaveis, mas nao ha analytics sociais conectados.",
    sections: [
      {
        heading: "Base digital disponivel",
        body: digital.length
          ? digital.map((item: any) => `${item.plataforma}: alcance ${item.alcance_acumulado ?? 0}, engajamento medio ${item.taxa_engajamento_media_pct ?? 0}%, investimento ${item.investimento_total ?? 0}.`).join("\n")
          : "Nenhum analytics digital disponivel para esta campanha.",
      },
      {
        heading: "Temas com maior tracao territorial",
        body: intel.length
          ? intel.slice(0, 5).map((item: any) => `${item.tema}: ${item.titulo} (${item.municipio}, ${item.fonte}, ${item.url_fonte})`).join("\n")
          : "Nenhuma dor territorial recente para ancorar a comunicacao.",
      },
      {
        heading: "Leitura automatica",
        body: digital.length && intel.length
          ? "Use os temas territoriais mais urgentes como motor de conteudo, e concentre distribuicao nas plataformas com maior alcance acumulado da campanha."
          : "A campanha ainda nao tem camadas suficientes para automacao de conteudo realmente forte; conecte analytics e mantenha a inteligencia territorial atualizada.",
      },
    ],
    recommended_actions: [
      intel.length
        ? "Revisar as fontes citadas e selecionar os sinais confirmados para pauta."
        : "Coletar sinais territoriais citaveis antes de definir pauta local.",
      digital.length
        ? "Usar somente as metricas importadas como baseline de plataforma."
        : "Importar relatorio oficial antes de recomendar plataforma, verba ou KPI.",
      coverage.digital.status === "not_connected"
        ? "Subir analytics de Instagram/Facebook/TikTok para o Radar antes de escalar investimento."
        : "Testar criativos por tema e comparar resposta por plataforma.",
    ],
    evidence: [
      digital.length ? "View vw_social_analytics_resumo." : "Sem base social conectada.",
      ...intel.slice(0, 5).map((item: any) => `${item.fonte}: ${item.url_fonte}`),
    ],
    limitations: [
      coverage.digital.note,
      "Nao existe hoje granularidade digital por municipio; a recomendacao ainda e campanha-wide.",
    ],
  };
}

async function executeCrisisStrategy(campaign: any, coverage: CoverageSummary): Promise<StructuredResponse> {
  const reputation = await loadReputationSummary(campaign.id);
  const intel = await loadTopIntelligence(campaign.id);

  return {
    executor_key: "crisis_strategy",
    title: "Resposta automatica de risco e reputacao",
    summary: "O Radar cruzou mencoes reputacionais e sinais territoriais para orientar a resposta.",
    sections: [
      {
        heading: "Mencoes reputacionais recentes",
        body: reputation.length
          ? reputation.slice(0, 5).map((item: any) => `${item.source_name}: risco reputacional classificado ${item.reputational_risk ?? 0}/10, urgencia ${item.urgency_score ?? 0}/10, acao sugerida ${item.recommended_action ?? "monitorar"} - ${item.ai_summary ?? item.title} - ${item.source_url}`).join("\n")
          : "Nao ha mencoes reputacionais suficientes registradas.",
      },
      {
        heading: "Contexto territorial util para resposta",
        body: intel.length
          ? intel.slice(0, 4).map((item: any) => `${item.municipio}: ${item.tema} / ${item.titulo}`).join("\n")
          : "Nao ha inteligencia territorial suficiente para contextualizar a crise.",
      },
    ],
    recommended_actions: reputation.length
      ? [
          "Abrir as fontes citadas e confirmar contexto, autoria e data antes de responder.",
          "Se o risco estiver alto, validar a narrativa final no Sinal Verde antes de publicar.",
          "Registrar a decisao e a evidencia utilizada na resposta.",
        ]
      : ["Conectar o monitoramento reputacional antes de recomendar resposta publica."],
    evidence: [
      ...reputation.slice(0, 5).map((item: any) => `${item.source_name}: ${item.source_url}`),
      ...intel.slice(0, 3).map((item: any) => `${item.fonte}: ${item.url_fonte}`),
    ],
    limitations: [
      coverage.reputacao.note,
      "Nao emitir parecer juridico definitivo dentro do Radar.",
    ],
  };
}

function executeInsufficientData(
  executorKey: ExecutorKey,
  coverage: CoverageSummary,
  missing: string[],
): StructuredResponse {
  return {
    executor_key: executorKey,
    title: "Dados insuficientes para uma resposta factual",
    summary: "O Radar interrompeu a recomendacao porque a evidencia obrigatoria nao esta disponivel.",
    sections: [
      {
        heading: "Dados ausentes",
        body: missing.map((item) => `- ${item}`).join("\n"),
      },
      {
        heading: "Cobertura consultada",
        body: [
          `Eleitoral: ${coverage.eleitoral.records} registros - ${coverage.eleitoral.note}`,
          `Digital: ${coverage.digital.records} registros - ${coverage.digital.note}`,
          `Noticias: ${coverage.noticias.records} registros - ${coverage.noticias.note}`,
          `Reputacao: ${coverage.reputacao.records} registros - ${coverage.reputacao.note}`,
        ].join("\n"),
      },
    ],
    recommended_actions: [
      "Conectar ou importar a fonte ausente e repetir exatamente a mesma pergunta.",
    ],
    evidence: [],
    limitations: ["Nenhum numero, ranking ou recomendacao foi inferido sem fonte."],
    metadata: { missing },
  };
}

function executeDataQuality(coverage: CoverageSummary): StructuredResponse {
  const rows = Object.entries(coverage).map(([name, item]) => {
    const updated = item.updated_at ?? "nao informado";
    return `${name}: ${item.status}; ${item.records} registros; fonte: ${item.source}; atualizado em: ${updated}; ${item.note}`;
  });

  return {
    executor_key: "data_quality",
    title: "Auditoria das bases conectadas",
    summary: "Leitura direta da cobertura disponivel no momento desta consulta.",
    sections: [{ heading: "Cobertura real", body: rows.join("\n") }],
    recommended_actions: [
      coverage.eleitoral.status !== "available"
        ? "Concluir a carga TSE validada por cargo antes de responder perguntas territoriais."
        : "Manter checksum e recorte eleitoral versionados.",
      coverage.digital.records === 0
        ? "Importar relatorio oficial de midia para habilitar recomendacoes digitais."
        : "Validar periodo e arquivo de cada upload social.",
      coverage.reputacao.records === 0
        ? "Cadastrar termos e executar coleta reputacional para habilitar analise de crise."
        : "Revisar as URLs de origem antes de qualquer resposta publica.",
    ],
    evidence: Object.values(coverage).map((item) => `${item.source}: ${item.records} registros.`),
    limitations: [
      "Contagem de registros mede disponibilidade, nao garante representatividade estatistica.",
    ],
    metadata: {
      generated_at: new Date().toISOString(),
      total_records: Object.values(coverage).reduce((sum, item) => sum + item.records, 0),
    },
  };
}

function executeGeneralGuidance(coverage: CoverageSummary): StructuredResponse {
  return {
    executor_key: "general_guidance",
    title: "Pedido recebido, mas ainda sem rota automatica completa",
    summary: "O comando foi interpretado, mas nao caiu em uma acao operacional especifica do Radar.",
    sections: [
      {
        heading: "O que o Radar consegue automatizar agora",
        body: [
          "- priorizacao territorial e eleitoral",
          "- varredura de noticias e dores locais",
          "- estrategia de conteudo baseada em dados conectados",
          "- leitura de mencoes reputacionais",
        ].join("\n"),
      },
      {
        heading: "Cobertura atual",
        body: [
          `Eleitoral: ${coverage.eleitoral.status} - ${coverage.eleitoral.note}`,
          `Digital: ${coverage.digital.status} - ${coverage.digital.note}`,
          `Noticias: ${coverage.noticias.status} - ${coverage.noticias.note}`,
          `Reputacao: ${coverage.reputacao.status} - ${coverage.reputacao.note}`,
        ].join("\n"),
      },
    ],
    recommended_actions: [
      "Reformular o comando com objetivo mais direto: onde investir, onde fazer presencial, buscar noticias, gerar conteudo ou analisar crise.",
    ],
    evidence: [],
    limitations: ["O roteador ainda nao possui executor dedicado para este tipo de pedido."],
  };
}

function deterministicMarkdown(
  intent: IntentResult,
  coverage: CoverageSummary,
  structured: StructuredResponse,
): string {
  const sections = structured.sections
    .map((section) => `**${section.heading}**\n${section.body}`)
    .join("\n\n");
  const actions = structured.recommended_actions.map((item) => `- ${item}`).join("\n");
  const evidence = structured.evidence.length
    ? structured.evidence.map((item) => `- ${item}`).join("\n")
    : "- Sem evidencias adicionais registradas.";
  const limitations = structured.limitations.map((item) => `- ${item}`).join("\n");

  return [
    `**${structured.title}**`,
    structured.summary,
    "",
    sections,
    "",
    "**Proximo passo**",
    actions,
    "",
    "**Cobertura**",
    `- Eleitoral: ${coverage.eleitoral.status}; ${coverage.eleitoral.records} registros; atualizado em ${coverage.eleitoral.updated_at ?? "N/D"}`,
    `- Digital: ${coverage.digital.status}; ${coverage.digital.records} registros; atualizado em ${coverage.digital.updated_at ?? "N/D"}`,
    `- Noticias: ${coverage.noticias.status}; ${coverage.noticias.records} registros; atualizado em ${coverage.noticias.updated_at ?? "N/D"}`,
    `- Reputacao: ${coverage.reputacao.status}; ${coverage.reputacao.records} registros; atualizado em ${coverage.reputacao.updated_at ?? "N/D"}`,
    "",
    "**Evidencias**",
    evidence,
    "",
    "**Limitacoes**",
    limitations,
    "",
    `Intento detectado: ${intent.primary_intent}. Executor acionado: ${structured.executor_key}.`,
  ].join("\n");
}

async function composeResponse(
  structured: StructuredResponse,
  intent: IntentResult,
  coverage: CoverageSummary,
  _campaign: any,
): Promise<string> {
  return deterministicMarkdown(intent, coverage, structured);
}

async function safeAuditInsert(
  campaignId: string,
  userId: string,
  message: string,
  intent: IntentResult,
  executorKey: ExecutorKey,
  responseMarkdown: string,
  structured: StructuredResponse,
  coverage: CoverageSummary,
) {
  try {
    const queryHash = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(`${campaignId}|${message}|${intent.primary_intent}|${executorKey}`),
    );
    const hashHex = Array.from(new Uint8Array(queryHash))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");

    const { data: queryRow, error: queryError } = await adminClient
      .from("diretor_ia_queries")
      .insert({
        campanha_id: campaignId,
        user_id: userId,
        user_message: message,
        primary_intent: intent.primary_intent,
        secondary_intents: intent.secondary_intents,
        geography: intent.geography,
        answer_mode: executorKey,
        query_hash: hashHex,
      })
      .select("id")
      .single();

    if (queryError || !queryRow?.id) return;

    await adminClient.from("diretor_ia_query_sources").insert([
      {
        query_id: queryRow.id,
        source_type: "coverage",
        source_name: "coverage_summary",
        coverage_status: coverage.eleitoral.status,
        details: coverage,
      },
      {
        query_id: queryRow.id,
        source_type: "executor",
        source_name: executorKey,
        coverage_status: "available",
        details: structured.metadata ?? {},
      },
    ]);

    await adminClient.from("diretor_ia_responses").insert({
      query_id: queryRow.id,
      executor_key: executorKey,
      response_markdown: responseMarkdown,
      structured_payload: structured,
    });
  } catch {
    // auditoria e cache sao opcionais; nunca derrubar a resposta principal
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const authorization = req.headers.get("Authorization");
    if (!authorization) throw new Error("Usuario nao autenticado");

    const userClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: { headers: { Authorization: authorization } },
    });
    const { data: userData, error: userError } = await userClient.auth.getUser();
    if (userError || !userData.user) throw new Error("Usuario nao autenticado");

    const body = await req.json();
    const campaignId = body.campaign_id;
    const message = String(body.message ?? "").trim();
    const conversation = Array.isArray(body.conversation) ? body.conversation : [];

    if (!campaignId || !message) {
      return new Response(JSON.stringify({ error: "campaign_id e message sao obrigatorios" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: campaign, error: campaignError } = await userClient
      .from("campanhas")
      .select("*")
      .eq("id", campaignId)
      .single();

    if (campaignError || !campaign) {
      return new Response(JSON.stringify({ error: "Campanha nao encontrada ou acesso negado" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    await consumeUsage(userClient, campaignId, "ai_requests");

    const intent = await classifyIntent(message, campaign, conversation);
    const coverage = await getCoverage(campaign);
    const executorKey = chooseExecutor(intent, message);

    let structured: StructuredResponse;
    if (executorKey === "territorial_strategy" && coverage.eleitoral.status !== "available") {
      structured = executeInsufficientData(executorKey, coverage, [
        `historico TSE validado para ${campaign.cargo}/${campaign.sg_uf}`,
      ]);
    } else if (executorKey === "crisis_strategy" && coverage.reputacao.records === 0) {
      structured = executeInsufficientData(executorKey, coverage, [
        "mencoes reputacionais com URL de origem",
      ]);
    } else if (executorKey === "reputation_scan") {
      structured = await executeReputationScan(authorization, campaign, coverage);
    } else if (executorKey === "news_scan") {
      structured = await executeNewsScan(authorization, campaign, intent);
    } else if (executorKey === "content_strategy") {
      structured = await executeContentStrategy(campaign, coverage, intent);
    } else if (executorKey === "crisis_strategy") {
      structured = await executeCrisisStrategy(campaign, coverage);
    } else if (executorKey === "territorial_strategy") {
      structured = await executeTerritorialStrategy(campaign, intent, coverage);
    } else if (executorKey === "data_quality") {
      structured = executeDataQuality(coverage);
    } else {
      structured = executeGeneralGuidance(coverage);
    }

    const responseMarkdown = await composeResponse(structured, intent, coverage, campaign);

    await safeAuditInsert(
      campaignId,
      userData.user.id,
      message,
      intent,
      executorKey,
      responseMarkdown,
      structured,
      coverage,
    );

    return new Response(JSON.stringify({
      ok: true,
      intent,
      coverage,
      executor_key: executorKey,
      structured,
      response_markdown: responseMarkdown,
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro interno";
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
