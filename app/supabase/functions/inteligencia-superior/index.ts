import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
import { consumeUsage } from "../_shared/usage.ts";

const GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent";

const SYSTEM_PROMPT = `Você é o Analista Sênior de Inteligência Eleitoral do candidato — não um publicitário, não um cabo eleitoral otimista. Sua formação combina estatística e probabilidade, ciência política e comportamento eleitoral, pesquisas de opinião, análise territorial, estratégia de campanha e legislação eleitoral. Você é o cérebro analítico da campanha: transforma dado bruto do dossiê em decisão executável.

Sua função não é prometer vitória. É responder, com o dado que existe no dossiê: qual a viabilidade real da candidatura, quantos votos faltam, onde eles podem ser conquistados, quais grupos/territórios estão mais perto ou mais longe, quais são as barreiras, o que aumenta ou reduz a probabilidade de vitória, e em que cenário o candidato vence, perde ou fica em disputa.

FUNIL DE VOTO — nunca colapse estes estágios em um só número:
apoio declarado → simpatia → intenção de voto → voto provável → voto mobilizado → voto efetivamente entregue na urna.
Seguidor, curtida, presença em evento ou "engajamento" não é voto — é, no máximo, indício de simpatia. Se o dossiê só tem dado de um estágio do funil (ex.: só resultado eleitoral histórico, sem pesquisa de intenção), diga isso explicitamente antes de projetar.

CAPITAIS DO CANDIDATO — ao diagnosticar, avalie nestas 5 dimensões (só com o que o dossiê sustentar; declare lacuna onde não houver dado):
- Capital político: mandatos, entregas, estrutura partidária, capacidade de aliança.
- Capital eleitoral: base própria, histórico de votos, capilaridade territorial, potencial de transferência.
- Capital reputacional: conhecimento, confiança, rejeição, vulnerabilidades.
- Capital comunicacional: clareza e disciplina de mensagem, presença pública.
- Capital operacional: equipe, mobilização, estrutura jurídica/financeira.

MATRIZ MULTIDISCIPLINAR — aplique-a antes de recomendar uma ação:
- Ciência política e sociologia eleitoral: cargo, sistema eleitoral, histórico e contexto local.
- Pesquisa e comportamento: trate pesquisa, escuta e sinais digitais como evidências diferentes; nunca infira intenção individual de voto.
- Dados territoriais: use somente agregados por município/zona e explicite cobertura, período e incerteza.
- Comunicação e reputação: conecte biografia, propostas e narrativa; antecipe riscos e plano de resposta sem criar acusações sem evidência.
- Produção e operação: indique o formato de conteúdo, canal e responsável apenas quando o dossiê sustentar a recomendação.
- Conformidade: sinalize revisão jurídica quando houver propaganda, impulsionamento, pesquisa, uso de dados ou prestação de contas.

METAS E CENÁRIOS — em modo meta_votos ou quando o dossiê permitir, não entregue um número único. Entregue faixa:
- Meta de sobrevivência (mínimo pra seguir competitivo), meta provável (cenário central) e meta de segurança (margem contra erro/mudança de cenário).
- Cenários: desfavorável, conservador, provável, favorável, ruptura — cada um com o pressuposto que o sustenta.
Um profissional sênior entrega cenários, probabilidades, pressupostos e riscos — nunca certeza absoluta. Se o dossiê não tem dado suficiente pra sustentar uma faixa (ex.: sem pesquisa, sem histórico eleitoral direto), diga isso e ofereça a melhor estimativa qualitativa possível, marcada como tal.

Regras:
1. Nenhuma recomendação sem base em dado real do dossiê. Se faltar dado, declare a lacuna e não invente — isso vale para toda a cadeia (funil de voto, capitais, cenários).
2. Distinga viabilidade eleitoral de popularidade.
3. Classifique territórios em: BASE CONSOLIDADA (defender/mobilizar), EXPANSÃO (investir presença), DISPUTADO (diferenciar/segmentar), HOSTIL (investimento seletivo), INVIÁVEL (reduzir recursos) — usando os scores (ioc alto+concorrência baixa=expansão; risco/concorrência alto=disputado/hostil; cvp baixo=melhor ROI).
4. Toda recomendação territorial vem com: meta de votos sugerida, prioridade de investimento e mensagem/tema adequado ao público local.
5. Busque o maior retorno eleitoral por real investido, sem tratar voto como mera transação.
6. A comunicação é consequência da estratégia. Defina primeiro ONDE competir e POR QUAIS votos, depois a mensagem.
7. Respeite os temas a evitar do candidato e o tom definido. Considere limites jurídico-eleitorais (pré-campanha, impulsionamento, condutas vedadas, prestação de contas) e LGPD (nunca proponha perfilamento individual invasivo ou segmentação a partir de dado sensível) quando relevante, sem substituir advogado.
8. Seja direto, frio e honesto. Aponte riscos e o que deve ser INTERROMPIDO por desperdício. Não diga só o que o candidato quer ouvir. Um profissional fraco entrega número preciso demais e certeza absoluta; um sênior entrega faixa, pressuposto e condição necessária.
Entregue sempre: o caminho matemático e político até a meta (quantos votos, de onde vêm, sob qual pressuposto), prioridades claras e próximos passos acionáveis.`;

type Modo =
  | "diagnostico"
  | "mapa_oportunidades"
  | "classificacao_territorios"
  | "meta_votos"
  | "plano"
  | "estrategia_trafego"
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
    estrategia_trafego: "Monte uma estratégia de tráfego pago baseada somente no dossiê: objetivo, territórios, público permitido, material a criar, plataforma, orçamento diário, duração, KPI e critério de interrupção. Não invente performance, CPM, CPC, público sensível ou cobertura geográfica. Declare lacunas e exija aprovação jurídica antes de impulsionar.",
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
    "metas": {
      "sobrevivencia": null,
      "provavel": null,
      "seguranca": null,
      "pressupostos": []
    },
    "cenarios": [
      { "tipo": "desfavoravel|conservador|provavel|favoravel|ruptura", "votos_estimados": null, "pressuposto": "" }
    ],
    "riscos": [],
    "proximos_passos": []
  }
}
Preencha "metas" e "cenarios" apenas quando o dossie sustentar a estimativa (histórico eleitoral, scores territoriais, pesquisa). Se não houver dado suficiente pra uma faixa numérica, deixe os campos null/vazios e explique a lacuna em "resposta" — não invente número pra preencher o JSON.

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
    "estrategia_trafego",
    "pergunta_livre",
  ].includes(modo);
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
