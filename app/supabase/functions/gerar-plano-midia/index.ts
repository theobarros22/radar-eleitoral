import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "@shared/cors.ts";
import { mustData } from "@shared/db.ts";

const IPM_WEIGHTS = { ioc: 0.35, iat: 0.25, percentile_score_prioridade: 0.20, risco_invertido: 0.10, concorrencia_invertida: 0.10 };
const RESERVA_TESTE = 0.20;
const CONTINGENCIA = 0.10;
const OPERACIONAL = 0.70;
const MINIMO_DIARIO_POR_TERRITORIO = 50;

type Input = {
  campanha_id: string;
  orcamento_total: number;
  data_inicio: string;
  data_fim: string;
  fase: "reconhecimento" | "autoridade" | "mobilizacao" | "reta_final";
  objetivo: string;
  territorios_obrigatorios?: unknown[];
};

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { ...corsHeaders, "Content-Type": "application/json" },
});
const round2 = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;
const clamp = (value: number) => Math.max(0, Math.min(100, value));

function requiredCodes(value: unknown[] = []) {
  return [...new Set(value.map((item) => typeof item === "string" ? item : (item as any)?.cd_municipio).filter(Boolean).map(String))];
}

function classification(ipm: number, affinity: number, opportunity: number, risk: number, competition: number) {
  if (risk >= 70) return "Crise";
  if (ipm < 25) return "Suspender";
  if (affinity >= 60 && risk < 50) return "Defender";
  if (opportunity >= 60 && risk < 50 && competition < 60) return "Expandir";
  if (competition >= 60) return "Disputar";
  if (opportunity >= 45) return "Conquistar";
  if (ipm >= 35) return "Testar";
  return "Observar";
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Metodo nao permitido" }, 405);

  try {
    const authorization = req.headers.get("Authorization");
    if (!authorization) return json({ error: "Usuario nao autenticado" }, 401);
    const userClient = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: authorization } } });
    const { data: auth, error: authError } = await userClient.auth.getUser();
    if (authError || !auth.user) return json({ error: "Usuario nao autenticado" }, 401);

    const input = await req.json() as Input;
    const budget = Number(input.orcamento_total);
    const validPhases = new Set(["reconhecimento", "autoridade", "mobilizacao", "reta_final"]);
    if (!input.campanha_id || !Number.isFinite(budget) || budget <= 0 || !input.objetivo?.trim() || !validPhases.has(input.fase) || !input.data_inicio || !input.data_fim || input.data_fim < input.data_inicio) {
      return json({ error: "campanha_id, orcamento_total, periodo, fase e objetivo validos sao obrigatorios" }, 400);
    }

    const campanha = mustData(await userClient.from("campanhas").select("id").eq("id", input.campanha_id).single(), "campanha");
    const adminClient = createClient(Deno.env.get("SUPABASE_URL")!, (Deno.env.get("SB_SECRET_KEY") ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"))!);
    const dossie = mustData(await adminClient.rpc("fn_dossie_candidato", { p_campanha_id: campanha.id }), "fn_dossie_candidato") as any;
    const snapshot = mustData(await adminClient.from("dossie_snapshots").select("hash").eq("campanha_id", campanha.id).order("criado_em", { ascending: false }).limit(1).single(), "dossie_snapshot") as any;
    const scores = mustData(await adminClient.from("scores_territoriais").select("cd_municipio,nr_zona,ioc,iat,risco,concorrencia,score_prioridade,modelo_versao,calculado_em").eq("campanha_id", campanha.id), "scores_territoriais") as any[];
    if (!scores.length) return json({ error: "Scores territoriais obrigatorios nao encontrados" }, 422);

    const required = requiredCodes(input.territorios_obrigatorios);
    const grouped = new Map<string, any[]>();
    for (const score of scores) grouped.set(String(score.cd_municipio), [...(grouped.get(String(score.cd_municipio)) ?? []), score]);
    const missingRequired = required.filter((code) => !grouped.has(code));
    if (missingRequired.length) return json({ error: "Territorios obrigatorios fora dos scores da campanha", territorios: missingRequired }, 422);

    // processar-social-analytics grava nesta tabela; erro aqui bloqueia o plano, sem fallback silencioso.
    const social = mustData(await adminClient.from("social_analytics").select("id,periodo_inicio,periodo_fim").eq("campanha_id", campanha.id), "social_analytics") as any[];
    const latestScore = Math.max(...scores.map((score) => Date.parse(score.calculado_em ?? 0)));
    const scoreFresh = Number.isFinite(latestScore) && latestScore >= Date.now() - 365 * 24 * 60 * 60 * 1000;
    const oneScoreModel = new Set(scores.map((score) => score.modelo_versao).filter(Boolean)).size === 1;
    const iqmComponents = { cobertura_territorial: 30, plano_completo: 20, fonte_autorizada: 20, consistencia: oneScoreModel ? 15 : 0, atualidade: scoreFresh ? 15 : 0 };
    // N1 nao tem historico pago por territorio; IQM nao pode sinalizar confianca alta.
    const iqm = Math.min(84, Object.values(iqmComponents).reduce((total, value) => total + value, 0));
    const lacunas = [...new Set([...(dossie.lacunas ?? []), "configuracao_geografica_nao_verificada", "historico_pago_por_territorio", ...(social.length ? [] : ["historico_midia_no_periodo"])])];

    const rawAllocations: any[] = [...grouped.entries()].map(([cd_municipio, rows]) => {
      const avg = (key: string) => rows.reduce((sum, row) => sum + Number(row[key] ?? 0), 0) / rows.length;
      const oportunidade = avg("ioc");
      const afinidade = avg("iat");
      const meta_territorial = avg("score_prioridade");
      const risco = avg("risco");
      const concorrencia = avg("concorrencia");
      return { cd_municipio, oportunidade, afinidade, meta_territorial, risco, concorrencia, modelos_score: rowsModel(rows) };
    }).sort((a, b) => b.meta_territorial - a.meta_territorial);
    rawAllocations.forEach((allocation, index) => {
      const percentile = rawAllocations.length === 1 ? 100 : ((rawAllocations.length - 1 - index) / (rawAllocations.length - 1)) * 100;
      allocation.percentile_score_prioridade = percentile;
      allocation.ipm = round2(clamp(
        allocation.oportunidade * 0.35 + allocation.afinidade * 0.25 + percentile * 0.20 + (100 - allocation.risco) * 0.10 + (100 - allocation.concorrencia) * 0.10,
      ));
      allocation.classificacao = classification(allocation.ipm, allocation.afinidade, allocation.oportunidade, allocation.risco, allocation.concorrencia);
      allocation.componentes = { ioc: round2(allocation.oportunidade), iat: round2(allocation.afinidade), percentile_score_prioridade: round2(percentile), risco: round2(allocation.risco), concorrencia: round2(allocation.concorrencia), pesos_aplicados: IPM_WEIGHTS };
    });
    rawAllocations.sort((a, b) => b.ipm - a.ipm);

    const reservaTeste = round2(budget * RESERVA_TESTE);
    const contingencia = round2(budget * CONTINGENCIA);
    const budgetToAllocate = round2(budget * OPERACIONAL);
    const dias = Math.floor((Date.parse(`${input.data_fim}T00:00:00Z`) - Date.parse(`${input.data_inicio}T00:00:00Z`)) / 86_400_000) + 1;
    const elegiveis = rawAllocations.filter((allocation) => allocation.ipm >= 25 || required.includes(allocation.cd_municipio));
    const minimoOperacional = elegiveis.length * dias * MINIMO_DIARIO_POR_TERRITORIO;
    if (!elegiveis.length || budgetToAllocate < minimoOperacional) {
      return json({ error: "Orcamento operacional insuficiente para o minimo de R$50/dia por territorio apto", dias, territorios_aptos: elegiveis.length, minimo_operacional: round2(minimoOperacional), orcamento_operacional: budgetToAllocate }, 422);
    }
    const totalWeight = elegiveis.reduce((sum, allocation) => sum + allocation.ipm, 0);
    const saldoDistribuivel = round2(budgetToAllocate - minimoOperacional);
    let remaining = budgetToAllocate;
    const allocations = rawAllocations.map((allocation, index) => {
      const isEligible = elegiveis.includes(allocation);
      const eligibleIndex = elegiveis.indexOf(allocation);
      const suggested = !isEligible ? 0 : eligibleIndex === elegiveis.length - 1 ? remaining : round2(dias * MINIMO_DIARIO_POR_TERRITORIO + saldoDistribuivel * allocation.ipm / totalWeight);
      remaining = round2(remaining - suggested);
      return { ...allocation, fct: null, orcamento_sugerido: suggested, objetivo: input.objetivo.trim(), justificativa: { metodo: "media_ipm_n1_v1", dados: ["scores_territoriais", "dossie_snapshots"], motivo: isEligible ? "Prioridade territorial deterministica; configuracao geografica da plataforma ainda nao verificada." : "Territorio fora do corte minimo de investimento operacional.", minimo_diario: isEligible ? MINIMO_DIARIO_POR_TERRITORIO : null }, fonte: { modelos_score: allocation.modelos_score } };
    });

    const compliance = { status: "pendente", approval_required: true, checklist_juridico_concluido: false, janela_eleitoral_verificada: false, material_sintetico_registrado: false, bloqueia_aprovacao: true };
    const plan = mustData(await adminClient.from("media_strategy_plans").insert({ campanha_id: campanha.id, fase: input.fase, objetivo: input.objetivo.trim(), data_inicio: input.data_inicio, data_fim: input.data_fim, orcamento_total: budget, territorios_obrigatorios: required, iqm, fontes: dossie.fontes_usadas ?? [], lacunas, compliance, created_by: auth.user.id }).select("id").single(), "insert_plan") as any;
    const output = { iqm, iqm_componentes: iqmComponents, lacunas, allocations, budget: { total: budget, reserva_teste: reservaTeste, contingencia, operacional: budgetToAllocate, alocado_territorios: budgetToAllocate, dias, minimo_diario_por_territorio: MINIMO_DIARIO_POR_TERRITORIO }, compliance };
    const version = mustData(await adminClient.from("media_strategy_versions").insert({ campanha_id: campanha.id, plan_id: plan.id, versao: 1, dossie_hash: snapshot.hash, pesos_ipm: IPM_WEIGHTS, input_snapshot: { ...input, territorios_obrigatorios: required }, output_snapshot: output, created_by: auth.user.id }).select("id,versao").single(), "insert_version") as any;
    const allocationRows = allocations.map((allocation) => ({ campanha_id: campanha.id, version_id: version.id, territorio_tipo: "municipio", cd_municipio: allocation.cd_municipio, ipm: allocation.ipm, componentes: allocation.componentes, classificacao: allocation.classificacao, fct: allocation.fct, orcamento_sugerido: allocation.orcamento_sugerido, objetivo: allocation.objetivo, justificativa: allocation.justificativa, fonte: allocation.fonte }));
    mustData(await adminClient.from("media_territory_allocations").insert(allocationRows), "insert_allocations");
    return json({ plan_id: plan.id, version: version.versao, iqm, lacunas, allocations, budget: output.budget, compliance });
  } catch (error) {
    console.error(error);
    return json({ error: error instanceof Error ? error.message : "Erro interno" }, 500);
  }
});

function rowsModel(rows: any[]) {
  return [...new Set(rows.map((row) => row.modelo_versao).filter(Boolean))];
}
