-- ============================================================
-- MIGRATION 032: Tabelas de Backtest
-- Radar Eleitoral | Volare Intelligence | Ciclo A
-- Aplicar: Antigravity (staging → prod). NÃO destrutiva.
-- ============================================================

-- ── 1. Execução de backtest ──────────────────────────────────
CREATE TABLE IF NOT EXISTS backtest_execucoes (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  eleicao_alvo       SMALLINT NOT NULL,            -- ex: 2024
  sg_uf              CHAR(2)  NOT NULL,            -- ex: 'SP'
  cargo              TEXT     NOT NULL DEFAULT 'deputado_federal',
  alvo_tipo          TEXT     NOT NULL             -- 'share_bloco' | 'candidato_real'
                     CHECK (alvo_tipo IN ('share_bloco','candidato_real')),
  dados_permitidos   TEXT     NOT NULL,            -- ex: '<=2022' (anti-leakage)
  split_seed         INTEGER,
  n_treino           INTEGER,
  n_validacao        INTEGER,
  git_hash           TEXT,
  parametros_json    JSONB DEFAULT '{}',
  status             TEXT NOT NULL DEFAULT 'running'
                     CHECK (status IN ('running','success','failed')),
  iniciado_em        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  finalizado_em      TIMESTAMPTZ,
  observacoes        TEXT
);

-- ── 2. Métricas por modelo/baseline ──────────────────────────
CREATE TABLE IF NOT EXISTS backtest_metricas (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  execucao_id     UUID NOT NULL REFERENCES backtest_execucoes(id) ON DELETE CASCADE,
  modelo_codigo   TEXT NOT NULL,                   -- 'B1_eleitorado','B4_afinidade','territorial_v0', ...
  conjunto        TEXT NOT NULL DEFAULT 'validacao'
                  CHECK (conjunto IN ('treino','validacao')),
  estrato         TEXT DEFAULT 'todos',            -- 'todos','pequeno','medio','grande','rm','interior'
  spearman        NUMERIC,
  kendall         NUMERIC,
  precision_at_10 NUMERIC,
  precision_at_20 NUMERIC,
  precision_at_50 NUMERIC,
  recall_at_k     NUMERIC,
  ndcg_at_10      NUMERIC,
  ndcg_at_50      NUMERIC,
  mae_norm        NUMERIC,
  rmse_norm       NUMERIC,
  n_territorios   INTEGER,
  criado_em       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_bt_metricas_exec ON backtest_metricas(execucao_id, modelo_codigo, estrato);

-- ── 3. Resultado por território (onde acertou/errou) ─────────
CREATE TABLE IF NOT EXISTS backtest_resultados_territorio (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  execucao_id      UUID NOT NULL REFERENCES backtest_execucoes(id) ON DELETE CASCADE,
  modelo_codigo    TEXT NOT NULL,
  territorio_tipo  TEXT NOT NULL DEFAULT 'municipio',
  territorio_id    TEXT NOT NULL,
  nm_territorio    TEXT,
  score_previsto   NUMERIC,
  posicao_prevista INTEGER,
  share_real       NUMERIC,
  posicao_real     INTEGER,
  erro_posicao     INTEGER,                         -- posicao_prevista - posicao_real
  hipotese_erro    TEXT,
  criado_em        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_bt_result_exec ON backtest_resultados_territorio(execucao_id, modelo_codigo, erro_posicao DESC);

GRANT SELECT ON backtest_execucoes, backtest_metricas, backtest_resultados_territorio TO authenticated;
