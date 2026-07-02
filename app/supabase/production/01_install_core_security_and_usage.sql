-- RADAR ELEITORAL — INSTALAÇÃO DO NÚCLEO DE PRODUÇÃO
-- Cria somente objetos ausentes. Não apaga dados existentes.

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS campaign_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campanha_id UUID NOT NULL REFERENCES campanhas(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'leitura'
    CHECK (role IN ('admin', 'coordenador', 'juridico', 'marketing', 'trafego', 'equipe_rua', 'leitura', 'partido')),
  nome_exibicao TEXT,
  email TEXT,
  ativo BOOLEAN NOT NULL DEFAULT TRUE,
  convidado_por UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (campanha_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_campaign_members_user ON campaign_members(user_id);
CREATE INDEX IF NOT EXISTS idx_campaign_members_campanha ON campaign_members(campanha_id);

ALTER TABLE campaign_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE campaign_members FORCE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION user_has_campaign_access(p_campanha_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM campanhas
    WHERE id = p_campanha_id AND user_id = auth.uid()
  ) OR EXISTS (
    SELECT 1 FROM campaign_members
    WHERE campanha_id = p_campanha_id
      AND user_id = auth.uid()
      AND ativo = TRUE
  );
$$;

CREATE OR REPLACE FUNCTION user_campaign_role(p_campanha_id UUID)
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT CASE
    WHEN EXISTS (
      SELECT 1 FROM campanhas
      WHERE id = p_campanha_id AND user_id = auth.uid()
    ) THEN 'admin'
    ELSE COALESCE((
      SELECT role FROM campaign_members
      WHERE campanha_id = p_campanha_id
        AND user_id = auth.uid()
        AND ativo = TRUE
      LIMIT 1
    ), 'leitura')
  END;
$$;

DROP POLICY IF EXISTS "campaign_members_read" ON campaign_members;
DROP POLICY IF EXISTS "campaign_members_manage" ON campaign_members;
CREATE POLICY "campaign_members_read" ON campaign_members
  FOR SELECT TO authenticated
  USING (user_has_campaign_access(campanha_id));
CREATE POLICY "campaign_members_manage" ON campaign_members
  FOR ALL TO authenticated
  USING (user_campaign_role(campanha_id) = 'admin')
  WITH CHECK (user_campaign_role(campanha_id) = 'admin');

ALTER TABLE campanhas ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "campaigns_member_read" ON campanhas;
CREATE POLICY "campaigns_member_read" ON campanhas
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM campaign_members
      WHERE campanha_id = campanhas.id
        AND user_id = auth.uid()
        AND ativo = TRUE
    )
  );

CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id),
  campanha_id UUID REFERENCES campanhas(id) ON DELETE SET NULL,
  acao TEXT NOT NULL,
  tabela TEXT,
  registro_id UUID,
  dados_anteriores JSONB,
  dados_novos JSONB,
  ip TEXT,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_campanha ON audit_logs(campanha_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_user ON audit_logs(user_id, created_at DESC);
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "audit_logs_admin_read" ON audit_logs;
CREATE POLICY "audit_logs_admin_read" ON audit_logs
  FOR SELECT TO authenticated
  USING (
    campanha_id IS NULL AND user_id = auth.uid()
    OR campanha_id IS NOT NULL AND user_campaign_role(campanha_id) = 'admin'
  );
REVOKE INSERT, UPDATE, DELETE ON audit_logs FROM anon, authenticated;

CREATE TABLE IF NOT EXISTS access_keys (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code_hash TEXT NOT NULL UNIQUE,
  email TEXT,
  product TEXT NOT NULL DEFAULT 'radar_eleitoral',
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '7 days'),
  used_at TIMESTAMPTZ,
  used_by UUID REFERENCES auth.users(id),
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_access_keys_valid
  ON access_keys(code_hash, expires_at)
  WHERE used_at IS NULL;

CREATE TABLE IF NOT EXISTS access_activation_attempts (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ip TEXT,
  email TEXT,
  success BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_activation_attempts_ip
  ON access_activation_attempts(ip, created_at DESC);

ALTER TABLE access_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE access_keys FORCE ROW LEVEL SECURITY;
ALTER TABLE access_activation_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE access_activation_attempts FORCE ROW LEVEL SECURITY;
REVOKE ALL ON access_keys, access_activation_attempts FROM anon, authenticated;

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

CREATE INDEX IF NOT EXISTS idx_account_usage_period ON account_usage_monthly(period, metric);

ALTER TABLE account_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE account_plans FORCE ROW LEVEL SECURITY;
ALTER TABLE account_usage_monthly ENABLE ROW LEVEL SECURITY;
ALTER TABLE account_usage_monthly FORCE ROW LEVEL SECURITY;
ALTER TABLE account_usage_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE account_usage_alerts FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "account_plans_read_own" ON account_plans;
CREATE POLICY "account_plans_read_own" ON account_plans
  FOR SELECT TO authenticated USING (user_id = auth.uid());
DROP POLICY IF EXISTS "account_usage_read_own" ON account_usage_monthly;
CREATE POLICY "account_usage_read_own" ON account_usage_monthly
  FOR SELECT TO authenticated USING (user_id = auth.uid());
DROP POLICY IF EXISTS "account_usage_alerts_read_own" ON account_usage_alerts;
CREATE POLICY "account_usage_alerts_read_own" ON account_usage_alerts
  FOR SELECT TO authenticated USING (user_id = auth.uid());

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
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Usuario nao autenticado'; END IF;
  IF p_amount < 1 OR p_amount > 1000 THEN RAISE EXCEPTION 'Quantidade invalida'; END IF;
  IF NOT user_has_campaign_access(p_campaign_id) THEN RAISE EXCEPTION 'Sem acesso'; END IF;

  SELECT user_id INTO v_owner FROM campanhas WHERE id = p_campaign_id;
  INSERT INTO account_plans (user_id) VALUES (v_owner) ON CONFLICT (user_id) DO NOTHING;
  SELECT ap.plan_code, ap.limits INTO v_plan, v_limits
  FROM account_plans ap WHERE ap.user_id = v_owner AND ap.active = TRUE;

  IF v_plan IS NULL THEN
    RETURN QUERY SELECT FALSE, 0, 0, 0, 'inactive'::TEXT;
    RETURN;
  END IF;

  v_limit := COALESCE((v_limits ->> p_metric)::INTEGER, 0);
  INSERT INTO account_usage_monthly (user_id, period, metric, used)
  VALUES (v_owner, v_period, p_metric, 0)
  ON CONFLICT (user_id, period, metric) DO NOTHING;

  SELECT a.used INTO v_used FROM account_usage_monthly a
  WHERE a.user_id = v_owner AND a.period = v_period AND a.metric = p_metric
  FOR UPDATE;

  IF v_limit <= 0 OR v_used + p_amount > v_limit THEN
    RETURN QUERY SELECT FALSE, v_used, v_limit, GREATEST(v_limit - v_used, 0), v_plan;
    RETURN;
  END IF;

  UPDATE account_usage_monthly
  SET used = account_usage_monthly.used + p_amount, updated_at = NOW()
  WHERE user_id = v_owner AND period = v_period AND metric = p_metric
  RETURNING account_usage_monthly.used INTO v_used;

  INSERT INTO account_usage_alerts (user_id, period, metric, threshold, used, limit_value)
  SELECT v_owner, v_period, p_metric, threshold, v_used, v_limit
  FROM (VALUES (70), (90), (100)) AS thresholds(threshold)
  WHERE v_used * 100 >= v_limit * threshold
  ON CONFLICT (user_id, period, metric, threshold) DO NOTHING;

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
  IF NOT user_has_campaign_access(p_campaign_id) THEN RAISE EXCEPTION 'Sem acesso'; END IF;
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
  SELECT e.key, COALESCE(u.used, 0), e.value::INTEGER,
    GREATEST(e.value::INTEGER - COALESCE(u.used, 0), 0),
    ROUND((COALESCE(u.used, 0)::NUMERIC / NULLIF(e.value::INTEGER, 0)) * 100, 1),
    v_plan
  FROM jsonb_each_text(v_limits) e
  LEFT JOIN account_usage_monthly u
    ON u.user_id = v_owner AND u.period = v_period AND u.metric = e.key
  ORDER BY e.key;
END;
$$;

REVOKE ALL ON FUNCTION consume_campaign_usage(UUID, TEXT, INTEGER) FROM PUBLIC;
REVOKE ALL ON FUNCTION get_campaign_usage(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION consume_campaign_usage(UUID, TEXT, INTEGER) TO authenticated;
GRANT EXECUTE ON FUNCTION get_campaign_usage(UUID) TO authenticated;

COMMIT;

-- Resultado esperado: uma linha com status INSTALADO.
SELECT 'INSTALADO' AS status,
  to_regclass('public.campaign_members') AS campaign_members,
  to_regclass('public.audit_logs') AS audit_logs,
  to_regclass('public.access_keys') AS access_keys,
  to_regclass('public.account_plans') AS account_plans,
  EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'user_has_campaign_access') AS helper_acesso,
  EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'consume_campaign_usage') AS helper_consumo;
