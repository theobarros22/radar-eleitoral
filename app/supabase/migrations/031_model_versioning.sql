-- ============================================================
-- MIGRATION 031: Versionamento de Modelos e Scores
-- Radar Eleitoral | Volare Intelligence | Ciclo A
-- Gerado por: Claude (arquiteto)  |  Aplicar: Antigravity (staging → prod)
-- ============================================================
-- NÃO É DESTRUTIVA. Cria tabelas novas. Não altera scores existentes.
-- Pré-apresentar a Theo antes de aplicar em produção (regra 11).
-- ============================================================

-- ── 1. Catálogo de modelos ───────────────────────────────────
CREATE TABLE IF NOT EXISTS modelos_score (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  codigo        TEXT UNIQUE NOT NULL,             -- ex: 'territorial_v0', 'territorial_v1'
  nome          TEXT NOT NULL,
  versao        TEXT NOT NULL,
  descricao     TEXT,
  status        TEXT NOT NULL DEFAULT 'draft'
                CHECK (status IN ('draft','testing','shadow','active','deprecated')),
  formula_json  JSONB NOT NULL DEFAULT '{}',
  features_json JSONB DEFAULT '{}',
  pesos_json    JSONB DEFAULT '{}',
  criado_em     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ativado_em    TIMESTAMPTZ,
  desativado_em TIMESTAMPTZ,
  criado_por    TEXT DEFAULT 'sistema'
);
COMMENT ON TABLE modelos_score IS 'Catálogo versionado de modelos de score. Um único modelo por campanha pode estar active.';

-- ── 2. Execuções de score (auditoria de cada cálculo) ────────
CREATE TABLE IF NOT EXISTS score_execucoes (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  modelo_id               UUID NOT NULL REFERENCES modelos_score(id),
  campanha_id             UUID REFERENCES campanhas(id) ON DELETE CASCADE,
  iniciado_em             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  finalizado_em           TIMESTAMPTZ,
  status                  TEXT NOT NULL DEFAULT 'running'
                          CHECK (status IN ('running','success','failed','partial')),
  territorios_processados INTEGER DEFAULT 0,
  erros                   INTEGER DEFAULT 0,
  parametros_json         JSONB DEFAULT '{}',
  metricas_json           JSONB DEFAULT '{}',
  log_json                JSONB DEFAULT '{}'
);
CREATE INDEX IF NOT EXISTS idx_score_exec_modelo ON score_execucoes(modelo_id, iniciado_em DESC);
CREATE INDEX IF NOT EXISTS idx_score_exec_camp ON score_execucoes(campanha_id);

-- ── 3. Snapshots de score (histórico imutável) ───────────────
CREATE TABLE IF NOT EXISTS score_snapshots (
  id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campanha_id            UUID NOT NULL REFERENCES campanhas(id) ON DELETE CASCADE,
  territorio_tipo        TEXT NOT NULL DEFAULT 'municipio'
                         CHECK (territorio_tipo IN ('municipio','zona','secao','local','bairro','rm')),
  territorio_id          TEXT NOT NULL,            -- chave canônica (ex: cd_municipio)
  modelo_id              UUID NOT NULL REFERENCES modelos_score(id),
  data_referencia        DATE NOT NULL DEFAULT CURRENT_DATE,
  ioc                    NUMERIC,
  iat                    NUMERIC,
  cvp                    NUMERIC,
  eficiencia_custo       NUMERIC,
  concorrencia           NUMERIC,
  momentum               NUMERIC,
  capacidade_operacional NUMERIC,
  risco                  NUMERIC,
  confianca              NUMERIC,                  -- 0..100, obrigatório no v1
  score_prioridade       NUMERIC,
  componentes_json       JSONB DEFAULT '{}',
  evidencias_json        JSONB DEFAULT '{}',
  criado_em              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
-- imutável: um snapshot por (campanha, território, modelo, data). Não sobrescreve histórico.
CREATE UNIQUE INDEX IF NOT EXISTS uq_score_snapshot
  ON score_snapshots(campanha_id, territorio_tipo, territorio_id, modelo_id, data_referencia);
CREATE INDEX IF NOT EXISTS idx_score_snapshot_camp ON score_snapshots(campanha_id, modelo_id, data_referencia DESC);

-- ── 4. Evidências por componente (explicabilidade) ───────────
CREATE TABLE IF NOT EXISTS score_evidencias (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  score_snapshot_id UUID NOT NULL REFERENCES score_snapshots(id) ON DELETE CASCADE,
  componente        TEXT NOT NULL,                 -- ex: 'ioc','iat','aderencia_demografica'
  fonte             TEXT,                          -- ex: 'tse_votacao_secao','instagram'
  fonte_id          TEXT,
  valor_bruto       NUMERIC,
  valor_normalizado NUMERIC,
  peso              NUMERIC,
  contribuicao      NUMERIC,                       -- peso × valor_normalizado
  data_fonte        TIMESTAMPTZ,
  confianca_fonte   NUMERIC,
  explicacao        TEXT
);
CREATE INDEX IF NOT EXISTS idx_score_evid_snap ON score_evidencias(score_snapshot_id, componente);

-- ── 5. RLS (isolamento por campanha) ─────────────────────────
ALTER TABLE modelos_score    ENABLE ROW LEVEL SECURITY;
ALTER TABLE score_execucoes  ENABLE ROW LEVEL SECURITY;
ALTER TABLE score_snapshots  ENABLE ROW LEVEL SECURITY;
ALTER TABLE score_evidencias ENABLE ROW LEVEL SECURITY;

-- catálogo de modelos: leitura para autenticados
DROP POLICY IF EXISTS modelos_score_read ON modelos_score;
CREATE POLICY modelos_score_read ON modelos_score FOR SELECT TO authenticated USING (true);

-- snapshots/execuções: dono da campanha
DROP POLICY IF EXISTS score_snap_owner ON score_snapshots;
CREATE POLICY score_snap_owner ON score_snapshots FOR SELECT TO authenticated
  USING (campanha_id IN (SELECT id FROM campanhas WHERE user_id = auth.uid()));

DROP POLICY IF EXISTS score_exec_owner ON score_execucoes;
CREATE POLICY score_exec_owner ON score_execucoes FOR SELECT TO authenticated
  USING (campanha_id IN (SELECT id FROM campanhas WHERE user_id = auth.uid()));

DROP POLICY IF EXISTS score_evid_owner ON score_evidencias;
CREATE POLICY score_evid_owner ON score_evidencias FOR SELECT TO authenticated
  USING (score_snapshot_id IN (
    SELECT s.id FROM score_snapshots s
    JOIN campanhas c ON c.id = s.campanha_id
    WHERE c.user_id = auth.uid()));

GRANT SELECT ON modelos_score TO authenticated, anon;
GRANT SELECT ON score_snapshots, score_execucoes, score_evidencias TO authenticated;
