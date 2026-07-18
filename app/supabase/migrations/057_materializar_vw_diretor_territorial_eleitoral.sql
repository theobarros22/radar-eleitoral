-- 057: materializa vw_diretor_territorial_eleitoral (036) — causa raiz do
-- "Falha ao montar dossie: canceling statement due to statement timeout"
-- na Inteligencia Superior para campanhas de SP (Natthalia).
--
-- Diagnostico: a view 036 e uma view comum (nao materializada) que agrega
-- TODA a tse_votacao_secao (sg_uf, cd_municipio, ano_eleicao, cd_cargo,
-- ds_cargo) — sem filtro previo por UF — e ainda calcula 2x RANK() OVER
-- em cima disso. Pra SP (9,6M linhas so em 2024) isso e recalculado do
-- zero a cada chamada de fn_dossie_candidato (046), e estoura o
-- statement_timeout do role que chama (authenticated/service_role).
-- Mesma classe de bug que a 053 ja corrigiu em fn_viabilidade_meta
-- (pre-agregacao: 18s -> 20ms). Aqui a solucao e materializar + indexar,
-- reusando o refresh_all_mvs() diario que ja existe (044) — generico,
-- pega qualquer nova materialized view automaticamente via pg_matviews.

DROP VIEW IF EXISTS public.vw_diretor_territorial_eleitoral;

CREATE MATERIALIZED VIEW public.vw_diretor_territorial_eleitoral AS
WITH bloco AS (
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
  FROM public.tse_votacao_secao v
  WHERE v.qt_votos > 0
    AND v.cd_cargo IS NOT NULL
    AND v.status_cargo = 'validado'
  GROUP BY v.sg_uf, v.cd_municipio, v.ano_eleicao, v.cd_cargo, v.ds_cargo
),
elei AS (
  SELECT sg_uf, cd_municipio, ano_eleicao, SUM(qt_eleitores) AS eleitorado
  FROM public.tse_perfil_eleitorado GROUP BY sg_uf, cd_municipio, ano_eleicao
),
nomes AS (
  SELECT DISTINCT ON (sg_uf, cd_municipio) sg_uf, cd_municipio, nm_municipio
  FROM public.tse_locais_votacao WHERE nm_municipio IS NOT NULL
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

-- Indice unico obrigatorio pra REFRESH MATERIALIZED VIEW CONCURRENTLY (usado
-- pelo refresh_all_mvs(), 044) nao travar leituras durante o refresh diario.
CREATE UNIQUE INDEX IF NOT EXISTS ux_vw_diretor_territorial_eleitoral
  ON public.vw_diretor_territorial_eleitoral (sg_uf, municipio_id, ano_eleicao, cd_cargo);

-- Indice de apoio pro padrao de consulta real (fn_dossie_candidato, 046):
-- filtra por sg_uf + cd_cargo + junta por cd_municipio de um top30.
CREATE INDEX IF NOT EXISTS idx_vw_diretor_territorial_uf_cargo
  ON public.vw_diretor_territorial_eleitoral (sg_uf, cd_cargo, municipio_id);

COMMENT ON MATERIALIZED VIEW public.vw_diretor_territorial_eleitoral IS
 'Historico TSE por municipio E CARGO (cd_cargo). Fato, nao previsao. '
 'Materializada (057) — antes era view comum e estourava statement_timeout '
 'em UF grande (SP, 9,6M linhas). Refresh via refresh_all_mvs() (044), diario 06h.';

GRANT SELECT ON public.vw_diretor_territorial_eleitoral TO authenticated, anon;

-- Primeiro populate imediato (nao esperar o cron das 06h).
REFRESH MATERIALIZED VIEW public.vw_diretor_territorial_eleitoral;

NOTIFY pgrst, 'reload schema';
