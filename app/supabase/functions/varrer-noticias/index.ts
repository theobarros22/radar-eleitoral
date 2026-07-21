// ============================================================
// EDGE FUNCTION: varrer-noticias v2
// Google News RSS → Gemini classifica → salva no Supabase
// Executar via cron 1x/dia ou trigger manual
// Sem dependência de API paga (Google Custom Search)
// ============================================================

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
import { consumeUsage } from "../_shared/usage.ts";
import { checkError } from "../_shared/db.ts";
import { callGeminiDetailed, parseStrictJson } from "../_shared/gemini.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_KEY = (Deno.env.get("SB_SECRET_KEY") ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"))!;
const GEMINI_KEY = Deno.env.get("GEMINI_API_KEY")!;

const adminClient = createClient(SUPABASE_URL, SUPABASE_KEY);

/** Modelo efetivo da última chamada Gemini (fallback pode mudar). */
let lastGeminiModelUsed = "gemini-fallback-chain";

const TEMAS_VALIDOS = [
  "educacao", "saude", "seguranca", "saneamento", "transporte",
  "economia", "meio_ambiente", "habitacao", "cultura_lazer", "politica",
] as const;

// ── Buscar notícias via Google News RSS (GRATUITO) ──────────
async function buscarNoticias(
  municipio: string,
  uf: string,
  fontesPrioritarias: Array<{ nome: string; url: string; relevancia: number }>
): Promise<Array<{ titulo: string; snippet: string; url: string; fonte: string }>> {
  const queries = [
    `${municipio} ${uf} saúde`,
    `${municipio} ${uf} segurança`,
    `${municipio} ${uf} educação`,
    `${municipio} ${uf} saneamento`,
    `${municipio} ${uf} transporte`,
    `${municipio} ${uf} trânsito`,
    `${municipio} ${uf} eventos serviços públicos`,
    `${municipio} ${uf} problemas moradores`,
  ];

  // Fontes cadastradas pelo operador entram antes da busca geral. Redes sociais
  // não entram aqui: Google News não é um coletor confiável de Instagram/Facebook.
  const consultasPrioritarias = fontesPrioritarias.slice(0, 6).map((fonte) => ({
    query: `${municipio} site:${new URL(fonte.url).hostname.replace(/^www\./, "")}`,
    fonte: fonte.nome,
  }));
  const consultas = [
    ...consultasPrioritarias,
    ...queries.map((query) => ({ query, fonte: null as string | null })),
  ];

  const resultados: Array<{ titulo: string; snippet: string; url: string; fonte: string }> = [];
  const seen = new Set<string>();

  for (const consulta of consultas) {
    try {
      const rssUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(consulta.query)}&hl=pt-BR&gl=BR&ceid=BR:pt-419`;
      const res = await fetch(rssUrl);
      const xml = await res.text();

      // Parse XML sem dependências
      const items = xml.match(/<item>([\s\S]*?)<\/item>/g) ?? [];

      for (const item of items.slice(0, 3)) {
        const titulo = item.match(/<title>(.*?)<\/title>/)?.[1]
          ?.replace(/<!\[CDATA\[(.*?)\]\]>/g, "$1")
          ?.replace(/&amp;/g, "&")
          ?.replace(/&lt;/g, "<")
          ?.replace(/&gt;/g, ">")
          ?.replace(/&quot;/g, '"') ?? "";

        const url = item.match(/<link>(.*?)<\/link>/)?.[1]
          ?? item.match(/<link\/>\s*(.*?)(?=\s*<)/)?.[1] ?? "";

        const fonte = consulta.fonte ?? item.match(/<source.*?>(.*?)<\/source>/)?.[1] ?? "";

        if (titulo && !seen.has(titulo)) {
          seen.add(titulo);
          resultados.push({ titulo, snippet: titulo, url, fonte });
        }
      }
    } catch (e) {
      console.error(`[RSS] Erro buscando "${consulta.query}":`, e);
    }

    // Rate limit entre queries
    await new Promise((r) => setTimeout(r, 300));
  }

  console.log(`[RSS] ${resultados.length} notícias únicas de ${consultas.length} queries`);
  return resultados;
}

// ── Classificar via Gemini 2.5 Flash ────────────────────────
async function classificarComGemini(
  noticias: Array<{ titulo: string; snippet: string; url: string; fonte: string }>,
  municipio: string,
  uf: string
): Promise<Array<{
  titulo: string;
  resumo: string;
  url: string;
  tema: string;
  sentimento: string;
  urgencia: number;
  bairro: string | null;
  palavras_chave: string[];
  latitude: number | null;
  longitude: number | null;
  confianca: number;
}>> {
  if (!noticias.length) return [];

  const batch = noticias.slice(0, 10); // max 10 para evitar truncamento

  const prompt = `Você é um analista de inteligência territorial eleitoral.

Classifique cada notícia abaixo sobre o município de ${municipio}/${uf}.

REGRAS:
- Ignore notícias que NÃO sejam sobre ${municipio} ou região
- Para cada notícia RELEVANTE, retorne um objeto JSON

Para CADA notícia relevante, retorne:
- titulo: título limpo (max 120 chars)
- resumo: resumo em 1 frase da dor/problema/fato (max 200 chars)
- tema: EXATAMENTE um de [educacao, saude, seguranca, saneamento, transporte, economia, meio_ambiente, habitacao, cultura_lazer, politica]
- sentimento: "positivo", "negativo" ou "neutro"
- urgencia: 1 a 10 (10 = muito urgente para campanha)
- bairro: nome do bairro mencionado ou null
- palavras_chave: array de 3-5 palavras-chave
- latitude: coordenada se conseguir inferir do bairro em ${municipio}, ou null
- longitude: coordenada se conseguir inferir do bairro em ${municipio}, ou null
- confianca: 0.0 a 1.0 da sua confiança na classificação

Retorne APENAS um array JSON válido. Se nenhuma notícia for relevante, retorne [].

NOTÍCIAS:
${batch.map((n, i) => `[${i + 1}] ${n.titulo}\nFonte: ${n.fonte}\nURL: ${n.url}`).join("\n\n")}`;

  // Sem engolir erro: truncado/vazio/JSON inválido propaga (G5 — tolerância zero).
  const { text, model } = await callGeminiDetailed(prompt, GEMINI_KEY, {
    temperature: 0.2,
    maxOutputTokens: 8192,
    responseMimeType: "application/json",
    label: "varrer-noticias",
  });
  lastGeminiModelUsed = model;

  const parsed = parseStrictJson<any[]>(text);
  if (!Array.isArray(parsed)) {
    throw new Error("Gemini retornou JSON que não é array de notícias");
  }

  return parsed.map((item: any) => ({
    ...item,
    tema: TEMAS_VALIDOS.includes(item.tema) ? item.tema : "politica",
    sentimento: ["positivo", "negativo", "neutro"].includes(item.sentimento) ? item.sentimento : "neutro",
    urgencia: Math.min(10, Math.max(1, Number(item.urgencia) || 5)),
    confianca: Math.min(1, Math.max(0, Number(item.confianca) || 0.5)),
  }));
}

// ── Handler principal ────────────────────────────────────────
serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const authorization = req.headers.get("Authorization");
    if (!authorization) throw new Error("Usuario nao autenticado");

    const userClient = createClient(
      SUPABASE_URL,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authorization } } }
    );
    const { data: userData } = await userClient.auth.getUser();
    if (!userData.user) throw new Error("Usuario nao autenticado");

    const body = await req.json();
    const { campanha_id } = body;

    if (!campanha_id) {
      return new Response(
        JSON.stringify({ error: "campanha_id obrigatório" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Buscar dados da campanha
    const { data: campanha } = await userClient
      .from("campanhas")
      .select("id, sg_uf")
      .eq("id", campanha_id)
      .single();

    if (!campanha) {
      return new Response(
        JSON.stringify({ error: "Campanha não encontrada" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    await consumeUsage(userClient, campanha_id, "news_scans");
    await consumeUsage(userClient, campanha_id, "ai_requests");

    // Buscar municípios dos territórios vinculados
    // BUG CORRIGIDO 17/07: campanha_territorios NÃO TEM coluna nm_municipio
    // (só cd_municipio, sg_uf, prioridade, ativo) — o select antigo pedia uma
    // coluna inexistente, a query sempre retornava error (nunca checado),
    // territorios ficava undefined e caía direto no fallback "Maricá" — pra
    // QUALQUER campanha, sempre. Nome vem de municipios_correspondencia via
    // cd_municipio_tse (fix da RLS dessa tabela: migration 059).
    const territorios = checkError(
      await userClient
        .from("campanha_territorios")
        .select("cd_municipio, sg_uf")
        .eq("campanha_id", campanha_id)
        .eq("ativo", true),
      "campanha_territorios"
    );

    let nomeMunicipioResolvido: string | null = null;
    if (territorios?.[0]?.cd_municipio) {
      const correspondencia = checkError(
        await userClient
          .from("municipios_correspondencia")
          .select("nm_municipio, sg_uf")
          .eq("cd_municipio_tse", territorios[0].cd_municipio)
          .maybeSingle(),
        "municipios_correspondencia"
      );
      nomeMunicipioResolvido = correspondencia?.nm_municipio ?? null;
    }

    // Determinar município: body > território resolvido > fallback (loga se cair aqui)
    const municipio = body.municipio ?? nomeMunicipioResolvido ?? "Maricá";
    if (!body.municipio && !nomeMunicipioResolvido) {
      console.error(`[VARREDURA] Não resolveu município pra campanha ${campanha_id} — caindo no fallback "Maricá". territorios:`, territorios);
    }
    const uf = territorios?.[0]?.sg_uf ?? campanha.sg_uf ?? body.uf ?? "RJ";

    const municipioTag = `municipio:${municipio.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`;
    const fontes = checkError(
      await adminClient
        .from("fontes_monitoramento")
        .select("nome,url,relevancia,tipo,tags")
        .in("sg_uf", [uf, "BR"])
        .eq("ativo", true)
        .order("relevancia", { ascending: false }),
      "fontes_monitoramento"
    ) ?? [];
    const fontesPrioritarias = fontes
      .filter((fonte: any) => ["portal", "jornal", "oficial", "tv", "radio"].includes(fonte.tipo))
      .filter((fonte: any) => fonte.url && (fonte.tags ?? []).includes(municipioTag))
      .map((fonte: any) => ({ nome: fonte.nome, url: fonte.url, relevancia: fonte.relevancia }));

    console.log(`[VARREDURA] Iniciando para ${municipio}/${uf} com ${fontesPrioritarias.length} fontes prioritárias...`);

    // 1. Buscar notícias via Google News RSS
    const noticias = await buscarNoticias(municipio, uf, fontesPrioritarias);
    console.log(`[VARREDURA] ${noticias.length} notícias encontradas`);

    if (!noticias.length) {
      return new Response(JSON.stringify({
        status: "ok",
        message: "Nenhuma notícia encontrada",
        municipio,
        uf,
        total: 0,
      }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // 2. Classificar via Gemini
    const classificadas = await classificarComGemini(noticias, municipio, uf);
    console.log(`[VARREDURA] ${classificadas.length} notícias classificadas`);

    // 3. Salvar no Supabase
    let inseridas = 0;
    let erros = 0;

    for (const item of classificadas) {
      const sourceNoticia = noticias.find((n) =>
        n.titulo.includes(item.titulo.substring(0, 30)) ||
        item.titulo.includes(n.titulo.substring(0, 30))
      );

      const registro = {
        campanha_id,
        titulo: item.titulo,
        resumo: item.resumo,
        fonte: sourceNoticia?.fonte ?? (() => {
          try { return new URL(sourceNoticia?.url ?? item.url ?? "https://unknown").hostname; }
          catch { return "desconhecido"; }
        })(),
        url_fonte: sourceNoticia?.url ?? item.url,
        tema: item.tema,
        sentimento: item.sentimento,
        urgencia: item.urgencia,
        bairro: item.bairro,
        municipio,
        sg_uf: uf,
        latitude: item.latitude,
        longitude: item.longitude,
        palavras_chave: item.palavras_chave,
        confianca: item.confianca,
        processado_por: lastGeminiModelUsed,
        ativo: true,
      };

      // upsert em vez de insert: unique index (campanha_id, url_fonte) WHERE
      // ativo (migration 060) — antes duplicava a cada execução repetida.
      const { error } = await adminClient
        .from("inteligencia_territorial")
        .upsert(registro, { onConflict: "campanha_id,url_fonte", ignoreDuplicates: true });

      if (!error) {
        inseridas++;
      } else {
        erros++;
        console.error(`[UPSERT] ${item.titulo.substring(0, 40)}: ${error.message}`);
      }
    }

    console.log(`[VARREDURA] ${inseridas} salvos, ${erros} erros`);

    return new Response(JSON.stringify({
      status: "ok",
      municipio,
      uf,
      noticias_encontradas: noticias.length,
      classificadas: classificadas.length,
      salvas: inseridas,
      erros,
      temas: classificadas.reduce((acc: Record<string, number>, c) => {
        acc[c.tema] = (acc[c.tema] ?? 0) + 1;
        return acc;
      }, {}),
      fontes_prioritarias: fontesPrioritarias.map((fonte) => fonte.nome),
    }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e: any) {
    console.error("[VARREDURA] Erro:", e);
    return new Response(
      JSON.stringify({ error: e.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
