-- ============================================================
-- MIGRATION 036: View territorial eleitoral CORRIGIDA (por cargo)
-- Radar Eleitoral | Etapa D0
-- ============================================================
-- ⛔ NÃO APLICAR até a Etapa D0 ser APROVADA:
--    - cd_cargo presente e rastreável em tse_votacao_secao;
--    - SP 2022 Dep. Federal e SP 2024 Vereador reimportados com cargo;
--    - docs/ELECTORAL_OFFICE_DATA_QUALITY_REPORT.md aprovado.
-- Substitui a antiga 034_vw_diretor_territorial_eleitoral (removida — sem cargo, inválida).
-- Nomes honestos: histórico, NÃO previsão. Sem v0/IOC/IAT/CVP/score sintético.
-- ============================================================

CREATE OR REPLACE VIEW vw_diretor_territorial_eleitoral AS
WITH bloco AS (
  -- HIPÓTESE versionada (centro/centro-direita). Mover para config por campanha no v1.
  SELECT unnest(ARRAY[
    'SOLIDARIEDADE','PODE','PODEMOS','REPUBLICANOS','MDB','PSD','PP',
    'PSDB','PATRIOTA','CIDADANIA','AVANTE','PRD','PSC','PTB','PROS','AGIR','PMB','PMN'
  ]) AS sg_partido
),
votos AS (
  SELECT v.sg_uf, v.cd_municipio, v.ano_eleicao, v.cd_cargo, v.ds_cargo,
         SUM(v.qt_votos) AS votos_validos,
         SUM(v.qt_votos) FILTER (WHERE v.sg_partido IN (SELECT sg_partido FROM bloco)) AS volume_bloco,
         COUNT(DISTINCT v.nr_zona) AS zonas
  FROM tse_votacao_secao v
  WHERE v.qt_votos > 0
    AND v.cd_cargo IS NOT NULL                 -- exige cargo
    AND v.status_cargo = 'validado'            -- exige cargo rastreável (não-legado)
  GROUP BY v.sg_uf, v.cd_municipio, v.ano_eleicao, v.cd_cargo, v.ds_cargo
),
elei AS (
  SELECT sg_uf, cd_municipio, ano_eleicao, SUM(qt_eleitores) AS eleitorado
  FROM tse_perfil_eleitorado GROUP BY sg_uf, cd_municipio, ano_eleicao
),
nomes AS (
  SELECT DISTINCT ON (sg_uf, cd_municipio) sg_uf, cd_municipio, nm_municipio
  FROM tse_locais_votacao WHERE nm_municipio IS NOT NULL
)
SELECT
  v.sg_uf,
  v.cd_municipio                                          AS municipio_id,
  n.nm_municipio                                          AS municipio_nome,
  v.ano_eleicao,
  v.cd_cargo,
  v.ds_cargo,
  e.eleitorado,
  v.votos_validos,
  v.volume_bloco                                          AS volume_historico_bloco,
  ROUND(100.0 * v.volume_bloco / NULLIF(v.votos_validos,0), 2) AS share_historico_bloco,
  ROUND(100.0 * v.votos_validos / NULLIF(e.eleitorado,0), 1)   AS comparecimento_historico,
  RANK() OVER (PARTITION BY v.sg_uf, v.ano_eleicao, v.cd_cargo ORDER BY v.volume_bloco DESC) AS ranking_volume_historico,
  RANK() OVER (PARTITION BY v.sg_uf, v.ano_eleicao, v.cd_cargo
               ORDER BY (v.volume_bloco::numeric / NULLIF(v.votos_validos,0)) DESC)          AS ranking_share_historico,
  'historico_tse'                                         AS fonte,
  v.ano_eleicao                                           AS data_atualizacao,
  'validado_por_cargo'                                    AS status_dados
FROM votos v
LEFT JOIN elei  e USING (sg_uf, cd_municipio, ano_eleicao)
LEFT JOIN nomes n USING (sg_uf, cd_municipio);

COMMENT ON VIEW vw_diretor_territorial_eleitoral IS
 'Histórico TSE por município E CARGO (cd_cargo). Fato, não previsão. '
 'Só inclui linhas com cargo validado. Backtest: VOLUME anti-correlaciona com share futuro — '
 'usar share p/ afinidade, volume p/ pool absoluto. Consumir filtrando ano_eleicao + cd_cargo.';

GRANT SELECT ON vw_diretor_territorial_eleitoral TO authenticated, anon;
