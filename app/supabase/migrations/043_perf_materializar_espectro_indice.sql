-- 043 — Performance: materializar o espectro por zona (base do indice ideologico)
--
-- Problema: vw_indice_ideologico_zona/municipio agregavam ao vivo sobre
-- tse_votacao_secao (milhoes de linhas) a CADA carregamento da tela de espectro
-- (~9,7s por consulta). mv_espectro_zona (buckets por lista de partidos) nao serve
-- para o indice, que depende do score numerico de partidos_espectro.
--
-- Solucao: materializar vw_espectro_por_zona (preserva score, ~10k linhas) e
-- repontar as views de indice para a MV. Matematica identica (0 divergencias
-- verificadas em 790 zonas de SP), leitura ~9ms (1000x+ mais rapido).

CREATE MATERIALIZED VIEW IF NOT EXISTS mv_espectro_por_zona AS
SELECT v.sg_uf,
       v.cd_municipio,
       v.nr_zona,
       pe.espectro,
       pe.score,
       sum(v.qt_votos) AS total_votos
FROM tse_votacao_secao v
JOIN partidos_espectro pe ON pe.sg_partido = v.sg_partido::text
GROUP BY v.sg_uf, v.cd_municipio, v.nr_zona, pe.espectro, pe.score;

-- Unico para permitir REFRESH ... CONCURRENTLY e acelerar filtro por UF
CREATE UNIQUE INDEX IF NOT EXISTS idx_mv_espectro_por_zona
  ON mv_espectro_por_zona (sg_uf, cd_municipio, nr_zona, espectro, score);

CREATE OR REPLACE VIEW vw_indice_ideologico_zona AS
SELECT sg_uf,
       cd_municipio,
       nr_zona,
       round(sum((total_votos)::numeric * ((score)::numeric - 5.0)) / NULLIF(sum(total_votos), 0)::numeric, 2) AS indice,
       CASE
         WHEN (sum(total_votos * (score - 5)) / NULLIF(sum(total_votos), 0)::numeric) < '-1.5'::numeric THEN 'esquerda'::text
         WHEN (sum(total_votos * (score - 5)) / NULLIF(sum(total_votos), 0)::numeric) < '-0.5'::numeric THEN 'centro-esquerda'::text
         WHEN (sum(total_votos * (score - 5)) / NULLIF(sum(total_votos), 0)::numeric) < 0.5 THEN 'centro'::text
         WHEN (sum(total_votos * (score - 5)) / NULLIF(sum(total_votos), 0)::numeric) < 1.5 THEN 'centro-direita'::text
         ELSE 'direita'::text
       END AS classificacao,
       sum(total_votos) AS total_votos_zona
FROM mv_espectro_por_zona
GROUP BY sg_uf, cd_municipio, nr_zona;

CREATE OR REPLACE VIEW vw_indice_ideologico_municipio AS
SELECT sg_uf,
       cd_municipio,
       round(sum((total_votos)::numeric * ((score)::numeric - 5.0)) / NULLIF(sum(total_votos), 0)::numeric, 2) AS indice,
       CASE
         WHEN (sum(total_votos * (score - 5)) / NULLIF(sum(total_votos), 0)::numeric) < '-1.5'::numeric THEN 'esquerda'::text
         WHEN (sum(total_votos * (score - 5)) / NULLIF(sum(total_votos), 0)::numeric) < '-0.5'::numeric THEN 'centro-esquerda'::text
         WHEN (sum(total_votos * (score - 5)) / NULLIF(sum(total_votos), 0)::numeric) < 0.5 THEN 'centro'::text
         WHEN (sum(total_votos * (score - 5)) / NULLIF(sum(total_votos), 0)::numeric) < 1.5 THEN 'centro-direita'::text
         ELSE 'direita'::text
       END AS classificacao,
       sum(total_votos) AS total_votos
FROM mv_espectro_por_zona
GROUP BY sg_uf, cd_municipio;

-- A MV nao precisa ser lida direto pela API: o frontend usa as views (security definer).
REVOKE SELECT ON public.mv_espectro_por_zona FROM anon, authenticated;
GRANT SELECT ON public.vw_indice_ideologico_zona TO anon, authenticated;
GRANT SELECT ON public.vw_indice_ideologico_municipio TO anon, authenticated;
