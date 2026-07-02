-- Security hardening: execute after the core schema and SUPABASE_RLS_POLICIES_RADAR.sql.

-- Prevent SECURITY DEFINER functions from resolving attacker-controlled objects.
ALTER FUNCTION user_has_campaign_access(UUID) SET search_path = public, pg_temp;
ALTER FUNCTION user_campaign_role(UUID) SET search_path = public, pg_temp;
ALTER FUNCTION get_campaign_product(UUID) SET search_path = public, pg_temp;
ALTER FUNCTION assert_campaign_product(UUID, product_type) SET search_path = public, pg_temp;

-- Tables containing tenant or operational data must always enforce RLS.
ALTER TABLE campanhas FORCE ROW LEVEL SECURITY;
ALTER TABLE candidato_perfil FORCE ROW LEVEL SECURITY;
ALTER TABLE campanha_territorios FORCE ROW LEVEL SECURITY;
ALTER TABLE scores_territoriais FORCE ROW LEVEL SECURITY;
ALTER TABLE recomendacoes FORCE ROW LEVEL SECURITY;
ALTER TABLE relatorios FORCE ROW LEVEL SECURITY;
ALTER TABLE campaign_members FORCE ROW LEVEL SECURITY;
ALTER TABLE social_profiles FORCE ROW LEVEL SECURITY;
ALTER TABLE competitors FORCE ROW LEVEL SECURITY;
ALTER TABLE narratives FORCE ROW LEVEL SECURITY;
ALTER TABLE crisis_alerts FORCE ROW LEVEL SECURITY;
ALTER TABLE crisis_responses FORCE ROW LEVEL SECURITY;
ALTER TABLE monitored_terms FORCE ROW LEVEL SECURITY;
ALTER TABLE reputation_mentions FORCE ROW LEVEL SECURITY;
ALTER TABLE monitoring_jobs FORCE ROW LEVEL SECURITY;
ALTER TABLE library_assets FORCE ROW LEVEL SECURITY;
ALTER TABLE compliance_reviews FORCE ROW LEVEL SECURITY;
ALTER TABLE audit_logs FORCE ROW LEVEL SECURITY;
ALTER TABLE data_quality_logs FORCE ROW LEVEL SECURITY;
ALTER TABLE onboarding_respostas ENABLE ROW LEVEL SECURITY;
ALTER TABLE onboarding_respostas FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "onboarding_select" ON onboarding_respostas;
DROP POLICY IF EXISTS "onboarding_mutate" ON onboarding_respostas;
CREATE POLICY "onboarding_select" ON onboarding_respostas
  FOR SELECT USING (user_has_campaign_access(campanha_id));
CREATE POLICY "onboarding_mutate" ON onboarding_respostas
  FOR ALL
  USING (user_campaign_role(campanha_id) IN ('admin', 'coordenador'))
  WITH CHECK (user_campaign_role(campanha_id) IN ('admin', 'coordenador'));

-- Operational source configuration can contain credentials and must not be public.
ALTER TABLE data_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE data_sources FORCE ROW LEVEL SECURITY;

-- Ensure mutated rows cannot be moved to another campaign.
DROP POLICY IF EXISTS "sp_mutate" ON social_profiles;
CREATE POLICY "sp_mutate" ON social_profiles
  FOR ALL
  USING (user_campaign_role(campanha_id) IN ('admin', 'coordenador', 'marketing'))
  WITH CHECK (user_campaign_role(campanha_id) IN ('admin', 'coordenador', 'marketing'));

DROP POLICY IF EXISTS "terr_mutate" ON campanha_territorios;
CREATE POLICY "terr_mutate" ON campanha_territorios
  FOR ALL
  USING (user_campaign_role(campanha_id) IN ('admin', 'coordenador'))
  WITH CHECK (user_campaign_role(campanha_id) IN ('admin', 'coordenador'));

DROP POLICY IF EXISTS "recom_mutate" ON recomendacoes;
CREATE POLICY "recom_mutate" ON recomendacoes
  FOR ALL
  USING (user_campaign_role(campanha_id) IN ('admin', 'coordenador'))
  WITH CHECK (user_campaign_role(campanha_id) IN ('admin', 'coordenador'));

REVOKE ALL ON data_sources FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON audit_logs FROM anon, authenticated;
