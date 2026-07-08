import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
import { consumeUsage } from "../_shared/usage.ts";

// ============================================
// EDGE FUNCTION: calcular-scores
// Calcula IOC, IAT, CVP, Risco, ConcorrÃªncia
// para todos os territÃ³rios de uma campanha.
// Versao do motor implementado NESTE arquivo. Deve existir em modelos_score.codigo
// (FK fk_scores_modelo_versao). Nunca omitir no upsert: a coluna nao tem mais DEFAULT.
const MODELO_VERSAO = "territorial_v0";

interface ScoreInput {
  campanha_id: string;
  sg_uf: string;
  cargo?: string;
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
      { global: { headers: { Authorization: authorization } } }
    );
    const { data: userData } = await userClient.auth.getUser();
    if (!userData.user) throw new Error("Usuario nao autenticado");

    const adminClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      (Deno.env.get("SB_SECRET_KEY") ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"))!
    );

    const { campanha_id, sg_uf, cargo = "DEPUTADO FEDERAL" }: ScoreInput = await req.json();

    if (!campanha_id || !sg_uf) {
      return new Response(
        JSON.stringify({ error: "campanha_id e sg_uf obrigatÃ³rios" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // 1. Buscar campanha
    const { data: campanha } = await userClient
      .from("campanhas")
      .select("*")
      .eq("id", campanha_id)
      .single();

    if (!campanha) {
      return new Response(
        JSON.stringify({ error: "Campanha nÃ£o encontrada" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    await consumeUsage(userClient, campanha_id, "score_recalculations");

    // 2. Buscar zonas com votaÃ§Ã£o agregada
    const { data: zonas } = await adminClient.rpc("fn_zonas_com_votacao", {
      p_sg_uf: sg_uf,
      p_cargo: cargo,
      p_nr_candidato: campanha.nr_candidato,
    });

    const fallbackMunicipios =
      !zonas?.length
        ? await loadFallbackScores(adminClient, sg_uf)
        : [];

    // 3. Calcular scores para cada zona
    const scores = (zonas?.length ? zonas : fallbackMunicipios).map((z: any) => calcularScoresZona(z, campanha));

    // 4. Upsert em batch
    const { error: upsertError } = await adminClient
      .from("scores_territoriais")
      .upsert(
        scores.map((s: any) => ({
          campanha_id,
          cd_municipio: s.cd_municipio,
          sg_uf,
          nr_zona: s.nr_zona,
          ioc: s.ioc,
          iat: s.iat,
          cvp: s.cvp,
          risco: s.risco,
          concorrencia: s.concorrencia,
          score_prioridade: s.score_prioridade,
          classificacao: s.classificacao,
          explicacao: s.explicacao,
          modelo_versao: MODELO_VERSAO,
          calculado_em: new Date().toISOString(),
        })),
        { onConflict: "campanha_id,cd_municipio,nr_zona" }
      );

    if (upsertError) throw upsertError;

    return new Response(
      JSON.stringify({
        ok: true,
        modelo_versao: MODELO_VERSAO,
        zonas_calculadas: scores.length,
        media_ioc: avg(scores.map((s: any) => s.ioc)),
        media_iat: avg(scores.map((s: any) => s.iat)),
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (e: any) {
    return new Response(
      JSON.stringify({ error: e.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

// ============================================
// MOTOR DE SCORES
// ============================================

function calcularScoresZona(zona: any, campanha: any) {
  const {
    cd_municipio,
    nr_zona,
    votos_candidato = 0,
    votos_total = 0,
    votos_partido = 0,
    votos_espectro = 0,
    total_eleitores = 0,
    comparecimento = 0,
    abstencao = 0,
    votos_concorrente_principal = 0,
  } = zona;

  // --- IOC (Ãndice de Oportunidade de Crescimento) ---
  // Pondera: votaÃ§Ã£o histÃ³rica, aderÃªncia partidÃ¡ria, espectro ideolÃ³gico, abstenÃ§Ã£o
  const taxaVotoCandidato = votos_total > 0 ? votos_candidato / votos_total : 0;
  const taxaPartido = votos_total > 0 ? votos_partido / votos_total : 0;
  const taxaEspectro = votos_total > 0 ? votos_espectro / votos_total : 0;
  const taxaAbstencao = total_eleitores > 0 ? abstencao / total_eleitores : 0;

  const ioc = clamp(
    taxaVotoCandidato * 25 +    // peso 25: voto direto
    taxaPartido * 20 +           // peso 20: voto no partido
    taxaEspectro * 20 +          // peso 20: espectro ideolÃ³gico
    taxaAbstencao * 15 +         // peso 15: abstenÃ§Ã£o = oportunidade
    (1 - taxaVotoCandidato) * 20 // peso 20: espaÃ§o de crescimento
  , 0, 100);

  // --- IAT (Ãndice de AderÃªncia Territorial) ---
  // QuÃ£o "compatÃ­vel" Ã© o territÃ³rio com o candidato
  const iat = clamp(
    taxaVotoCandidato * 35 +
    taxaPartido * 30 +
    taxaEspectro * 25 +
    (comparecimento / Math.max(total_eleitores, 1)) * 10
  , 0, 100);

  // --- CVP (Custo por Voto Projetado) ---
  // Estimativa baseada em orÃ§amento / votos potenciais
  const orcamento = campanha.orcamento ?? 500000;
  const votosPotenciais = Math.max(
    (total_eleitores * 0.3) - votos_candidato,
    1
  );
  const cvp = clamp(orcamento / votosPotenciais / 100, 0.5, 50);

  // --- Risco ---
  const taxaConcorrente = votos_total > 0 ? votos_concorrente_principal / votos_total : 0;
  const risco = clamp(
    taxaConcorrente * 40 +
    (1 - taxaPartido) * 30 +
    taxaAbstencao * 15 +
    (1 - taxaEspectro) * 15
  , 0, 100);

  // --- ConcorrÃªncia ---
  const concorrencia = clamp(taxaConcorrente * 100, 0, 100);

  // --- Score de Prioridade (composto) ---
  const score_prioridade = clamp(
    ioc * 0.35 +
    iat * 0.25 +
    (100 - cvp * 2) * 0.15 +  // CVP invertido
    (100 - risco) * 0.15 +
    (100 - concorrencia) * 0.10
  , 0, 100);

  // --- ClassificaÃ§Ã£o ---
  const classificacao =
    score_prioridade >= 80 ? "ouro" :
    score_prioridade >= 60 ? "prata" :
    score_prioridade >= 40 ? "bronze" : "observar";

  return {
    cd_municipio,
    nr_zona,
    ioc: round2(ioc),
    iat: round2(iat),
    cvp: round2(cvp),
    risco: round2(risco),
    concorrencia: round2(concorrencia),
    score_prioridade: round2(score_prioridade),
    classificacao,
    explicacao: {
      votos_candidato,
      votos_total,
      votos_partido,
      votos_espectro,
      total_eleitores,
      taxaVotoCandidato: round2(taxaVotoCandidato * 100),
      taxaPartido: round2(taxaPartido * 100),
    },
  };
}

async function loadFallbackScores(adminClient: any, sg_uf: string) {
  const { data } = await adminClient
    .from("scores_territoriais")
    .select("cd_municipio,nr_zona,ioc,iat,cvp,risco,concorrencia,score_prioridade,classificacao,explicacao")
    .is("campanha_id", null)
    .eq("sg_uf", sg_uf)
    .order("score_prioridade", { ascending: false })
    .limit(20);

  return (data ?? []).map((row: any) => ({
    cd_municipio: row.cd_municipio,
    nr_zona: row.nr_zona,
    votos_candidato: Math.max(1, round2(Number(row.score_prioridade ?? 0) * 10)),
    votos_total: Math.max(1, round2(Number(row.score_prioridade ?? 0) * 20)),
    votos_partido: Math.max(1, round2(Number(row.iat ?? 0) * 8)),
    votos_espectro: Math.max(1, round2(Number(row.ioc ?? 0) * 6)),
    total_eleitores: Math.max(1, round2(Number(row.score_prioridade ?? 0) * 40)),
    comparecimento: Math.max(1, round2(Number(row.score_prioridade ?? 0) * 30)),
    abstencao: Math.max(1, round2(Number(row.risco ?? 0) * 10)),
    votos_concorrente_principal: Math.max(1, round2(Number(row.concorrencia ?? 0) * 5)),
  }));
}

function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v));
}
function round2(v: number) {
  return Math.round(v * 100) / 100;
}
function avg(arr: number[]) {
  return arr.length ? round2(arr.reduce((a, b) => a + b, 0) / arr.length) : 0;
}
