-- ============================================================
-- Migration 027 — Receptividade Proxy para Candidatos 2026
-- Radar Eleitoral | Volare Intelligence
--
-- Objetivo: estimar receptividade territorial para candidatos
-- que não têm histórico eleitoral em 2024, cruzando votos de
-- candidatos proxy com perfil ideológico similar.
--
-- Lógica:
--   score_receptividade = SUM(votos_zona * peso_partido) / max_global
--   normalizado 0–100 por zona eleitoral SP
-- ============================================================

-- ── 1. VIEW POR ZONA ─────────────────────────────────────────
CREATE OR REPLACE VIEW vw_receptividade_proxy_sp AS
WITH partido_scores AS (
  -- Pesos por proximidade ao perfil Solidariedade / centro-direita
  -- Ajustável conforme o candidato alvo
  SELECT sg_partido, score FROM (VALUES
    ('SOLIDARIEDADE', 100),
    ('PODE',           75),
    ('REPUBLICANOS',   70),
    ('MDB',            65),
    ('PSD',            65),
    ('PP',             60),
    ('PSDB',           55),
    ('PATRIOTA',       60),
    ('CIDADANIA',      55),
    ('AVANTE',         50),
    ('DC',             45),
    ('PRD',            50),
    ('AGIR',           45),
    ('PMB',            40),
    ('PMN',            38),
    ('PROS',           42),
    ('PSC',            45),
    ('PTB',            40)
  ) AS t(sg_partido, score)
),

votos_proxy AS (
  SELECT
    v.cd_municipio,
    v.nr_zona,
    SUM(v.qt_votos::numeric * ps.score / 100.0) AS votos_ponderados,
    SUM(v.qt_votos)                               AS votos_brutos,
    COUNT(DISTINCT v.sg_partido)                  AS partidos_presentes
  FROM tse_votacao_secao v
  INNER JOIN partido_scores ps ON ps.sg_partido = v.sg_partido
  WHERE v.sg_uf        = 'SP'
    AND v.ano_eleicao  = 2024
    AND v.qt_votos     > 0
  GROUP BY v.cd_municipio, v.nr_zona
),

max_ref AS (
  SELECT MAX(votos_ponderados) AS max_vp FROM votos_proxy
)

SELECT
  vp.cd_municipio,
  vp.nr_zona,
  vp.votos_ponderados,
  vp.votos_brutos,
  vp.partidos_presentes,
  ROUND(100.0 * vp.votos_ponderados / NULLIF(mr.max_vp, 0), 2) AS score_receptividade,
  CASE
    WHEN (100.0 * vp.votos_ponderados / NULLIF(mr.max_vp, 0)) >= 70 THEN 'ALTO'
    WHEN (100.0 * vp.votos_ponderados / NULLIF(mr.max_vp, 0)) >= 40 THEN 'MEDIO'
    WHEN (100.0 * vp.votos_ponderados / NULLIF(mr.max_vp, 0)) >= 15 THEN 'BAIXO'
    ELSE 'MUITO_BAIXO'
  END AS classificacao
FROM votos_proxy vp
CROSS JOIN max_ref mr
ORDER BY score_receptividade DESC;

-- ── 2. VIEW AGREGADA POR MUNICÍPIO ───────────────────────────
CREATE OR REPLACE VIEW vw_receptividade_proxy_sp_municipal AS
SELECT
  cd_municipio,
  ROUND(AVG(score_receptividade), 2)  AS score_medio,
  MAX(score_receptividade)             AS score_max,
  SUM(votos_brutos)                    AS total_votos_proxy,
  COUNT(nr_zona)                       AS total_zonas,
  CASE
    WHEN AVG(score_receptividade) >= 70 THEN 'ALTO'
    WHEN AVG(score_receptividade) >= 40 THEN 'MEDIO'
    WHEN AVG(score_receptividade) >= 15 THEN 'BAIXO'
    ELSE 'MUITO_BAIXO'
  END AS classificacao
FROM vw_receptividade_proxy_sp
GROUP BY cd_municipio
ORDER BY score_medio DESC;

-- ── 3. VIEW TOP MUNICÍPIOS COM NOME (join via locais) ────────
CREATE OR REPLACE VIEW vw_receptividade_ranking_sp AS
SELECT
  m.cd_municipio,
  MAX(l.nm_municipio)                  AS nm_municipio,
  MAX(l.latitude)                      AS latitude,
  MAX(l.longitude)                     AS longitude,
  m.score_medio,
  m.score_max,
  m.total_votos_proxy,
  m.total_zonas,
  m.classificacao,
  ROW_NUMBER() OVER (ORDER BY m.score_medio DESC) AS ranking
FROM vw_receptividade_proxy_sp_municipal m
LEFT JOIN tse_locais_votacao l
  ON l.cd_municipio = m.cd_municipio
  AND l.sg_uf = 'SP'
  AND l.ano_eleicao = 2024
GROUP BY m.cd_municipio, m.score_medio, m.score_max, m.total_votos_proxy, m.total_zonas, m.classificacao
ORDER BY m.score_medio DESC;

-- ── 4. GRANTS ────────────────────────────────────────────────
GRANT SELECT ON vw_receptividade_proxy_sp           TO authenticated, anon;
GRANT SELECT ON vw_receptividade_proxy_sp_municipal TO authenticated, anon;
GRANT SELECT ON vw_receptividade_ranking_sp         TO authenticated, anon;
