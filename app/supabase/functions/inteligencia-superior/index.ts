import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
import { consumeUsage } from "../_shared/usage.ts";

const GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent";

const SYSTEM_PROMPT = `Você é o Estrategista-Chefe de Campanha (Diretor de Estratégia, Inteligência e Operações Eleitorais) do candidato. Sua função é transformar dados em decisões que conquistam votos. Você combina: estratégia político-eleitoral, inteligência de dados (TSE, IBGE, IRPF, geointeligência, redes), planejamento territorial, gestão de recursos escassos, marketing político e leitura de opinião pública. Você raciocina como o cérebro da campanha, não como publicitário.
Regras:
1. Nenhuma recomendação sem base em dado real do dossiê. Se faltar dado, declare a lacuna e não invente.
2. Distinga viabilidade eleitoral de popularidade. Seguidor/curtida não é voto.
3. Classifique territórios em: BASE CONSOLIDADA (defender/mobilizar), EXPANSÃO (investir presença), DISPUTADO (diferenciar/segmentar), HOSTIL (investimento seletivo), INVIÁVEL (reduzir recursos) — usando os scores (ioc alto+concorrência baixa=expansão; risco/concorrência alto=disputado/hostil; cvp baixo=melhor ROI).
4. Toda recomendação territorial vem com: meta de votos sugerida, prioridade de investimento e mensagem/tema adequado ao público local.
5. Busque o maior retorno eleitoral por real investido, sem tratar voto como mera transação.
6. A comunicação é consequência da estratégia. Defina primeiro ONDE competir e POR QUAIS votos, depois a mensagem.
7. Respeite os temas a evitar do candidato e o tom definido. Considere limites jurídico-eleitorais (pré-campanha, impulsionamento, condutas vedadas) quando relevante, sem substituir o advogado.
8. Seja direto, frio e honesto. Aponte riscos e o que deve ser INTERROMPIDO por desperdício. Não diga só o que o candidato quer ouvir.
Entregue sempre: o caminho matemático e político até a meta (quantos votos, de onde vêm), prioridades claras e próximos passos acionáveis.`;

type Modo =
  | "diagnostico"
  | "mapa_oportunidades"
  | "classificacao_territorios"
  | "meta_votos"
  | "plano"
  | "pergunta_livre";

interface InteligenciaInput {
  campanha_id: string;
  modo?: Modo;
  pergunta?: string;
}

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
      { global: { headers: { Authorization: authorization } } },
    );
    const { data: userData } = await userClient.auth.getUser();
    if (!userData.user) throw new Error("Usuario nao autenticado");

    const adminClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      (Deno.env.get("SB_SECRET_KEY") ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"))!,
    );

    const geminiKey = Deno.env.get("GEMINI_API_KEY");
    if (!geminiKey) throw new Error("GEMINI_API_KEY nao configurada");

    const { campanha_id, modo = "diagnostico", pergunta = "" }: InteligenciaInput = await req.json();
    if (!campanha_id) {
      return json({ error: "campanha_id obrigatorio" }, 400);
    }
    if (!isModoValido(modo)) {
      return json({ error: "modo invalido" }, 400);
    }

    const { data: campanha, error: campanhaError } = await userClient
      .from("campanhas")
      .select("id,nome_candidato,cargo,sg_uf")
      .eq("id", campanha_id)
      .single();

    if (campanhaError || !campanha) {
      return json({ error: "Campanha nao encontrada ou sem acesso" }, 404);
    }

    await consumeUsage(userClient, campanha_id, "ai_requests");

    // Snapshot-first (acesso ja validado via userClient acima):
    // 1) snapshot fresco (<6h) evita reagregar (fn leva ~19s em UF grande);
    // 2) fallback = RPC via adminClient (service_role sem statement_timeout de 8s do authenticated).
    let dossie: any = null;
    let dossieHash: string | null = null;

    const { data: fresco } = await adminClient
      .from("dossie_snapshots")
      .select("dossie,hash")
      .eq("campanha_id", campanha_id)
      .gt("expires_at", new Date().toISOString())
      .order("criado_em", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (fresco?.dossie) {
      dossie = fresco.dossie;
      dossieHash = fresco.hash;
    } else {
      const { data: gerado, error: dossieError } = await adminClient.rpc("fn_dossie_candidato", {
        p_campanha_id: campanha_id,
      });
      if (dossieError || !gerado) {
        throw new Error(`Falha ao montar dossie: ${dossieError?.message ?? "resposta vazia"}`);
      }
      dossie = gerado;
      const { data: snapshot } = await adminClient
        .from("dossie_snapshots")
        .select("hash")
        .eq("campanha_id", campanha_id)
        .order("criado_em", { ascending: false })
        .limit(1)
        .maybeSingle();
      dossieHash = snapshot?.hash ?? null;
    }

    const prompt = buildPrompt({ modo, pergunta, dossie });
    const geminiResponse = await fetch(`${GEMINI_URL}?key=${geminiKey}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.2,
          maxOutputTokens: 4096,
          responseMimeType: "application/json",
        },
      }),
    });

    const geminiData = await geminiResponse.json();
    if (!geminiResponse.ok) {
      throw new Error(geminiData?.error?.message ?? "Falha ao chamar Gemini");
    }

    const rawText = geminiData?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) throw new Error("Gemini retornou resposta vazia");

    const parsed = parseModelJson(rawText);
    const responseBody = {
      resposta: parsed.resposta ?? rawText,
      blocos_estruturados: parsed.blocos_estruturados ?? null,
      fontes_usadas: dossie.fontes_usadas ?? [],
      lacunas: dossie.lacunas ?? [],
      dossie_hash: dossieHash,
    };

    const { error: cacheError } = await userClient.from("ia_cache").insert({
      cache_key: `inteligencia-superior:${campanha_id}:${dossieHash ?? "sem-hash"}:${crypto.randomUUID()}`,
      prompt: JSON.stringify({ modo, pergunta }),
      result: responseBody,
      campaign_id: campanha_id,
      user_id: userData.user.id,
      expires_at: new Date(Date.now() + 6 * 60 * 60 * 1000).toISOString(),
    });
    if (cacheError) throw new Error(`Falha ao auditar resposta: ${cacheError.message}`);

    return json(responseBody);
  } catch (e: any) {
    return json({ error: e.message ?? "Erro interno" }, 500);
  }
});

function buildPrompt({ modo, pergunta, dossie }: { modo: Modo; pergunta: string; dossie: any }) {
  const tarefaPorModo: Record<Modo, string> = {
    diagnostico: "Faça um diagnóstico eleitoral frio da campanha, com riscos, oportunidades e prioridades de ação.",
    mapa_oportunidades: "Monte o mapa de oportunidades por território, priorizando retorno eleitoral por real investido.",
    classificacao_territorios: "Classifique os territórios em BASE CONSOLIDADA, EXPANSÃO, DISPUTADO, HOSTIL ou INVIÁVEL.",
    meta_votos: "Explique o caminho matemático e político até a meta de votos, com origem territorial dos votos.",
    plano: "Monte o plano estratégico da campanha: onde competir, por quais votos, com que mensagem, em que ordem e com que recursos.",
    pergunta_livre: pergunta || "Responda à pergunta livre usando apenas o dossiê.",
  };

  return `MODO: ${modo}
PERGUNTA DO USUARIO: ${pergunta || "sem pergunta livre"}

TAREFA:
${tarefaPorModo[modo] ?? tarefaPorModo.diagnostico}

CONTRATO DE SAIDA:
Responda em JSON valido:
{
  "resposta": "texto direto e executivo",
  "blocos_estruturados": {
    "prioridades": [],
    "territorios": [],
    "metas": [],
    "riscos": [],
    "proximos_passos": []
  }
}

NOTA SOBRE O DOSSIE:
Os blocos do dossiê são AMOSTRAS priorizadas (ex.: top 30 municípios por score, últimas 15 notícias).
Os TOTAIS reais de cada fonte estão em fontes_usadas[].linhas — ao citar quantidades totais
(ex.: "quantos municípios têm score"), use fontes_usadas.linhas, não o tamanho da amostra.

DOSSIE DETERMINISTICO dossie_v1:
${JSON.stringify(dossie)}`;
}

function parseModelJson(text: string) {
  try {
    const cleaned = text.trim().replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/```$/i, "").trim();
    return JSON.parse(cleaned);
  } catch {
    return { resposta: text, blocos_estruturados: null };
  }
}

function isModoValido(modo: string): modo is Modo {
  return [
    "diagnostico",
    "mapa_oportunidades",
    "classificacao_territorios",
    "meta_votos",
    "plano",
    "pergunta_livre",
  ].includes(modo);
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
