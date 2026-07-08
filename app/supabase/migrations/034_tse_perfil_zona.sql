-- ==========================================================
-- MIGRATION 031: Tabela tse_perfil_zona
-- Dados demográficos do eleitorado por zona eleitoral (TSE)
-- ==========================================================

CREATE TABLE IF NOT EXISTS tse_perfil_zona (
  id               BIGSERIAL PRIMARY KEY,
  cd_municipio     INTEGER NOT NULL,
  nm_municipio     TEXT    NOT NULL,
  nr_zona          INTEGER NOT NULL,
  sg_uf            TEXT    NOT NULL,
  ano_eleicao      INTEGER NOT NULL DEFAULT 2024,

  -- Volume
  qt_eleitores     INTEGER NOT NULL DEFAULT 0,

  -- Gênero
  qt_masculino     INTEGER NOT NULL DEFAULT 0,
  qt_feminino      INTEGER NOT NULL DEFAULT 0,

  -- Faixa etária
  qt_age_16_17     INTEGER NOT NULL DEFAULT 0,
  qt_age_18_24     INTEGER NOT NULL DEFAULT 0,
  qt_age_25_34     INTEGER NOT NULL DEFAULT 0,
  qt_age_35_44     INTEGER NOT NULL DEFAULT 0,
  qt_age_45_59     INTEGER NOT NULL DEFAULT 0,
  qt_age_60_plus   INTEGER NOT NULL DEFAULT 0,

  -- Escolaridade
  qt_edu_fund_inc  INTEGER NOT NULL DEFAULT 0,
  qt_edu_fund      INTEGER NOT NULL DEFAULT 0,
  qt_edu_medio     INTEGER NOT NULL DEFAULT 0,
  qt_edu_superior  INTEGER NOT NULL DEFAULT 0,

  -- Biometria e deficiência
  qt_biometria     INTEGER NOT NULL DEFAULT 0,
  qt_deficiencia   INTEGER NOT NULL DEFAULT 0,

  created_at       TIMESTAMPTZ DEFAULT NOW(),

  UNIQUE (cd_municipio, nr_zona, sg_uf, ano_eleicao)
);

-- Índices
CREATE INDEX IF NOT EXISTS idx_perfil_zona_municipio ON tse_perfil_zona (cd_municipio);
CREATE INDEX IF NOT EXISTS idx_perfil_zona_uf        ON tse_perfil_zona (sg_uf);
CREATE INDEX IF NOT EXISTS idx_perfil_zona_ano       ON tse_perfil_zona (ano_eleicao);

-- Grants
GRANT SELECT ON tse_perfil_zona TO authenticated, anon;

-- View agregada por município (útil para o Radar)
CREATE OR REPLACE VIEW vw_perfil_municipio_sp AS
SELECT
  p.cd_municipio,
  MAX(p.nm_municipio)                             AS nm_municipio,
  'SP'                                             AS sg_uf,
  SUM(p.qt_eleitores)                             AS qt_eleitores,
  SUM(p.qt_feminino)                              AS qt_feminino,
  SUM(p.qt_masculino)                             AS qt_masculino,
  ROUND(100.0 * SUM(p.qt_feminino) / NULLIF(SUM(p.qt_eleitores), 0), 1) AS pct_feminino,
  SUM(p.qt_age_18_24)                             AS qt_jovem_18_24,
  SUM(p.qt_age_25_34)                             AS qt_adulto_25_34,
  SUM(p.qt_age_35_44)                             AS qt_adulto_35_44,
  SUM(p.qt_age_45_59)                             AS qt_maduro_45_59,
  SUM(p.qt_age_60_plus)                           AS qt_senior_60plus,
  ROUND(100.0 * SUM(p.qt_age_60_plus) / NULLIF(SUM(p.qt_eleitores), 0), 1) AS pct_senior,
  SUM(p.qt_edu_superior)                          AS qt_superior,
  ROUND(100.0 * SUM(p.qt_edu_superior) / NULLIF(SUM(p.qt_eleitores), 0), 1) AS pct_superior,
  SUM(p.qt_edu_medio)                             AS qt_medio,
  ROUND(100.0 * SUM(p.qt_edu_medio) / NULLIF(SUM(p.qt_eleitores), 0), 1) AS pct_medio,
  SUM(p.qt_biometria)                             AS qt_biometria,
  COUNT(p.nr_zona)                                AS total_zonas
FROM tse_perfil_zona p
WHERE p.sg_uf = 'SP' AND p.ano_eleicao = 2024
GROUP BY p.cd_municipio
ORDER BY qt_eleitores DESC;

GRANT SELECT ON vw_perfil_municipio_sp TO authenticated, anon;
