-- ============================================================
-- MIGRATION 037: indice por cargo (rodar APOS a carga canonica)
-- IMPORTANTE: CREATE INDEX CONCURRENTLY NAO pode rodar dentro de transacao.
-- Rodar no SQL Editor (autocommit) ou via psql sem BEGIN. Pode demorar; nao trava a tabela.
-- ============================================================
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_vot_cargo
  ON tse_votacao_secao (sg_uf, ano_eleicao, cd_cargo, status_cargo);
