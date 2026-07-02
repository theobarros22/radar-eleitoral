-- PASSO 02 — MONITORAMENTO REPUTACIONAL
-- Não apaga dados existentes.

BEGIN;

CREATE TABLE IF NOT EXISTS monitored_terms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES campanhas(id) ON DELETE CASCADE,
  term VARCHAR(200) NOT NULL,
  term_type VARCHAR(30) NOT NULL DEFAULT 'candidato',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  source_scope VARCHAR(30) NOT NULL DEFAULT 'all',
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (campaign_id, term)
);

CREATE TABLE IF NOT EXISTS reputation_mentions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES campanhas(id) ON DELETE CASCADE,
  monitored_term_id UUID REFERENCES monitored_terms(id) ON DELETE SET NULL,
  source_name VARCHAR(200) NOT NULL,
  source_url TEXT NOT NULL,
  normalized_url_hash VARCHAR(64),
  title TEXT NOT NULL,
  summary TEXT,
  published_at TIMESTAMPTZ,
  collected_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  sentiment VARCHAR(20) NOT NULL DEFAULT 'neutro',
  reputational_risk SMALLINT NOT NULL DEFAULT 0 CHECK (reputational_risk BETWEEN 0 AND 10),
  political_risk SMALLINT NOT NULL DEFAULT 0 CHECK (political_risk BETWEEN 0 AND 10),
  communication_risk SMALLINT NOT NULL DEFAULT 0 CHECK (communication_risk BETWEEN 0 AND 10),
  legal_attention_level SMALLINT NOT NULL DEFAULT 0 CHECK (legal_attention_level BETWEEN 0 AND 10),
  urgency_score SMALLINT NOT NULL DEFAULT 0 CHECK (urgency_score BETWEEN 0 AND 10),
  ai_summary TEXT,
  ai_recommendation TEXT,
  recommended_action VARCHAR(50) NOT NULL DEFAULT 'monitorar',
  status VARCHAR(30) NOT NULL DEFAULT 'novo',
  raw_payload JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (campaign_id, source_url)
);

CREATE TABLE IF NOT EXISTS crisis_alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES campanhas(id) ON DELETE CASCADE,
  mention_id UUID REFERENCES reputation_mentions(id) ON DELETE SET NULL,
  alert_type VARCHAR(50) NOT NULL DEFAULT 'reputacao',
  severity VARCHAR(20) NOT NULL DEFAULT 'medio',
  title VARCHAR(300) NOT NULL,
  description TEXT,
  recommended_response TEXT,
  recommended_tone VARCHAR(50) NOT NULL DEFAULT 'preventivo',
  status VARCHAR(30) NOT NULL DEFAULT 'aberto',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS monitoring_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES campanhas(id) ON DELETE CASCADE,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  finished_at TIMESTAMPTZ,
  status VARCHAR(30) NOT NULL DEFAULT 'executando',
  terms_processed INT NOT NULL DEFAULT 0,
  mentions_found INT NOT NULL DEFAULT 0,
  mentions_inserted INT NOT NULL DEFAULT 0,
  duplicates_ignored INT NOT NULL DEFAULT 0,
  alerts_created INT NOT NULL DEFAULT 0,
  error_message TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'
);

CREATE INDEX IF NOT EXISTS idx_monitored_terms_campaign ON monitored_terms(campaign_id);
CREATE INDEX IF NOT EXISTS idx_reputation_mentions_campaign ON reputation_mentions(campaign_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_crisis_alerts_campaign ON crisis_alerts(campaign_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_monitoring_jobs_campaign ON monitoring_jobs(campaign_id, started_at DESC);

ALTER TABLE monitored_terms ENABLE ROW LEVEL SECURITY;
ALTER TABLE monitored_terms FORCE ROW LEVEL SECURITY;
ALTER TABLE reputation_mentions ENABLE ROW LEVEL SECURITY;
ALTER TABLE reputation_mentions FORCE ROW LEVEL SECURITY;
ALTER TABLE crisis_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE crisis_alerts FORCE ROW LEVEL SECURITY;
ALTER TABLE monitoring_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE monitoring_jobs FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "monitored_terms_read_own" ON monitored_terms;
DROP POLICY IF EXISTS "monitored_terms_mutate_own" ON monitored_terms;
DROP POLICY IF EXISTS "reputation_mentions_read_own" ON reputation_mentions;
DROP POLICY IF EXISTS "reputation_mentions_mutate_own" ON reputation_mentions;
DROP POLICY IF EXISTS "crisis_alerts_read_own" ON crisis_alerts;
DROP POLICY IF EXISTS "crisis_alerts_mutate_own" ON crisis_alerts;
DROP POLICY IF EXISTS "monitoring_jobs_read_own" ON monitoring_jobs;
DROP POLICY IF EXISTS "monitoring_jobs_mutate_own" ON monitoring_jobs;

CREATE POLICY "monitored_terms_read_own" ON monitored_terms
  FOR SELECT TO authenticated
  USING (user_has_campaign_access(campaign_id));
CREATE POLICY "monitored_terms_mutate_own" ON monitored_terms
  FOR ALL TO authenticated
  USING (user_campaign_role(campaign_id) IN ('admin', 'coordenador'))
  WITH CHECK (user_campaign_role(campaign_id) IN ('admin', 'coordenador'));

CREATE POLICY "reputation_mentions_read_own" ON reputation_mentions
  FOR SELECT TO authenticated
  USING (user_has_campaign_access(campaign_id));
CREATE POLICY "reputation_mentions_mutate_own" ON reputation_mentions
  FOR ALL TO authenticated
  USING (user_campaign_role(campaign_id) IN ('admin', 'coordenador', 'marketing'))
  WITH CHECK (user_campaign_role(campaign_id) IN ('admin', 'coordenador', 'marketing'));

CREATE POLICY "crisis_alerts_read_own" ON crisis_alerts
  FOR SELECT TO authenticated
  USING (user_has_campaign_access(campaign_id));
CREATE POLICY "crisis_alerts_mutate_own" ON crisis_alerts
  FOR ALL TO authenticated
  USING (user_campaign_role(campaign_id) IN ('admin', 'coordenador', 'marketing', 'juridico'))
  WITH CHECK (user_campaign_role(campaign_id) IN ('admin', 'coordenador', 'marketing', 'juridico'));

CREATE POLICY "monitoring_jobs_read_own" ON monitoring_jobs
  FOR SELECT TO authenticated
  USING (user_has_campaign_access(campaign_id));
CREATE POLICY "monitoring_jobs_mutate_own" ON monitoring_jobs
  FOR ALL TO authenticated
  USING (user_campaign_role(campaign_id) IN ('admin', 'coordenador'))
  WITH CHECK (user_campaign_role(campaign_id) IN ('admin', 'coordenador'));

REVOKE ALL ON monitored_terms, reputation_mentions, crisis_alerts, monitoring_jobs FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON monitored_terms, reputation_mentions, crisis_alerts, monitoring_jobs TO authenticated;

COMMIT;

SELECT
  'PASSO 02 INSTALADO' AS status,
  to_regclass('public.monitored_terms') AS monitored_terms,
  to_regclass('public.reputation_mentions') AS reputation_mentions,
  to_regclass('public.crisis_alerts') AS crisis_alerts,
  to_regclass('public.monitoring_jobs') AS monitoring_jobs;
