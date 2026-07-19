-- G1b: comparativo ANTES (produção atual) × DEPOIS (v2 / M-080 + presença oficial)
-- Campanha Beny: 520f0a6e-98e2-4f15-bcd2-f474736bd9eb
--
-- PRÉ-REQUISITOS (ordem):
--   1) 079 aplicada + import --commit (183 linhas tse_comparecimento_zona RJ 2022)
--   2) Snapshot ANTES (passo 0) — scores atuais em produção
--   3) 080 aplicada + redeploy calcular-scores + recálculo Beny
--   4) Rodar passos 1–4; Codex-Analista aprova delta ANTES de confiar no ranking
--
-- NÃO aplica DDL. Só SELECT (+ opcional create table de snapshot).

-- ============================================================
-- PASSO 0 — SNAPSHOT ANTES (rodar ANTES do apply 080 / recálculo)
-- ============================================================
-- create table if not exists public._audit_scores_beny_pre_080 as
-- select *
-- from public.scores_territoriais
-- where campanha_id = '520f0a6e-98e2-4f15-bcd2-f474736bd9eb';
--
-- select count(*) as linhas_snapshot,
--        count(distinct cd_municipio) as municipios,
--        count(distinct modelo_versao) as modelos
-- from public._audit_scores_beny_pre_080;

-- ============================================================
-- PASSO 1 — Sanidade da carga C2 (presença oficial)
-- ============================================================
select
  count(*) as linhas,
  count(distinct cd_municipio) as municipios,
  count(distinct (cd_municipio, nr_zona)) as chaves_zona,
  sum(qt_aptos) as aptos,
  sum(qt_comparecimento) as comparecimentos,
  sum(qt_abstencoes) as abstencoes,
  round(100.0 * sum(qt_comparecimento) / nullif(sum(qt_aptos), 0), 6) as taxa_comparecimento_pct
from public.tse_comparecimento_zona
where sg_uf = 'RJ'
  and ano_eleicao = 2022
  and cd_eleicao = 546
  and nr_turno = 1
  and st_voto_em_transito = false;

-- Esperado C2:
--   linhas=183, municipios=92, aptos=12809126,
--   comparecimentos=9893658 (77.239134%), abstencoes=2915468 (22.760866%)

-- ============================================================
-- PASSO 2 — RPC v2: zero sintético 80/20; presença = oficial
-- ============================================================
select
  count(*) as zonas,
  count(*) filter (
    where comparecimento = (total_eleitores * 0.80)::bigint
      and abstencao = (total_eleitores * 0.20)::bigint
      and eleitorado_presente
  ) as ainda_parecido_80_20,
  count(*) filter (where comparecimento_fonte = 'tse_comparecimento_zona') as com_fonte_oficial,
  count(*) filter (where comparecimento_fonte = 'ausente') as sem_presenca,
  count(*) filter (where comparecimento is null) as comparecimento_null,
  count(*) filter (
    where eleitorado_presente
      and comparecimento is not null
      and abstencao is not null
      and total_eleitores = comparecimento + abstencao
  ) as identidade_aptos_ok,
  count(distinct ano_eleicao) as anos,
  min(cd_eleicao) as cd_eleicao_min,
  max(cd_eleicao) as cd_eleicao_max
from public.fn_zonas_com_votacao('RJ', 'DEPUTADO FEDERAL', '7744', 2022);

-- Aceite:
--   zonas=183, com_fonte_oficial=183, sem_presenca=0,
--   identidade_aptos_ok=183, ainda_parecido_80_20≈0 (só coincidência estatística),
--   anos=1, cd_eleicao=546

-- ============================================================
-- PASSO 3 — Scores pós-recálculo (modelo v2)
-- ============================================================
select
  count(*) as zonas_score,
  count(distinct cd_municipio) as municipios,
  count(*) filter (where modelo_versao = 'territorial_v2_comparecimento_real') as v2,
  count(*) filter (
    where explicacao->>'comparecimento_fonte' = 'tse_comparecimento_zona'
  ) as fonte_oficial,
  count(*) filter (
    where (explicacao->>'presenca_oficial')::boolean = true
  ) as presenca_true,
  count(*) filter (
    where explicacao->>'comparecimento_metodo' = 'tse_detalhe_votacao_munzona'
  ) as metodo_oficial,
  count(*) filter (
    where explicacao->>'comparecimento_metodo' in (
      'soma_votos_cargo_ano_zona',
      'eleitorado_ano_menos_comparecimento'
    )
  ) as metodo_derivado_proibido,
  round(avg(score_prioridade)::numeric, 2) as media_score,
  round(stddev(score_prioridade)::numeric, 2) as desvio_score
from public.scores_territoriais
where campanha_id = '520f0a6e-98e2-4f15-bcd2-f474736bd9eb'
  and sg_uf = 'RJ';

-- Aceite: metodo_derivado_proibido=0, fonte_oficial=183, municipios=92

-- ============================================================
-- PASSO 4 — Tabela ANTES × DEPOIS por município (92 linhas)
-- Requer snapshot _audit_scores_beny_pre_080
-- ============================================================
/*
with antes as (
  select cd_municipio,
         round(avg(score_prioridade)::numeric, 2) as score_antes,
         round(avg(ioc)::numeric, 2) as ioc_antes,
         round(avg(iat)::numeric, 2) as iat_antes,
         round(avg(risco)::numeric, 2) as risco_antes,
         mode() within group (order by classificacao) as class_antes,
         max(modelo_versao) as modelo_antes
  from public._audit_scores_beny_pre_080
  where sg_uf = 'RJ'
  group by cd_municipio
),
depois as (
  select cd_municipio,
         round(avg(score_prioridade)::numeric, 2) as score_depois,
         round(avg(ioc)::numeric, 2) as ioc_depois,
         round(avg(iat)::numeric, 2) as iat_depois,
         round(avg(risco)::numeric, 2) as risco_depois,
         mode() within group (order by classificacao) as class_depois,
         max(modelo_versao) as modelo_depois,
         bool_and(coalesce((explicacao->>'presenca_oficial')::boolean, false)) as todos_com_presenca
  from public.scores_territoriais
  where campanha_id = '520f0a6e-98e2-4f15-bcd2-f474736bd9eb'
    and sg_uf = 'RJ'
    and modelo_versao = 'territorial_v2_comparecimento_real'
  group by cd_municipio
),
nomes as (
  select cd_municipio_tse as cd_municipio, max(nm_municipio) as nm
  from public.municipios_correspondencia
  where sg_uf = 'RJ'
  group by 1
)
select
  coalesce(n.nm, coalesce(a.cd_municipio, d.cd_municipio)::text) as municipio,
  coalesce(a.cd_municipio, d.cd_municipio) as cd_municipio,
  a.score_antes, d.score_depois,
  round((coalesce(d.score_depois,0) - coalesce(a.score_antes,0))::numeric, 2) as delta_score,
  a.ioc_antes, d.ioc_depois,
  a.iat_antes, d.iat_depois,
  a.risco_antes, d.risco_depois,
  a.class_antes, d.class_depois,
  a.modelo_antes, d.modelo_depois,
  d.todos_com_presenca
from antes a
full join depois d using (cd_municipio)
left join nomes n on n.cd_municipio = coalesce(a.cd_municipio, d.cd_municipio)
order by abs(coalesce(d.score_depois,0) - coalesce(a.score_antes,0)) desc;
*/

-- ============================================================
-- IMPACTO ESPERADO (analítico — sem banco)
-- ============================================================
-- ANTES (produção pré-080, tipicamente territorial_v0 ou v1_ano):
--   - 80/20 fixo OU comparecimento=votos_total + abstenção=perfil−votos
--   - taxaAbstencao artificialmente flat → +3 IOC / +3 risco constantes
--   - taxaComparecimento 80% fixa ou votos/perfil → IAT enviesado
--
-- DEPOIS (v2 + tse_comparecimento_zona):
--   - taxaAbstencao real por zona (~22,8% média RJ, varia por território)
--   - taxaComparecimento real (~77,2% média RJ)
--   - aptos oficiais 12.809.126 (não perfil 12.827.296)
--   - zona sem linha: componente presença FORA da fórmula (renormaliza), declarado em explicacao.componentes
--
-- Ranking por percentil continua (top 10% ouro…); muda a ORDEM relativa.
