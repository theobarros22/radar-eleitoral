#!/usr/bin/env node
// ============================================================
// TESTE COMPLETO DO PIPELINE: Google Search → Gemini → Supabase
// PRÉ-REQUISITO: Rodar seed-campanha-teste.sql no SQL Editor do Supabase
// Rodar: node scripts/teste-pipeline.mjs
// ============================================================

import { createClient } from "@supabase/supabase-js";

// ── Config (usar variáveis de ambiente — NUNCA hardcode) ────
const SUPABASE_URL = process.env.SUPABASE_URL || "https://oshiovjmopuyrxzborli.supabase.co";
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const GEMINI_KEY = process.env.GEMINI_API_KEY;
const GOOGLE_SEARCH_KEY = process.env.GOOGLE_SEARCH_API_KEY;
const GOOGLE_CX = process.env.GOOGLE_SEARCH_CX || "65075c5ee47f74cea";

if (!SUPABASE_KEY || !GEMINI_KEY || !GOOGLE_SEARCH_KEY) {
  console.error("❌ Configure as variáveis de ambiente:");
  console.error("   SUPABASE_SERVICE_ROLE_KEY, GEMINI_API_KEY, GOOGLE_SEARCH_API_KEY");
  process.exit(1);
}

// Campanha de teste (criada via seed-campanha-teste.sql)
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
    console.error("   ❌ Campanha não encontrada. Execute primeiro o seed-campanha-teste.sql no SQL Editor do Supabase.");
    console.error("   Arquivo: app/scripts/seed-campanha-teste.sql");
    return false;
  }

  console.log(`   ✅ ${data.nome_candidato} | ${data.cargo} | ${data.sg_uf}`);
  return true;
}

// ── ETAPA 1: Testar Google Custom Search ────────────────────
async function testarGoogleSearch() {
  console.log("\n🔵 ETAPA 1 — Testando Google Custom Search API...");

  const query = `"${MUNICIPIO}" "${UF}" saúde reclamação`;
  const url = `https://www.googleapis.com/customsearch/v1?key=${GOOGLE_SEARCH_KEY}&cx=${GOOGLE_CX}&q=${encodeURIComponent(query)}&num=5&lr=lang_pt`;

  try {
    const res = await fetch(url);
    const data = await res.json();

    if (data.error) {
      console.error(`   ❌ Erro API: ${data.error.message}`);
      console.log("   💡 POSSÍVEIS CAUSAS:");
      console.log("      1. A Custom Search API não está habilitada no mesmo projeto da chave");
      console.log("      2. Vá em: https://console.cloud.google.com/apis/library");
      console.log("      3. Verifique se está no projeto correto (dropdown no topo)");
      console.log("      4. Busque 'Custom Search API' e ative");
      console.log("\n   ⚡ Continuando com dados mock para testar o resto do pipeline...");
      return [];
    }

    const items = data.items ?? [];
    console.log(`   ✅ ${items.length} resultados encontrados`);

    items.forEach((item, i) => {
      console.log(`   [${i + 1}] ${item.title}`);
      console.log(`       ${item.link}`);
    });

    return items.map((item) => ({
      titulo: item.title,
      snippet: item.snippet,
      url: item.link,
    }));
  } catch (e) {
    console.error("   ❌ Erro:", e.message);
    return [];
  }
}

// ── ETAPA 2: Classificar via Gemini ─────────────────────────
async function testarGemini(noticias) {
  console.log("\n🔵 ETAPA 2 — Testando classificação Gemini...");

  if (!noticias.length) {
    console.log("   ⚠️  Sem notícias reais. Usando dados mock...");
    noticias = [
      {
        titulo: "Moradores reclamam de esgoto a céu aberto no Centro de Maricá",
        snippet: "Habitantes do bairro Centro em Maricá relatam problemas com saneamento básico há mais de 6 meses sem solução da prefeitura",
        url: "https://exemplo.com/noticia-esgoto-marica",
      },
      {
        titulo: "UPA de Maricá tem fila de 4 horas para atendimento",
        snippet: "Pacientes relatam espera de até 4 horas na UPA do Flamengo em Maricá. Secretaria de Saúde diz que está contratando mais médicos",
        url: "https://exemplo.com/noticia-upa-marica",
      },
      {
        titulo: "Assaltos aumentam 30% no bairro Itaipuaçu em Maricá",
        snippet: "Dados da PM mostram aumento de 30% nos assaltos em Itaipuaçu nos últimos 3 meses. Moradores pedem mais policiamento",
        url: "https://exemplo.com/noticia-seguranca-marica",
      },
      {
        titulo: "Obra do BRT de Maricá atrasada preocupa comerciantes",
        snippet: "A obra do corredor BRT que liga Maricá a Niterói está 8 meses atrasada. Comerciantes da região sofrem com queda de vendas",
        url: "https://exemplo.com/noticia-brt-marica",
      },
      {
        titulo: "Escola municipal em São José do Imbassaí funciona sem ventiladores",
        snippet: "Pais de alunos da Escola Municipal José de Alencar reclamam que salas não têm ventiladores nem ar condicionado",
        url: "https://exemplo.com/noticia-escola-marica",
      },
    ];
  }

  const batch = noticias.slice(0, 10);

  const prompt = `Você é um analista de inteligência territorial eleitoral.

Classifique cada notícia abaixo sobre o município de ${MUNICIPIO}.

Para CADA notícia, retorne um JSON com:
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

Retorne APENAS um array JSON válido, sem markdown.

NOTÍCIAS:
${batch.map((n, i) => `[${i + 1}] ${n.titulo}\n${n.snippet}\nURL: ${n.url}`).join("\n\n")}`;

  // Tentar modelos do mais novo ao mais antigo
  const models = ["gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-3-flash"];

  for (const model of models) {
    console.log(`   Tentando modelo: ${model}...`);
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${GEMINI_KEY}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.2,
              maxOutputTokens: 4096,
              responseMimeType: "application/json",
            },
          }),
        }
      );

      const data = await res.json();

      if (data.error) {
        console.log(`   ⚠️  ${model}: ${data.error.message}`);
        continue; // tentar próximo modelo
      }

      const text = data.candidates?.[0]?.content?.parts?.[0]?.text ?? "[]";
      const cleaned = text.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
      const parsed = JSON.parse(cleaned);

      const validadas = parsed.map((item) => ({
        ...item,
        tema: TEMAS_VALIDOS.includes(item.tema) ? item.tema : "politica",
        sentimento: ["positivo", "negativo", "neutro"].includes(item.sentimento) ? item.sentimento : "neutro",
        urgencia: Math.min(10, Math.max(1, Number(item.urgencia) || 5)),
        confianca: Math.min(1, Math.max(0, Number(item.confianca) || 0.5)),
      }));

      console.log(`   ✅ Modelo ${model} — ${validadas.length} notícias classificadas\n`);
      validadas.forEach((item, i) => {
        const emoji = item.sentimento === "negativo" ? "🔴" : item.sentimento === "positivo" ? "🟢" : "⚪";
        console.log(`   ${emoji} [${item.tema.toUpperCase()}] urgência ${item.urgencia}/10`);
        console.log(`      ${item.titulo}`);
        console.log(`      Bairro: ${item.bairro ?? "N/A"} | Confiança: ${(item.confianca * 100).toFixed(0)}%`);
      });

      // Salvar qual modelo funcionou
      console.log(`\n   📌 MODELO FUNCIONAL: ${model} — usar este na Edge Function`);
      return { classificadas: validadas, modelo: model };
    } catch (e) {
      console.log(`   ⚠️  ${model} erro: ${e.message}`);
      continue;
    }
  }

  console.error("   ❌ Nenhum modelo Gemini funcionou. Verifique a API key.");
  return { classificadas: [], modelo: null };
}

// ── ETAPA 3: Inserir no Supabase ────────────────────────────
async function inserirNoSupabase(classificadas, noticiasOriginais) {
  console.log("\n🔵 ETAPA 3 — Inserindo no Supabase...");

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
      fonte: (() => {
        try { return new URL(sourceNoticia?.url ?? item.url ?? "https://unknown").hostname; } catch { return "desconhecido"; }
      })(),
      url_fonte: sourceNoticia?.url ?? item.url,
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
      processado_por: item.modelo ?? "gemini-2.5-flash",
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
    .select("id, titulo, tema, sentimento, urgencia, bairro, municipio")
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
      const bar = "█".repeat(count * 3);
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

  // Top 3 mais urgentes
  console.log("\n   🚨 TOP 3 MAIS URGENTES:");
  data.slice(0, 3).forEach((n, i) => {
    console.log(`      ${i + 1}. [${n.urgencia}/10] ${n.titulo}`);
  });
}

// ── MAIN ────────────────────────────────────────────────────
async function main() {
  console.log("╔══════════════════════════════════════════════════════╗");
  console.log("║    RADAR ELEITORAL — TESTE DO PIPELINE COMPLETO     ║");
  console.log("║    Município: " + MUNICIPIO + "/" + UF + "                             ║");
  console.log("╚══════════════════════════════════════════════════════╝");

  // Etapa 0: Verificar campanha
  const campanhaOk = await verificarCampanha();
  if (!campanhaOk) {
    console.log("\n⛔ Execute primeiro: seed-campanha-teste.sql no SQL Editor do Supabase");
    return;
  }

  // Etapa 1: Google Search
  const noticias = await testarGoogleSearch();

  // Etapa 2: Gemini
  const { classificadas, modelo } = await testarGemini(noticias);

  // Etapa 3: Inserir no Supabase
  if (classificadas.length > 0) {
    await inserirNoSupabase(
      classificadas.map((c) => ({ ...c, modelo })),
      noticias
    );
  }

  // Etapa 4: Verificar
  await verificarDados();

  console.log("\n╔══════════════════════════════════════════════════════╗");
  console.log("║                 TESTE CONCLUÍDO                      ║");
  console.log("╚══════════════════════════════════════════════════════╝");
}

main().catch(console.error);
