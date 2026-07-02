-- RADAR ELEITORAL — PRE-FLIGHT DE PRODUÇÃO (SOMENTE LEITURA)
-- Execute no SQL Editor do Supabase antes das migrations finais.

WITH required_tables(name) AS (
  VALUES
    ('campanhas'),
    ('campaign_members'),
    ('audit_logs'),
    ('scores_territoriais'),
    ('inteligencia_territorial'),
    ('account_plans'),
    ('account_usage_monthly'),
    ('access_keys'),
    ('monitored_terms'),
    ('reputation_mentions'),
    ('crisis_alerts'),
    ('monitoring_jobs')
)
SELECT
  name AS objeto,
  CASE WHEN to_regclass('public.' || name) IS NULL THEN 'FALTANDO' ELSE 'OK' END AS status
FROM required_tables
ORDER BY status DESC, objeto;

WITH required_functions(name) AS (
  VALUES
    ('user_has_campaign_access'),
    ('user_campaign_role'),
    ('consume_campaign_usage'),
    ('get_campaign_usage'),
    ('fn_zonas_com_votacao')
)
SELECT
  name AS funcao,
  CASE
    WHEN EXISTS (
      SELECT 1 FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace
      WHERE n.nspname = 'public' AND p.proname = name
    ) THEN 'OK'
    ELSE 'FALTANDO'
  END AS status
FROM required_functions
ORDER BY status DESC, funcao;

SELECT
  n.nspname AS schemaname,
  c.relname AS tablename,
  c.relrowsecurity AS rls_ativo,
  c.relforcerowsecurity AS rls_forcado
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relkind IN ('r', 'p')
  AND c.relname IN (
    'campanhas',
    'campaign_members',
    'audit_logs',
    'scores_territoriais',
    'inteligencia_territorial',
    'account_plans',
    'account_usage_monthly',
    'access_keys',
    'monitored_terms',
    'reputation_mentions',
    'crisis_alerts',
    'monitoring_jobs'
  )
ORDER BY c.relname;

SELECT
  tablename,
  policyname,
  cmd,
  roles
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename IN (
    'campanhas',
    'campaign_members',
    'audit_logs',
    'scores_territoriais',
    'inteligencia_territorial',
    'account_plans',
    'account_usage_monthly',
    'access_keys',
    'monitored_terms',
    'reputation_mentions',
    'crisis_alerts',
    'monitoring_jobs'
  )
ORDER BY tablename, policyname;
