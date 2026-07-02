-- Corrige isolamento multi-tenant do monitor reputacional.
-- Executar após 014_reputation_monitor_english.sql.

ALTER TABLE monitored_terms FORCE ROW LEVEL SECURITY;
ALTER TABLE reputation_mentions FORCE ROW LEVEL SECURITY;
ALTER TABLE crisis_alerts FORCE ROW LEVEL SECURITY;
ALTER TABLE monitoring_jobs FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow authenticated campaign members read on monitored_terms" ON monitored_terms;
DROP POLICY IF EXISTS "Allow authenticated campaign members write on monitored_terms" ON monitored_terms;
DROP POLICY IF EXISTS "Allow authenticated campaign members read on reputation_mentions" ON reputation_mentions;
DROP POLICY IF EXISTS "Allow authenticated campaign members write on reputation_mentions" ON reputation_mentions;
DROP POLICY IF EXISTS "Allow authenticated campaign members read on crisis_alerts" ON crisis_alerts;
DROP POLICY IF EXISTS "Allow authenticated campaign members write on crisis_alerts" ON crisis_alerts;
DROP POLICY IF EXISTS "Allow authenticated campaign members read on monitoring_jobs" ON monitoring_jobs;
DROP POLICY IF EXISTS "Allow authenticated campaign members write on monitoring_jobs" ON monitoring_jobs;

CREATE POLICY "monitored_terms_read_own"
  ON monitored_terms FOR SELECT TO authenticated
  USING (user_has_campaign_access(campaign_id));
CREATE POLICY "monitored_terms_mutate_own"
  ON monitored_terms FOR ALL TO authenticated
  USING (user_campaign_role(campaign_id) IN ('admin', 'coordenador'))
  WITH CHECK (user_campaign_role(campaign_id) IN ('admin', 'coordenador'));

CREATE POLICY "reputation_mentions_read_own"
  ON reputation_mentions FOR SELECT TO authenticated
  USING (user_has_campaign_access(campaign_id));
CREATE POLICY "reputation_mentions_mutate_own"
  ON reputation_mentions FOR ALL TO authenticated
  USING (user_campaign_role(campaign_id) IN ('admin', 'coordenador', 'marketing'))
  WITH CHECK (user_campaign_role(campaign_id) IN ('admin', 'coordenador', 'marketing'));

CREATE POLICY "crisis_alerts_read_own"
  ON crisis_alerts FOR SELECT TO authenticated
  USING (user_has_campaign_access(campaign_id));
CREATE POLICY "crisis_alerts_mutate_own"
  ON crisis_alerts FOR ALL TO authenticated
  USING (user_campaign_role(campaign_id) IN ('admin', 'coordenador', 'marketing', 'juridico'))
  WITH CHECK (user_campaign_role(campaign_id) IN ('admin', 'coordenador', 'marketing', 'juridico'));

CREATE POLICY "monitoring_jobs_read_own"
  ON monitoring_jobs FOR SELECT TO authenticated
  USING (user_has_campaign_access(campaign_id));
CREATE POLICY "monitoring_jobs_mutate_own"
  ON monitoring_jobs FOR ALL TO authenticated
  USING (user_campaign_role(campaign_id) IN ('admin', 'coordenador'))
  WITH CHECK (user_campaign_role(campaign_id) IN ('admin', 'coordenador'));

REVOKE ALL ON monitored_terms, reputation_mentions, crisis_alerts, monitoring_jobs FROM anon;
