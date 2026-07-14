#!/usr/bin/env node
// ============================================================
// TESTE PIPELINE V2: Google News RSS → Gemini → Supabase
// Sem necessidade de API key do Google Search!
// Rodar: node scripts/teste-pipeline-v2.mjs
// ============================================================

import { createClient } from "@supabase/supabase-js";

// ── Config (usar variáveis de ambiente — NUNCA hardcode) ────
const SUPABASE_URL = process.env.SUPABASE_URL || "https://oshiovjmopuyrxzborli.supabase.co";
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const GEMINI_KEY = process.env.GEMINI_API_KEY;

if (!SUPABASE_KEY || !GEMINI_KEY) {
  console.error("❌ Configure: SUPABASE_SERVICE_ROLE_KEY e GEMINI_API_KEY");
  process.exit(1);
}

const CAMPANHA_ID = "c0000000-0000-0000-0000-000000000001";
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

// ── Cidade de teste ─────────────────────────────────────────
const MUNICIPIO = "Maricá";
const UF = "RJ";

const TEMAS_VALIDOS = [
  "educacao", "saude", "seguranca", "saneamento", "transporte",
  "economia", "meio_ambiente", "habitacao", "cultura_lazer", "politica",
];

// ── ETAPA 0: Verificar campanha ─────────────────────────────
async function verificarCampanha() {
  console.log("\n🔵 ETAPA 0 — Verificando campanha de teste...");
  const { data, error } = await supabase
    .from("campanhas")
    .select("id, nome_candidato, cargo, sg_uf")
    .eq("id", CAMPANHA_ID)
    .single();

  if (error || !data) {
    console.error("   ❌ Campanha não encontrada. Execute seed-campanha-teste.sql primeiro.");
    return false;
  }
  console.log(`   ✅ ${data.nome_candidato} | ${data.cargo} | ${data.sg_uf}`);
  return true;
}

// ── ETAPA 1: Buscar notícias via Google News RSS ────────────
async function buscarNoticias() {
  console.log("\n🔵 ETAPA 1 — Buscando notícias via Google News RSS...");

  const queries = [
    `${MUNICIPIO} ${UF} saúde`,
    `${MUNICIPIO} ${UF} segurança`,
    `${MUNICIPIO} ${UF} educação`,
    `${MUNICIPIO} ${UF} saneamento`,
    `${MUNICIPIO} ${UF} transporte`,
    `${MUNICIPIO} ${UF} problemas moradores`,
  ];

  const resultados = [];

  for (const q of queries) {
    try {
      const url = `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=pt-BR&gl=BR&ceid=BR:pt-419`;
      const res = await fetch(url);
      const xml = await res.text();

      // Parse XML simples (sem dependência)
      const items = xml.match(/<item>([\s\S]*?)<\/item>/g) ?? [];

      for (const item of items.slice(0, 3)) {
        const titulo = item.match(/<title>(.*?)<\/title>/)?.[1]?.replace(/<!\[CDATA\[(.*?)\]\]>/g, "$1") ?? "";
        const link = item.match(/<link>(.*?)<\/link>/)?.[1] ?? item.match(/<link\/>(.*?)(?=<)/)?.[1] ?? "";
        const fonte = item.match(/<source.*?>(.*?)<\/source>/)?.[1] ?? "";
        const pubDate = item.match(/<pubDate>(.*?)<\/pubDate>/)?.[1] ?? "";

        if (titulo && !resultados.find(r => r.titulo === titulo)) {
          resultados.push({ titulo, snippet: titulo, url: link, fonte, data: pubDate });
        }
      }
    } catch (e) {
      console.log(`   ⚠️  Erro buscando "${q}": ${e.message}`);
    }

    // Rate limit
    await new Promise(r => setTimeout(r, 300));
  }

  console.log(`   ✅ ${resultados.length} notícias encontradas\n`);
  resultados.slice(0, 10).forEach((r, i) => {
    console.log(`   [${i + 1}] ${r.titulo}`);
    console.log(`       Fonte: ${r.fonte}`);
  });

  return resultados;
}

// ── ETAPA 2: Classificar via Gemini ─────────────────────────
async function classificarGemini(noticias) {
  console.log("\n🔵 ETAPA 2 — Classificando via Gemini 2.5 Flash...");

  if (!noticias.length) {
    console.log("   ❌ Sem notícias para classificar.");
    return [];
  }

  const batch = noticias.slice(0, 10); // max 10 para evitar truncamento

  const prompt = `Você é um analista de inteligência territorial eleitoral.

Classifique cada notícia abaixo sobre o município de ${MUNICIPIO}/${UF}.

REGRAS:
- Ignore notícias que NÃO sejam sobre ${MUNICIPIO} ou região
- Para cada notícia RELEVANTE, retorne um objeto JSON

Para CADA notícia relevante, retorne:
- titulo: título limpo (max 120 chars)
- resumo: resumo em 1 frase da dor/problema/fato (max 200 chars)
- tema: EXATAMENTE um de [educacao, saude, seguranca, saneamento, transporte, economia, meio_ambiente, habitacao, cultura_lazer, politica]
- sentimento: "positivo", "negativo" ou "neutro"
- urgencia: 1 a 10 (10 = muito urgente para campanha)
- bairro: nome do bairro mencionado ou null
- palavras_chave: array de 3-5 palavras-chave
- latitude: coordenada se conseguir inferir do bairro em ${MUNICIPIO}, ou null
- longitude: coordenada se conseguir inferir do bairro em ${MUNICIPIO}, ou null
- confianca: 0.0 a 1.0 da sua confiança na classificação

Retorne APENAS um array JSON válido, sem markdown. Se nenhuma notícia for relevante, retorne [].

NOTÍCIAS:
${batch.map((n, i) => `[${i + 1}] ${n.titulo}\nFonte: ${n.fonte}\nURL: ${n.url}`).join("\n\n")}`;

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent?key=${GEMINI_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.2,
            maxOutputTokens: 8192,
            responseMimeType: "application/json",
          },
        }),
      }
    );

    const data = await res.json();

    if (data.error) {
      console.error(`   ❌ Gemini erro: ${data.error.message}`);
      return [];
    }

    const text = data.candidates?.[0]?.content?.parts?.[0]?.text ?? "[]";
    const cleaned = text.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();

    let parsed;
    try {
      parsed = JSON.parse(cleaned);
    } catch (parseErr) {
      // Tentar recuperar JSON truncado - encontrar último objeto completo
      console.log(`   ⚠️  JSON truncado, tentando recuperar...`);
      const lastBracket = cleaned.lastIndexOf("}");
      if (lastBracket > 0) {
        const truncated = cleaned.substring(0, lastBracket + 1) + "]";
        try {
          parsed = JSON.parse(truncated);
          console.log(`   ✅ Recuperados ${parsed.length} itens do JSON truncado`);
        } catch {
          console.error("   ❌ Não foi possível recuperar o JSON");
          return [];
        }
      } else {
        return [];
      }
    }

    const validadas = parsed.map((item) => ({
      ...item,
      tema: TEMAS_VALIDOS.includes(item.tema) ? item.tema : "politica",
      sentimento: ["positivo", "negativo", "neutro"].includes(item.sentimento) ? item.sentimento : "neutro",
      urgencia: Math.min(10, Math.max(1, Number(item.urgencia) || 5)),
      confianca: Math.min(1, Math.max(0, Number(item.confianca) || 0.5)),
    }));

    console.log(`   ✅ ${validadas.length} notícias classificadas\n`);
    validadas.forEach((item, i) => {
      const emoji = item.sentimento === "negativo" ? "🔴" : item.sentimento === "positivo" ? "🟢" : "⚪";
      console.log(`   ${emoji} [${item.tema.toUpperCase()}] urgência ${item.urgencia}/10`);
      console.log(`      ${item.titulo}`);
      console.log(`      Bairro: ${item.bairro ?? "N/A"} | Confiança: ${(item.confianca * 100).toFixed(0)}%`);
    });

    return validadas;
  } catch (e) {
    console.error("   ❌ Erro:", e.message);
    return [];
  }
}

// ── ETAPA 3: Inserir no Supabase ────────────────────────────
async function inserirNoSupabase(classificadas, noticiasOriginais) {
  console.log("\n🔵 ETAPA 3 — Inserindo no Supabase...");

  // Limpar registros anteriores de mock para não poluir
  const { error: delErr } = await supabase
    .from("inteligencia_territorial")
    .delete()
    .eq("campanha_id", CAMPANHA_ID)
    .like("url_fonte", "%exemplo.com%");

  if (!delErr) console.log("   🧹 Registros mock anteriores removidos");

  let inseridas = 0;
  let erros = 0;

  for (const item of classificadas) {
    const sourceNoticia = noticiasOriginais.find((n) =>
      n.titulo.includes(item.titulo.substring(0, 30)) || item.titulo.includes(n.titulo?.substring(0, 30) ?? "")
    );

    const registro = {
      campanha_id: CAMPANHA_ID,
      titulo: item.titulo,
      resumo: item.resumo,
      fonte: sourceNoticia?.fonte ?? (() => {
        try { return new URL(sourceNoticia?.url ?? "https://unknown").hostname; } catch { return "desconhecido"; }
      })(),
      url_fonte: sourceNoticia?.url ?? `https://news.google.com/${Date.now()}-${Math.random()}`,
      tema: item.tema,
      sentimento: item.sentimento,
      urgencia: item.urgencia,
      bairro: item.bairro,
      municipio: MUNICIPIO,
      sg_uf: UF,
      latitude: item.latitude,
      longitude: item.longitude,
      palavras_chave: item.palavras_chave,
      confianca: item.confianca,
      processado_por: "gemini-3.5-flash",
      ativo: true,
    };

    const { error } = await supabase.from("inteligencia_territorial").insert(registro);

    if (error) {
      console.error(`   ❌ "${item.titulo.substring(0, 50)}...": ${error.message}`);
      erros++;
    } else {
      inseridas++;
    }
  }

  console.log(`   ✅ ${inseridas} salvos | ${erros} erros`);
}

// ── ETAPA 4: Verificar dados no banco ───────────────────────
async function verificarDados() {
  console.log("\n🔵 ETAPA 4 — Verificando dados no banco...");

  const { data, error } = await supabase
    .from("inteligencia_territorial")
    .select("id, titulo, tema, sentimento, urgencia, bairro, municipio, fonte")
    .eq("campanha_id", CAMPANHA_ID)
    .order("urgencia", { ascending: false });

  if (error) {
    console.error("   ❌ Erro:", error.message);
    return;
  }

  console.log(`   ✅ ${data.length} registros no banco\n`);

  // Por tema
  const porTema = {};
  data.forEach((n) => { porTema[n.tema] = (porTema[n.tema] ?? 0) + 1; });

  console.log("   📊 POR TEMA:");
  Object.entries(porTema)
    .sort((a, b) => b[1] - a[1])
    .forEach(([tema, count]) => {
      const bar = "█".repeat(Math.min(count * 2, 30));
      console.log(`      ${tema.padEnd(16)} ${bar} ${count}`);
    });

  // Por sentimento
  const porSent = {};
  data.forEach((n) => { porSent[n.sentimento] = (porSent[n.sentimento] ?? 0) + 1; });

  console.log("\n   📊 POR SENTIMENTO:");
  Object.entries(porSent).forEach(([sent, count]) => {
    const emoji = sent === "negativo" ? "🔴" : sent === "positivo" ? "🟢" : "⚪";
    console.log(`      ${emoji} ${sent}: ${count}`);
  });

  // Urgência média
  const urgMedia = data.reduce((s, n) => s + n.urgencia, 0) / (data.length || 1);
  console.log(`\n   🔥 Urgência média: ${urgMedia.toFixed(1)}/10`);

  // Por fonte
  const porFonte = {};
  data.forEach((n) => { porFonte[n.fonte] = (porFonte[n.fonte] ?? 0) + 1; });

  console.log("\n   📰 POR FONTE:");
  Object.entries(porFonte)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .forEach(([fonte, count]) => {
      console.log(`      ${fonte}: ${count}`);
    });

  // Top 5 mais urgentes
  console.log("\n   🚨 TOP 5 MAIS URGENTES:");
  data.slice(0, 5).forEach((n, i) => {
    const emoji = n.sentimento === "negativo" ? "🔴" : n.sentimento === "positivo" ? "🟢" : "⚪";
    console.log(`      ${i + 1}. ${emoji} [${n.urgencia}/10] ${n.titulo}`);
    if (n.bairro) console.log(`         📍 ${n.bairro}`);
  });
}

// ── MAIN ────────────────────────────────────────────────────
async function main() {
  console.log("╔══════════════════════════════════════════════════════╗");
  console.log("║   RADAR ELEITORAL — PIPELINE V2 (NOTÍCIAS REAIS)   ║");
  console.log("║   Município: " + MUNICIPIO + "/" + UF + "                             ║");
  console.log("╚══════════════════════════════════════════════════════╝");

  const ok = await verificarCampanha();
  if (!ok) return;

  const noticias = await buscarNoticias();
  const classificadas = await classificarGemini(noticias);

  if (classificadas.length > 0) {
    await inserirNoSupabase(classificadas, noticias);
  }

  await verificarDados();

  console.log("\n╔══════════════════════════════════════════════════════╗");
  console.log("║              PIPELINE V2 CONCLUÍDO                   ║");
  console.log("╚══════════════════════════════════════════════════════╝");
}

main().catch(console.error);
