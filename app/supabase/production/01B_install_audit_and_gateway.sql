-- PASSO 01B — AUDITORIA E PORTAL DE ACESSO
BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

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
    (campanha_id IS NULL AND user_id = auth.uid())
    OR (campanha_id IS NOT NULL AND user_campaign_role(campanha_id) = 'admin')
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

COMMIT;

SELECT
  'PASSO 01B INSTALADO' AS status,
  to_regclass('public.audit_logs') AS audit_logs,
  to_regclass('public.access_keys') AS access_keys,
  to_regclass('public.access_activation_attempts') AS activation_attempts;
