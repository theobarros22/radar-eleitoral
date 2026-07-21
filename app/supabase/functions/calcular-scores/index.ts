import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
import { consumeUsage } from "../_shared/usage.ts";
import { checkError } from "../_shared/db.ts";

// ============================================
// EDGE FUNCTION: calcular-scores
// G1b/v2: comparecimento/abstenção de tse_comparecimento_zona (oficial TSE).
// G2: sg_uf/cargo SEMPRE da campanha autorizada (body ignorado).
// Proibido: 80/20, subtração perfil−votos, inventar presença.
// ============================================

// max 20 chars: scores_territoriais.modelo_versao e varchar(20)
const MODELO_VERSAO = "territorial_v2_real";
/** SHA-256 do ZIP detalhe_votacao_munzona_2022 (C2_INVENTARIO). */
const TSE_COMPARECIMENTO_SHA256 =
  "FA31D4C652E78265D2CB5378D828B7079DFEB54CCF6D027C0968E0BC2725A85A";

interface ScoreInput {
  campanha_id: string;
  /** @deprecated ignorado — usa campanha.sg_uf */
  sg_uf?: string;
  /** @deprecated ignorado — usa campanha.cargo */
  cargo?: string;
  /** Override opcional do ano-base (default: 2022 federal, 2024 municipal) */
  ano_eleicao?: number;
}

function anoBaseDefault(cargo: string): number {
  const c = (cargo ?? "").toUpperCase().trim();
  if (c === "PREFEITO" || c === "VEREADOR") return 2024;
  return 2022;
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

    const body: ScoreInput = await req.json();
    const { campanha_id, ano_eleicao: anoBody } = body;

    if (!campanha_id) {
      return new Response(
        JSON.stringify({ error: "campanha_id obrigatório" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { data: campanha } = await userClient
      .from("campanhas")
      .select("*")
      .eq("id", campanha_id)
      .single();

    if (!campanha) {
      return new Response(
        JSON.stringify({ error: "Campanha não encontrada" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const sg_uf = String(campanha.sg_uf ?? "").trim().toUpperCase();
    const cargo = String(campanha.cargo ?? "DEPUTADO FEDERAL").trim();
    const nr_candidato = campanha.nr_candidato != null
      ? String(campanha.nr_candidato).trim()
      : "";

    if (!sg_uf) {
      return new Response(
        JSON.stringify({ error: "Campanha sem sg_uf cadastrado" }),
        { status: 422, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    if (!nr_candidato) {
      return new Response(
        JSON.stringify({ error: "Campanha sem nr_candidato cadastrado" }),
        { status: 422, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const bodyUf = body.sg_uf ? String(body.sg_uf).trim().toUpperCase() : null;
    const bodyCargo = body.cargo ? String(body.cargo).trim() : null;
    const escopo_normalizado =
      (bodyUf && bodyUf !== sg_uf) ||
      (bodyCargo && bodyCargo.toUpperCase() !== cargo.toUpperCase());

    const ano_eleicao = Number.isFinite(anoBody) && anoBody! > 0
      ? Number(anoBody)
      : anoBaseDefault(cargo);

    await consumeUsage(userClient, campanha_id, "score_recalculations");

    const zonas = checkError(
      await adminClient.rpc("fn_zonas_com_votacao", {
        p_sg_uf: sg_uf,
        p_cargo: cargo,
        p_nr_candidato: nr_candidato,
        p_ano_eleicao: ano_eleicao,
      }),
      "fn_zonas_com_votacao"
    );

    if (!zonas?.length) {
      return new Response(
        JSON.stringify({
          error: "Dados eleitorais oficiais não encontrados para esta UF/cargo/ano.",
          zonas_calculadas: 0,
          sg_uf,
          cargo,
          ano_eleicao,
        }),
        { status: 422, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const scores = zonas.map((z: any) => calcularScoresZona(z, campanha, ano_eleicao));

    const ordenado = [...scores].sort(
      (a: any, b: any) => b.score_prioridade - a.score_prioridade
    );
    const n = ordenado.length;
    ordenado.forEach((s: any, i: number) => {
      const pct = (i + 1) / n;
      s.classificacao =
        pct <= 0.10 ? "ouro" :
        pct <= 0.35 ? "prata" :
        pct <= 0.75 ? "bronze" : "observar";
    });

    const comPresenca = scores.filter((s: any) => s.explicacao?.presenca_oficial).length;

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
        zonas_calculadas: scores.length,
        zonas_com_presenca_oficial: comPresenca,
        media_ioc: avg(scores.map((s: any) => s.ioc)),
        media_iat: avg(scores.map((s: any) => s.iat)),
        sg_uf,
        cargo,
        nr_candidato,
        ano_eleicao,
        escopo_normalizado: !!escopo_normalizado,
        modelo_versao: MODELO_VERSAO,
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
// MOTOR v2 — presença oficial ou componente FORA da fórmula
// ============================================

function calcularScoresZona(zona: any, campanha: any, ano_eleicao: number) {
  const {
    cd_municipio,
    nr_zona,
    votos_candidato = 0,
    votos_total = 0,
    votos_partido = 0,
    votos_espectro = 0,
    total_eleitores = 0,
    comparecimento = null,
    abstencao = null,
    votos_concorrente_principal = 0,
    eleitorado_presente = false,
    cd_eleicao = null,
    comparecimento_fonte = "ausente",
  } = zona;

  // Presença oficial TSE (tse_comparecimento_zona). Nunca inventar se faltar.
  const hasPresenca =
    Boolean(eleitorado_presente) &&
    comparecimento != null &&
    abstencao != null &&
    Number(total_eleitores) > 0 &&
    comparecimento_fonte === "tse_comparecimento_zona";

  const aptos = hasPresenca ? Number(total_eleitores) : 0;
  const comp = hasPresenca ? Number(comparecimento) : null;
  const abst = hasPresenca ? Number(abstencao) : null;

  const taxaVotoCandidato = votos_total > 0 ? votos_candidato / votos_total : 0;
  const taxaPartido = votos_total > 0 ? votos_partido / votos_total : 0;
  const taxaEspectro = votos_total > 0 ? votos_espectro / votos_total : 0;
  const taxaAbstencao = hasPresenca && aptos > 0 ? (abst as number) / aptos : null;
  const taxaComparecimento = hasPresenca && aptos > 0 ? (comp as number) / aptos : null;

  // --- IOC ---
  // Com presença: peso 15 abstenção oficial. Sem: renormaliza 85→100.
  let ioc: number;
  let iocComponentes: Record<string, number | string>;
  if (hasPresenca && taxaAbstencao != null) {
    ioc = clamp(
      taxaVotoCandidato * 25 +
      taxaPartido * 20 +
      taxaEspectro * 20 +
      taxaAbstencao * 15 +
      (1 - taxaVotoCandidato) * 20
    , 0, 100);
    iocComponentes = {
      voto: 25, partido: 20, espectro: 20, abstencao: 15, espaco: 20,
      abstencao_status: "tse_comparecimento",
    };
  } else {
    ioc = clamp(
      (taxaVotoCandidato * 25 +
        taxaPartido * 20 +
        taxaEspectro * 20 +
        (1 - taxaVotoCandidato) * 20) * (100 / 85)
    , 0, 100);
    iocComponentes = {
      voto: 25, partido: 20, espectro: 20, espaco: 20,
      abstencao: 0,
      abstencao_status: "omitido_sem_presenca_oficial",
      renormalizado: "85->100",
    };
  }

  // --- IAT ---
  let iat: number;
  let iatComponentes: Record<string, number | string>;
  if (hasPresenca && taxaComparecimento != null) {
    iat = clamp(
      taxaVotoCandidato * 35 +
      taxaPartido * 30 +
      taxaEspectro * 25 +
      taxaComparecimento * 10
    , 0, 100);
    iatComponentes = {
      voto: 35, partido: 30, espectro: 25, comparecimento: 10,
      comparecimento_status: "tse_comparecimento",
    };
  } else {
    iat = clamp(
      (taxaVotoCandidato * 35 +
        taxaPartido * 30 +
        taxaEspectro * 25) * (100 / 90)
    , 0, 100);
    iatComponentes = {
      voto: 35, partido: 30, espectro: 25,
      comparecimento: 0,
      comparecimento_status: "omitido_sem_presenca_oficial",
      renormalizado: "90->100",
    };
  }

  // --- CVP ---
  const orcamento = campanha.orcamento ?? 500000;
  const baseEleitores = hasPresenca ? aptos : Math.max(votos_total, 1);
  const votosPotenciais = Math.max((baseEleitores * 0.3) - votos_candidato, 1);
  const cvp = clamp(orcamento / votosPotenciais / 100, 0.5, 50);

  // --- Risco ---
  const taxaConcorrente = votos_total > 0 ? votos_concorrente_principal / votos_total : 0;
  let risco: number;
  let riscoComponentes: Record<string, number | string>;
  if (hasPresenca && taxaAbstencao != null) {
    risco = clamp(
      taxaConcorrente * 40 +
      (1 - taxaPartido) * 30 +
      taxaAbstencao * 15 +
      (1 - taxaEspectro) * 15
    , 0, 100);
    riscoComponentes = {
      concorrente: 40, anti_partido: 30, abstencao: 15, anti_espectro: 15,
      abstencao_status: "tse_comparecimento",
    };
  } else {
    risco = clamp(
      (taxaConcorrente * 40 +
        (1 - taxaPartido) * 30 +
        (1 - taxaEspectro) * 15) * (100 / 85)
    , 0, 100);
    riscoComponentes = {
      concorrente: 40, anti_partido: 30, anti_espectro: 15,
      abstencao: 0,
      abstencao_status: "omitido_sem_presenca_oficial",
      renormalizado: "85->100",
    };
  }

  const concorrencia = clamp(taxaConcorrente * 100, 0, 100);

  const score_prioridade = clamp(
    ioc * 0.35 +
    iat * 0.25 +
    (100 - cvp * 2) * 0.15 +
    (100 - risco) * 0.15 +
    (100 - concorrencia) * 0.10
  , 0, 100);

  const classificacao =
    score_prioridade >= 80 ? "ouro" :
    score_prioridade >= 60 ? "prata" :
    score_prioridade >= 40 ? "bronze" : "observar";

  const fontes: string[] = ["tse_votacao_secao"];
  if (hasPresenca) fontes.push("tse_comparecimento");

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
      // Frontend filtra fonte contendo "tse"
      fonte: fontes.join("+"),
      fontes,
      ano_eleicao,
      cd_eleicao,
      votos_candidato,
      votos_total,
      votos_partido,
      votos_espectro,
      qt_aptos: hasPresenca ? aptos : null,
      total_eleitores: hasPresenca ? aptos : 0,
      comparecimento: hasPresenca ? comp : null,
      abstencao: hasPresenca ? abst : null,
      presenca_oficial: hasPresenca,
      comparecimento_fonte: hasPresenca
        ? "tse_comparecimento_zona"
        : "ausente",
      comparecimento_metodo: hasPresenca
        ? "tse_detalhe_votacao_munzona"
        : "omitido",
      abstencao_metodo: hasPresenca
        ? "tse_qt_abstencoes_oficial"
        : "omitido_sem_presenca_oficial",
      tse_arquivo_sha256: hasPresenca ? TSE_COMPARECIMENTO_SHA256 : null,
      filtros_presenca: hasPresenca
        ? { ano: ano_eleicao, cd_eleicao, turno: 1, st_voto_em_transito: false }
        : null,
      taxaVotoCandidato: round2(taxaVotoCandidato * 100),
      taxaPartido: round2(taxaPartido * 100),
      taxaAbstencao: hasPresenca && taxaAbstencao != null
        ? round2(taxaAbstencao * 100)
        : null,
      taxaComparecimento: hasPresenca && taxaComparecimento != null
        ? round2(taxaComparecimento * 100)
        : null,
      componentes: {
        ioc: iocComponentes,
        iat: iatComponentes,
        risco: riscoComponentes,
      },
      pesos_recalibrados_sem_presenca: !hasPresenca,
    },
  };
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
