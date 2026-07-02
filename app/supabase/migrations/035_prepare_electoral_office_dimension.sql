-- ============================================================
-- MIGRATION 035 (SLIM): Dimensao de cargo + preparo de schema
-- Radar Eleitoral | Etapa D0/D1
-- Aplicar: SQL Editor do Supabase (recomendado) OU psycopg2 transacional.
-- NAO destrutiva. Sem UPDATE pesado, sem CREATE INDEX (movido p/ 037).
-- ROLLBACK manual:
--   ALTER TABLE tse_votacao_secao DROP COLUMN IF EXISTS cd_cargo, DROP COLUMN IF EXISTS ds_cargo,
--     DROP COLUMN IF EXISTS sq_candidato, DROP COLUMN IF EXISTS cd_eleicao, DROP COLUMN IF EXISTS cd_tipo_eleicao,
--     DROP COLUMN IF EXISTS arquivo_origem, DROP COLUMN IF EXISTS etl_run_id, DROP COLUMN IF EXISTS status_cargo;
--   DROP TABLE IF EXISTS etl_rejected_rows; DROP TABLE IF EXISTS etl_runs; DROP TABLE IF EXISTS dim_cargo_eleitoral;
-- ============================================================

CREATE TABLE IF NOT EXISTS dim_cargo_eleitoral (
  cd_cargo INTEGER PRIMARY KEY, ds_cargo TEXT NOT NULL,
  nivel_eleicao TEXT NOT NULL, tipo_eleicao TEXT, esfera TEXT, ativo BOOLEAN DEFAULT TRUE
);
INSERT INTO dim_cargo_eleitoral (cd_cargo, ds_cargo, nivel_eleicao, esfera) VALUES
  (1,'Presidente','federal','federal'),(3,'Governador','estadual','estadual'),
  (5,'Senador','federal','estadual'),(6,'Deputado Federal','federal','estadual'),
  (7,'Deputado Estadual','estadual','estadual'),(8,'Deputado Distrital','estadual','estadual'),
  (11,'Prefeito','municipal','municipal'),(13,'Vereador','municipal','municipal')
ON CONFLICT (cd_cargo) DO NOTHING;

-- ADD COLUMN com DEFAULT constante = metadata-only no PG11+ (instantaneo, sem rewrite).
ALTER TABLE tse_votacao_secao ADD COLUMN IF NOT EXISTS cd_cargo        INTEGER;
ALTER TABLE tse_votacao_secao ADD COLUMN IF NOT EXISTS ds_cargo        TEXT;
ALTER TABLE tse_votacao_secao ADD COLUMN IF NOT EXISTS sq_candidato    BIGINT;
ALTER TABLE tse_votacao_secao ADD COLUMN IF NOT EXISTS cd_eleicao      INTEGER;
ALTER TABLE tse_votacao_secao ADD COLUMN IF NOT EXISTS cd_tipo_eleicao INTEGER;
ALTER TABLE tse_votacao_secao ADD COLUMN IF NOT EXISTS arquivo_origem  TEXT;
ALTER TABLE tse_votacao_secao ADD COLUMN IF NOT EXISTS etl_run_id      UUID;
ALTER TABLE tse_votacao_secao ADD COLUMN IF NOT EXISTS status_cargo    TEXT DEFAULT 'cargo_desconhecido';
-- (sem UPDATE: o DEFAULT ja marca todas as 7,63M linhas legadas como cargo_desconhecido)

CREATE TABLE IF NOT EXISTS etl_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(), fonte TEXT, ano_eleicao SMALLINT, sg_uf CHAR(2),
  cargo_alvo TEXT, linhas_lidas BIGINT DEFAULT 0, linhas_inseridas BIGINT DEFAULT 0,
  linhas_rejeitadas BIGINT DEFAULT 0, arquivo_origem TEXT, checksum TEXT,
  status TEXT DEFAULT 'running', iniciado_em TIMESTAMPTZ DEFAULT NOW(), finalizado_em TIMESTAMPTZ
);
CREATE TABLE IF NOT EXISTS etl_rejected_rows (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(), etl_run_id UUID, origem TEXT,
  motivo TEXT NOT NULL, payload JSONB, criado_em TIMESTAMPTZ DEFAULT NOW()
);

GRANT SELECT ON dim_cargo_eleitoral TO authenticated, anon;
GRANT SELECT ON etl_runs, etl_rejected_rows TO authenticated;
