CREATE OR REPLACE VIEW public.vw_diretor_territorial_eleitoral AS
WITH bloco_referencia AS (
  SELECT unnest(ARRAY[
    'SOLIDARIEDADE','PODE','PODEMOS','REPUBLICANOS','MDB','PSD','PP',
    'PSDB','PATRIOTA','CIDADANIA','AVANTE','PRD','PSC','PTB','PROS','AGIR','PMB','PMN'
  ]) AS sg_partido
),
votos AS (
  SELECT
    r.sg_uf,
    r.cd_municipio,
    MAX(r.nm_municipio) AS nm_municipio,
    r.ano_eleicao,
    r.cd_cargo,
    MAX(r.ds_cargo) AS ds_cargo,
    SUM(r.qt_votos) AS votos_validos,
    SUM(r.qt_votos) FILTER (
      WHERE r.sg_partido IN (SELECT sg_partido FROM bloco_referencia)
    ) AS volume_bloco
  FROM public.tse_resultado_municipio_partido r
  WHERE r.status_dados = 'validado'
  GROUP BY r.sg_uf, r.cd_municipio, r.ano_eleicao, r.cd_cargo
),
eleitorado AS (
  SELECT
    p.sg_uf,
    p.cd_municipio,
    p.ano_eleicao,
    SUM(p.qt_eleitores) AS eleitorado
  FROM public.tse_perfil_eleitorado p
  GROUP BY p.sg_uf, p.cd_municipio, p.ano_eleicao
)
SELECT
  v.sg_uf,
  v.cd_municipio AS municipio_id,
  v.nm_municipio::VARCHAR(200) AS municipio_nome,
  v.ano_eleicao,
  v.cd_cargo,
  UPPER(v.ds_cargo) AS ds_cargo,
  e.eleitorado,
  v.votos_validos,
  COALESCE(v.volume_bloco, 0) AS volume_historico_bloco,
  ROUND(100.0 * COALESCE(v.volume_bloco, 0) / NULLIF(v.votos_validos, 0), 2)
    AS share_historico_bloco,
  ROUND(100.0 * v.votos_validos / NULLIF(e.eleitorado, 0), 1)
    AS comparecimento_historico,
  RANK() OVER (
    PARTITION BY v.sg_uf, v.ano_eleicao, v.cd_cargo
    ORDER BY COALESCE(v.volume_bloco, 0) DESC
  ) AS ranking_volume_historico,
  RANK() OVER (
    PARTITION BY v.sg_uf, v.ano_eleicao, v.cd_cargo
    ORDER BY (COALESCE(v.volume_bloco, 0)::NUMERIC / NULLIF(v.votos_validos, 0)) DESC
  ) AS ranking_share_historico,
  'TSE - agregado oficial por municipio, cargo e partido' AS fonte,
  v.ano_eleicao AS data_atualizacao,
  'validado_por_cargo' AS status_dados
FROM votos v
LEFT JOIN eleitorado e
  ON e.sg_uf = v.sg_uf
 AND e.cd_municipio = v.cd_municipio
 AND e.ano_eleicao = v.ano_eleicao;

COMMENT ON VIEW public.vw_diretor_territorial_eleitoral IS
  'Historico TSE validado por cargo. Volume/share do bloco de referencia sao proxies historicos, nunca votos atuais do candidato.';

GRANT SELECT ON public.vw_diretor_territorial_eleitoral TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
