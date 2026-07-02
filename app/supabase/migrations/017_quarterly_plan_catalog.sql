-- Catalogo comercial do Radar Eleitoral.
-- Licencas de campanha sao trimestrais e validas por 90 dias.

CREATE TABLE IF NOT EXISTS plan_catalog (
  code TEXT PRIMARY KEY,
  product TEXT NOT NULL DEFAULT 'radar_eleitoral',
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  amount_cents INTEGER NOT NULL CHECK (amount_cents >= 0),
  billing_period TEXT NOT NULL
    CHECK (billing_period IN ('one_time', 'quarterly', 'custom')),
  duration_days INTEGER,
  limits JSONB NOT NULL DEFAULT '{}'::jsonb,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO plan_catalog (
  code,
  name,
  description,
  amount_cents,
  billing_period,
  duration_days,
  limits,
  display_order
)
VALUES
  (
    'diagnostico_express',
    'Diagnostico Express',
    'Leitura estrategica inicial do Radar Eleitoral.',
    99700,
    'one_time',
    14,
    '{
      "users": 1,
      "campaigns": 1,
      "municipalities": 3,
      "reports": 1,
      "ai_requests": 20,
      "news_scans": 3,
      "score_recalculations": 10
    }'::jsonb,
    10
  ),
  (
    'radar_starter',
    'Radar Starter Trimestral',
    'Licenca de 90 dias para campanhas enxutas.',
    449700,
    'quarterly',
    90,
    '{
      "users": 3,
      "campaigns": 1,
      "municipalities": 15,
      "reports": 12,
      "ai_requests": 300,
      "news_scans": 30,
      "score_recalculations": 200
    }'::jsonb,
    20
  ),
  (
    'radar_campanha',
    'Radar Campanha Trimestral',
    'Licenca de 90 dias para operacoes eleitorais profissionais.',
    899700,
    'quarterly',
    90,
    '{
      "users": 8,
      "campaigns": 1,
      "municipalities": 75,
      "reports": 36,
      "ai_requests": 1200,
      "news_scans": 90,
      "score_recalculations": 800
    }'::jsonb,
    30
  ),
  (
    'war_room',
    'Radar War Room Trimestral',
    'Licenca de 90 dias para sala de guerra e monitoramento intensivo.',
    1499700,
    'quarterly',
    90,
    '{
      "users": 15,
      "campaigns": 2,
      "municipalities": 200,
      "reports": 90,
      "ai_requests": 3000,
      "news_scans": 270,
      "score_recalculations": 2000
    }'::jsonb,
    40
  )
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  amount_cents = EXCLUDED.amount_cents,
  billing_period = EXCLUDED.billing_period,
  duration_days = EXCLUDED.duration_days,
  limits = EXCLUDED.limits,
  active = TRUE,
  display_order = EXCLUDED.display_order,
  updated_at = NOW();

ALTER TABLE payment_orders
  ADD COLUMN IF NOT EXISTS billing_period TEXT,
  ADD COLUMN IF NOT EXISTS duration_days INTEGER,
  ADD COLUMN IF NOT EXISTS plan_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE payment_entitlements
  ADD COLUMN IF NOT EXISTS limits JSONB NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE account_plans
  DROP CONSTRAINT IF EXISTS account_plans_plan_code_check;

ALTER TABLE account_plans
  ADD COLUMN IF NOT EXISTS license_starts_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS license_ends_at TIMESTAMPTZ,
  ADD CONSTRAINT account_plans_plan_code_check
    CHECK (plan_code IN (
      'starter',
      'pro',
      'enterprise',
      'diagnostico_express',
      'radar_starter',
      'radar_campanha',
      'war_room'
    ));

ALTER TABLE plan_catalog ENABLE ROW LEVEL SECURITY;
ALTER TABLE plan_catalog FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "plan_catalog_public_read" ON plan_catalog;
CREATE POLICY "plan_catalog_public_read" ON plan_catalog
  FOR SELECT
  USING (active = TRUE);

GRANT SELECT ON plan_catalog TO anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON plan_catalog FROM anon, authenticated;
