import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { createClient } from "@supabase/supabase-js";

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return {};

  return Object.fromEntries(
    fs
      .readFileSync(filePath, "utf8")
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith("#") && line.includes("="))
      .map((line) => {
        const separator = line.indexOf("=");
        return [
          line.slice(0, separator).trim(),
          line.slice(separator + 1).trim().replace(/^['"]|['"]$/g, ""),
        ];
      }),
  );
}

const root = process.cwd();
const localEnv = loadEnvFile(path.join(root, "scripts", ".env"));
const publicEnv = loadEnvFile(path.join(root, ".env"));
// Segredos ficam fora do projeto (rotacao 2026-07-02).
const secretsEnv = loadEnvFile("D:\\PROJETO RADAR ELEITORAL\\.secrets\\radar.env");
const supabaseUrl =
  process.env.SUPABASE_URL ?? localEnv.SUPABASE_URL ?? secretsEnv.SUPABASE_URL ?? publicEnv.VITE_SUPABASE_URL;
const serviceRoleKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY ?? localEnv.SUPABASE_SERVICE_ROLE_KEY ?? secretsEnv.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !serviceRoleKey) {
  console.error(
    "Auditoria cancelada: SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY sao obrigatorios.",
  );
  process.exit(1);
}

const db = createClient(supabaseUrl, serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function countRows(table, applyFilters) {
  let query = db.from(table).select("*", { count: "exact", head: true });
  if (applyFilters) query = applyFilters(query);
  const { count, error } = await query;
  return {
    count: count ?? 0,
    error: error
      ? {
          code: error.code ?? null,
          message: error.message || null,
          details: error.details || null,
          hint: error.hint || null,
        }
      : null,
  };
}

async function inspectProvenance() {
  const [scoreResult, intelligenceResult, electoralResult, rawVoteResult, profileResult] =
    await Promise.all([
    db.from("scores_territoriais").select("campanha_id,explicacao,calculado_em").limit(5000),
    db
      .from("inteligencia_territorial")
      .select(
        "campanha_id,fonte,url_fonte,data_publicacao,processado_por,confianca,criado_em,ativo",
      )
      .eq("ativo", true)
      .limit(5000),
    db
      .from("vw_diretor_territorial_eleitoral")
      .select("fonte,data_atualizacao,status_dados,ano_eleicao,ds_cargo,sg_uf")
      .limit(20),
    db
      .from("tse_votacao_secao")
      .select("sg_uf,ano_eleicao,cd_cargo,ds_cargo,status_cargo")
      .limit(5000),
    db.from("tse_perfil_eleitorado").select("sg_uf,ano_eleicao").limit(1000),
  ]);

  const scoreRows = scoreResult.data ?? [];
  const intelligenceRows = intelligenceResult.data ?? [];
  const rawVoteRows = rawVoteResult.data ?? [];
  const scoreSources = {};
  for (const row of scoreRows) {
    const explanation =
      row.explicacao && typeof row.explicacao === "object" ? row.explicacao : {};
    const source = String(explanation.fonte ?? explanation.source ?? "nao_informada");
    scoreSources[source] = (scoreSources[source] ?? 0) + 1;
  }

  return {
    scores: {
      inspected: scoreRows.length,
      sources: scoreSources,
      error: scoreResult.error?.message ?? null,
    },
    intelligence: {
      inspected: intelligenceRows.length,
      with_source_url: intelligenceRows.filter((row) => Boolean(row.url_fonte)).length,
      with_publication_date: intelligenceRows.filter((row) => Boolean(row.data_publicacao)).length,
      processors: intelligenceRows.reduce((acc, row) => {
        const processor = String(row.processado_por ?? "nao_informado");
        acc[processor] = (acc[processor] ?? 0) + 1;
        return acc;
      }, {}),
      sources: intelligenceRows.reduce((acc, row) => {
        const source = String(row.fonte ?? "nao_informada");
        acc[source] = (acc[source] ?? 0) + 1;
        return acc;
      }, {}),
      error: intelligenceResult.error?.message ?? null,
    },
    electoral_view: {
      inspected: electoralResult.data?.length ?? 0,
      sample: electoralResult.data ?? [],
      error: electoralResult.error?.message ?? null,
    },
    raw_electoral: {
      inspected: rawVoteRows.length,
      dimensions: rawVoteRows.reduce((acc, row) => {
        const dimension = [
          row.sg_uf ?? "UF?",
          row.ano_eleicao ?? "ANO?",
          row.ds_cargo ?? row.cd_cargo ?? "CARGO?",
          row.status_cargo ?? "STATUS?",
        ].join(" | ");
        acc[dimension] = (acc[dimension] ?? 0) + 1;
        return acc;
      }, {}),
      error: rawVoteResult.error?.message ?? null,
    },
    electoral_profile: {
      inspected: profileResult.data?.length ?? 0,
      dimensions: (profileResult.data ?? []).reduce((acc, row) => {
        const dimension = `${row.sg_uf ?? "UF?"} | ${row.ano_eleicao ?? "ANO?"}`;
        acc[dimension] = (acc[dimension] ?? 0) + 1;
        return acc;
      }, {}),
      error: profileResult.error?.message ?? null,
    },
  };
}

async function inspectCampaign(campaign) {
  const [scores, intelligence, social, reputation] = await Promise.all([
    countRows("scores_territoriais", (query) => query.eq("campanha_id", campaign.id)),
    countRows("inteligencia_territorial", (query) =>
      query.eq("campanha_id", campaign.id).eq("ativo", true),
    ),
    countRows("social_analytics", (query) => query.eq("campanha_id", campaign.id)),
    countRows("reputation_mentions", (query) => query.eq("campaign_id", campaign.id)),
  ]);

  return {
    id: campaign.id,
    candidato: campaign.nome_candidato,
    cargo: campaign.cargo,
    uf: campaign.sg_uf,
    status: campaign.status,
    scores,
    inteligencia_territorial: intelligence,
    social_analytics: social,
    reputation_mentions: reputation,
  };
}

const { data: campaigns, error: campaignError } = await db
  .from("campanhas")
  .select("id,nome_candidato,cargo,sg_uf,status,created_at")
  .order("created_at", { ascending: false })
  .limit(50);

const [tseVotes, tseProfiles, tsePlaces, directorView, scores, intelligence, social, reputation] =
  await Promise.all([
    countRows("tse_votacao_secao"),
    countRows("tse_perfil_eleitorado"),
    countRows("tse_locais_votacao"),
    countRows("vw_diretor_territorial_eleitoral"),
    countRows("scores_territoriais"),
    countRows("inteligencia_territorial"),
    countRows("social_analytics"),
    countRows("reputation_mentions"),
  ]);

const campaignAudit = await Promise.all((campaigns ?? []).map(inspectCampaign));
const provenance = await inspectProvenance();
const report = {
  generated_at: new Date().toISOString(),
  project_url: supabaseUrl,
  campaigns_error: campaignError?.message ?? null,
  campaigns: campaignAudit,
  global_counts: {
    tse_votacao_secao: tseVotes,
    tse_perfil_eleitorado: tseProfiles,
    tse_locais_votacao: tsePlaces,
    vw_diretor_territorial_eleitoral: directorView,
    scores_territoriais: scores,
    inteligencia_territorial: intelligence,
    social_analytics: social,
    reputation_mentions: reputation,
  },
  provenance,
};

console.log(JSON.stringify(report, null, 2));

const hasQueryError = [
  campaignError?.message,
  ...Object.values(report.global_counts).map((entry) => entry.error?.message),
  ...campaignAudit.flatMap((campaign) => [
    campaign.scores.error?.message,
    campaign.inteligencia_territorial.error?.message,
    campaign.social_analytics.error?.message,
    campaign.reputation_mentions.error?.message,
  ]),
  provenance.scores.error,
  provenance.intelligence.error,
  provenance.electoral_view.error,
  provenance.raw_electoral.error,
  provenance.electoral_profile.error,
].some(Boolean);

if (hasQueryError) process.exitCode = 2;
