-- ============================================================
-- EXECUTAR NO SUPABASE SQL EDITOR
-- https://supabase.com/dashboard/project/oshiovjmopuyrxzborli/sql/new
-- ============================================================

CREATE TABLE IF NOT EXISTS social_analytics (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campanha_id      UUID NOT NULL REFERENCES campanhas(id) ON DELETE CASCADE,
  plataforma       TEXT NOT NULL CHECK (plataforma IN ('facebook','instagram','google_ads','tiktok','outro')),
  periodo_inicio   DATE,
  periodo_fim      DATE,
  alcance_total         INTEGER DEFAULT 0,
  impressoes            INTEGER DEFAULT 0,
  engajamento_total     INTEGER DEFAULT 0,
  taxa_engajamento      NUMERIC(8,4) DEFAULT 0,
  curtidas              INTEGER DEFAULT 0,
  comentarios           INTEGER DEFAULT 0,
  compartilhamentos     INTEGER DEFAULT 0,
  cliques               INTEGER DEFAULT 0,
  custo_total           NUMERIC(10,2) DEFAULT 0,
  cpm                   NUMERIC(10,2) DEFAULT 0,
  cpc                   NUMERIC(10,2) DEFAULT 0,
  ctr                   NUMERIC(8,4) DEFAULT 0,
  demograficos          JSONB DEFAULT '{}',
  dados_brutos          JSONB DEFAULT '[]',
  arquivo_nome          TEXT,
  arquivo_tipo          TEXT CHECK (arquivo_tipo IN ('csv','xlsx','pdf','outro')),
  created_at            TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS sa_campanha_idx   ON social_analytics(campanha_id);
CREATE INDEX IF NOT EXISTS sa_plataforma_idx ON social_analytics(plataforma);
CREATE INDEX IF NOT EXISTS sa_periodo_idx    ON social_analytics(periodo_inicio, periodo_fim);

ALTER TABLE social_analytics ENABLE ROW LEVEL SECURITY;

CREATE POLICY "usuario_ve_propria_campanha" ON social_analytics
  FOR ALL USING (
    campanha_id IN (
      SELECT id FROM campanhas WHERE user_id = auth.uid()
    )
  );

CREATE OR REPLACE VIEW vw_social_analytics_resumo AS
SELECT
  s.campanha_id,
  c.nome_candidato,
  s.plataforma,
  MAX(s.periodo_fim)        AS ultimo_periodo,
  SUM(s.alcance_total)      AS alcance_acumulado,
  SUM(s.impressoes)         AS impressoes_acumuladas,
  ROUND(AVG(s.taxa_engajamento) * 100, 2) AS taxa_engajamento_media_pct,
  SUM(s.custo_total)        AS investimento_total,
  COUNT(*)                  AS uploads_realizados
FROM social_analytics s
JOIN campanhas c ON c.id = s.campanha_id
GROUP BY s.campanha_id, c.nome_candidato, s.plataforma;

-- Campos de trial na tabela campanhas (se ainda não existirem)
ALTER TABLE campanhas
  ADD COLUMN IF NOT EXISTS plano        TEXT NOT NULL DEFAULT 'trial'
    CHECK (plano IN ('trial','basic','pro')),
  ADD COLUMN IF NOT EXISTS trial_inicio TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS trial_fim    TIMESTAMPTZ;

NOTIFY pgrst, 'reload schema';

-- ============================================================
-- FIM — Esperado: "Success. No rows returned"
-- ============================================================
