-- Controle de consumo por conta.
-- Protege margem operacional antes de ampliar a base de clientes.

CREATE TABLE IF NOT EXISTS account_plans (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  plan_code TEXT NOT NULL DEFAULT 'starter'
    CHECK (plan_code IN ('starter', 'pro', 'enterprise')),
  limits JSONB NOT NULL DEFAULT '{
    "ai_requests": 500,
    "news_scans": 30,
    "reports": 100,
    "score_recalculations": 200
  }'::jsonb,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS account_usage_monthly (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  period DATE NOT NULL,
  metric TEXT NOT NULL,
  used INTEGER NOT NULL DEFAULT 0 CHECK (used >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, period, metric)
);

CREATE INDEX IF NOT EXISTS idx_account_usage_period
  ON account_usage_monthly(period, metric);

CREATE TABLE IF NOT EXISTS account_usage_alerts (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  period DATE NOT NULL,
  metric TEXT NOT NULL,
  threshold INTEGER NOT NULL CHECK (threshold IN (70, 90, 100)),
  used INTEGER NOT NULL,
  limit_value INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, period, metric, threshold)
);

ALTER TABLE account_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE account_plans FORCE ROW LEVEL SECURITY;
ALTER TABLE account_usage_monthly ENABLE ROW LEVEL SECURITY;
ALTER TABLE account_usage_monthly FORCE ROW LEVEL SECURITY;
ALTER TABLE account_usage_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE account_usage_alerts FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "account_plans_read_own" ON account_plans;
CREATE POLICY "account_plans_read_own" ON account_plans
  FOR SELECT USING (user_id = auth.uid());

DROP POLICY IF EXISTS "account_usage_read_own" ON account_usage_monthly;
CREATE POLICY "account_usage_read_own" ON account_usage_monthly
  FOR SELECT USING (user_id = auth.uid());

DROP POLICY IF EXISTS "account_usage_alerts_read_own" ON account_usage_alerts;
CREATE POLICY "account_usage_alerts_read_own" ON account_usage_alerts
  FOR SELECT USING (user_id = auth.uid());

REVOKE INSERT, UPDATE, DELETE ON account_plans, account_usage_monthly, account_usage_alerts
  FROM anon, authenticated;
GRANT SELECT ON account_plans, account_usage_monthly, account_usage_alerts TO authenticated;

CREATE OR REPLACE FUNCTION consume_campaign_usage(
  p_campaign_id UUID,
  p_metric TEXT,
  p_amount INTEGER DEFAULT 1
)
RETURNS TABLE (
  allowed BOOLEAN,
  used INTEGER,
  limit_value INTEGER,
  remaining INTEGER,
  plan_code TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_owner UUID;
  v_period DATE := date_trunc('month', CURRENT_DATE)::DATE;
  v_plan TEXT;
  v_limits JSONB;
  v_limit INTEGER;
  v_used INTEGER;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Usuario nao autenticado';
  END IF;

  IF p_amount < 1 OR p_amount > 1000 THEN
    RAISE EXCEPTION 'Quantidade de consumo invalida';
  END IF;

  IF NOT user_has_campaign_access(p_campaign_id) THEN
    RAISE EXCEPTION 'Campanha nao encontrada ou sem acesso';
  END IF;

  SELECT user_id INTO v_owner FROM campanhas WHERE id = p_campaign_id;

  INSERT INTO account_plans (user_id)
  VALUES (v_owner)
  ON CONFLICT (user_id) DO NOTHING;

  SELECT ap.plan_code, ap.limits
  INTO v_plan, v_limits
  FROM account_plans ap
  WHERE ap.user_id = v_owner AND ap.active = TRUE;

  IF v_plan IS NULL THEN
    RETURN QUERY SELECT FALSE, 0, 0, 0, 'inactive'::TEXT;
    RETURN;
  END IF;

  v_limit := COALESCE((v_limits ->> p_metric)::INTEGER, 0);

  INSERT INTO account_usage_monthly (user_id, period, metric, used)
  VALUES (v_owner, v_period, p_metric, 0)
  ON CONFLICT (user_id, period, metric) DO NOTHING;

  SELECT aum.used INTO v_used
  FROM account_usage_monthly aum
  WHERE aum.user_id = v_owner
    AND aum.period = v_period
    AND aum.metric = p_metric
  FOR UPDATE;

  IF v_limit <= 0 OR v_used + p_amount > v_limit THEN
    RETURN QUERY SELECT FALSE, v_used, v_limit, GREATEST(v_limit - v_used, 0), v_plan;
    RETURN;
  END IF;

  UPDATE account_usage_monthly
  SET used = account_usage_monthly.used + p_amount,
      updated_at = NOW()
  WHERE user_id = v_owner AND period = v_period AND metric = p_metric
  RETURNING account_usage_monthly.used INTO v_used;

  IF v_used * 100 >= v_limit * 70 THEN
    INSERT INTO account_usage_alerts (user_id, period, metric, threshold, used, limit_value)
    VALUES (v_owner, v_period, p_metric, 70, v_used, v_limit)
    ON CONFLICT (user_id, period, metric, threshold) DO NOTHING;
  END IF;

  IF v_used * 100 >= v_limit * 90 THEN
    INSERT INTO account_usage_alerts (user_id, period, metric, threshold, used, limit_value)
    VALUES (v_owner, v_period, p_metric, 90, v_used, v_limit)
    ON CONFLICT (user_id, period, metric, threshold) DO NOTHING;
  END IF;

  IF v_used >= v_limit THEN
    INSERT INTO account_usage_alerts (user_id, period, metric, threshold, used, limit_value)
    VALUES (v_owner, v_period, p_metric, 100, v_used, v_limit)
    ON CONFLICT (user_id, period, metric, threshold) DO NOTHING;
  END IF;

  RETURN QUERY SELECT TRUE, v_used, v_limit, GREATEST(v_limit - v_used, 0), v_plan;
END;
$$;

CREATE OR REPLACE FUNCTION get_campaign_usage(p_campaign_id UUID)
RETURNS TABLE (
  metric TEXT,
  used INTEGER,
  limit_value INTEGER,
  remaining INTEGER,
  usage_percent NUMERIC,
  plan_code TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
DECLARE
  v_owner UUID;
  v_period DATE := date_trunc('month', CURRENT_DATE)::DATE;
  v_plan TEXT;
  v_limits JSONB;
BEGIN
  IF NOT user_has_campaign_access(p_campaign_id) THEN
    RAISE EXCEPTION 'Campanha nao encontrada ou sem acesso';
  END IF;

  SELECT user_id INTO v_owner FROM campanhas WHERE id = p_campaign_id;
  SELECT ap.plan_code, ap.limits INTO v_plan, v_limits
  FROM account_plans ap WHERE ap.user_id = v_owner AND ap.active = TRUE;

  v_plan := COALESCE(v_plan, 'starter');
  v_limits := COALESCE(v_limits, '{
    "ai_requests": 500,
    "news_scans": 30,
    "reports": 100,
    "score_recalculations": 200
  }'::jsonb);

  RETURN QUERY
  SELECT
    entry.key,
    COALESCE(usage.used, 0),
    entry.value::INTEGER,
    GREATEST(entry.value::INTEGER - COALESCE(usage.used, 0), 0),
    ROUND((COALESCE(usage.used, 0)::NUMERIC / NULLIF(entry.value::INTEGER, 0)) * 100, 1),
    v_plan
  FROM jsonb_each_text(v_limits) entry
  LEFT JOIN account_usage_monthly usage
    ON usage.user_id = v_owner
   AND usage.period = v_period
   AND usage.metric = entry.key
  ORDER BY entry.key;
END;
$$;

REVOKE ALL ON FUNCTION consume_campaign_usage(UUID, TEXT, INTEGER) FROM PUBLIC;
REVOKE ALL ON FUNCTION get_campaign_usage(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION consume_campaign_usage(UUID, TEXT, INTEGER) TO authenticated;
GRANT EXECUTE ON FUNCTION get_campaign_usage(UUID) TO authenticated;
