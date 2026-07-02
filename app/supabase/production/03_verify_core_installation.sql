-- PASSO 03 — VERIFICAÇÃO FINAL DO NÚCLEO INSTALADO
-- Somente leitura.

WITH objetos(nome, tipo) AS (
  VALUES
    ('campaign_members', 'TABELA'),
    ('audit_logs', 'TABELA'),
    ('access_keys', 'TABELA'),
    ('access_activation_attempts', 'TABELA'),
    ('account_plans', 'TABELA'),
    ('account_usage_monthly', 'TABELA'),
    ('account_usage_alerts', 'TABELA'),
    ('monitored_terms', 'TABELA'),
    ('reputation_mentions', 'TABELA'),
    ('crisis_alerts', 'TABELA'),
    ('monitoring_jobs', 'TABELA'),
    ('user_has_campaign_access', 'FUNCAO'),
    ('user_campaign_role', 'FUNCAO'),
    ('consume_campaign_usage', 'FUNCAO'),
    ('get_campaign_usage', 'FUNCAO')
)
SELECT
  tipo,
  nome,
  CASE
    WHEN tipo = 'TABELA' AND to_regclass('public.' || nome) IS NOT NULL THEN 'OK'
    WHEN tipo = 'FUNCAO' AND EXISTS (
      SELECT 1 FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace
      WHERE n.nspname = 'public' AND p.proname = objetos.nome
    ) THEN 'OK'
    ELSE 'FALTANDO'
  END AS status
FROM objetos
ORDER BY tipo, nome;

SELECT
  c.relname AS tabela,
  c.relrowsecurity AS rls_ativo,
  c.relforcerowsecurity AS rls_forcado,
  COUNT(p.policyname) AS total_policies
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
LEFT JOIN pg_policies p
  ON p.schemaname = n.nspname AND p.tablename = c.relname
WHERE n.nspname = 'public'
  AND c.relname IN (
    'campaign_members',
    'audit_logs',
    'access_keys',
    'access_activation_attempts',
    'account_plans',
    'account_usage_monthly',
    'account_usage_alerts',
    'monitored_terms',
    'reputation_mentions',
    'crisis_alerts',
    'monitoring_jobs'
  )
GROUP BY c.relname, c.relrowsecurity, c.relforcerowsecurity
ORDER BY c.relname;
