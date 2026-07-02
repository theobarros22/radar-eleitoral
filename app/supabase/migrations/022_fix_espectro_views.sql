-- Migration 022: Corrige views de espectro ideológico
-- Adiciona nm_municipio (via tse_locais_votacao) e partidos_distintos

-- 1. View base: votos por espectro por zona (inalterada)
CREATE OR REPLACE VIEW vw_espectro_por_zona AS
SELECT
  v.sg_uf,
  v.cd_municipio,
  v.nr_zona,
  pe.espectro,
  pe.score,
  pe.sg_partido,
  SUM(v.qt_votos)            AS total_votos,
  COUNT(DISTINCT v.nr_candidato) AS candidatos
FROM tse_votacao_secao v
JOIN partidos_espectro pe ON pe.sg_partido = v.sg_partido
GROUP BY v.sg_uf, v.cd_municipio, v.nr_zona, pe.espectro, pe.score, pe.sg_partido;

-- 2. View: índice ideológico por zona
CREATE OR REPLACE VIEW vw_indice_ideologico_zona AS
SELECT
  sg_uf,
  cd_municipio,
  nr_zona,
  ROUND(
    CAST(SUM(total_votos * (score - 5)) AS NUMERIC) /
    NULLIF(SUM(total_votos), 0),
    3
  )::FLOAT AS indice_ideologico,
  CASE
    WHEN SUM(total_votos * (score - 5)) / NULLIF(SUM(total_votos),0) < -1.5 THEN 'esquerda'
    WHEN SUM(total_votos * (score - 5)) / NULLIF(SUM(total_votos),0) < -0.5 THEN 'centro-esquerda'
    WHEN SUM(total_votos * (score - 5)) / NULLIF(SUM(total_votos),0) <  0.5 THEN 'centro'
    WHEN SUM(total_votos * (score - 5)) / NULLIF(SUM(total_votos),0) <  1.5 THEN 'centro-direita'
    ELSE 'direita'
  END AS classificacao_zona,
  SUM(total_votos)           AS total_votos_zona,
  COUNT(DISTINCT sg_partido) AS partidos_distintos
FROM vw_espectro_por_zona
GROUP BY sg_uf, cd_municipio, nr_zona;

-- 3. View: mapa ideológico por município — com nm_municipio e partidos_distintos
CREATE OR REPLACE VIEW vw_indice_ideologico_municipio AS
SELECT
  ez.sg_uf,
  ez.cd_municipio,
  -- Nome do município: pega do primeiro local de votação cadastrado
  (
    SELECT l.nm_municipio
    FROM tse_locais_votacao l
    WHERE l.cd_municipio = ez.cd_municipio
      AND l.sg_uf        = ez.sg_uf
    LIMIT 1
  ) AS nm_municipio,
  ROUND(
    CAST(SUM(ez.total_votos * (ez.score - 5)) AS NUMERIC) /
    NULLIF(SUM(ez.total_votos), 0),
    3
  )::FLOAT AS indice_ideologico,
  CASE
    WHEN SUM(ez.total_votos * (ez.score - 5)) / NULLIF(SUM(ez.total_votos),0) < -1.5 THEN 'esquerda'
    WHEN SUM(ez.total_votos * (ez.score - 5)) / NULLIF(SUM(ez.total_votos),0) < -0.5 THEN 'centro-esquerda'
    WHEN SUM(ez.total_votos * (ez.score - 5)) / NULLIF(SUM(ez.total_votos),0) <  0.5 THEN 'centro'
    WHEN SUM(ez.total_votos * (ez.score - 5)) / NULLIF(SUM(ez.total_votos),0) <  1.5 THEN 'centro-direita'
    ELSE 'direita'
  END AS classificacao,
  SUM(ez.total_votos)           AS total_votos,
  COUNT(DISTINCT ez.sg_partido) AS partidos_distintos
FROM vw_espectro_por_zona ez
GROUP BY ez.sg_uf, ez.cd_municipio;

-- Notifica PostgREST para recarregar schema
NOTIFY pgrst, 'reload schema';
