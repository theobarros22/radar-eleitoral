-- PASSO 05 - CONSOLE MESTRE DA PLATAFORMA
BEGIN;

CREATE TABLE IF NOT EXISTS platform_admins (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'superadmin'
    CHECK (role IN ('superadmin', 'financeiro', 'suporte', 'auditor')),
  ativo BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE platform_admins ENABLE ROW LEVEL SECURITY;
ALTER TABLE platform_admins FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "platform_admins_read_own" ON platform_admins;
CREATE POLICY "platform_admins_read_own" ON platform_admins
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() AND ativo = TRUE);

REVOKE INSERT, UPDATE, DELETE ON platform_admins FROM anon, authenticated;
GRANT SELECT ON platform_admins TO authenticated;

CREATE OR REPLACE FUNCTION is_platform_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM platform_admins
    WHERE user_id = auth.uid() AND ativo = TRUE
  );
$$;

REVOKE ALL ON FUNCTION is_platform_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION is_platform_admin() TO authenticated;

COMMIT;

-- Depois de criar seu usuario no Authentication, promova-o manualmente:
-- INSERT INTO platform_admins (user_id, role)
-- SELECT id, 'superadmin' FROM auth.users WHERE email = 'SEU_EMAIL'
-- ON CONFLICT (user_id) DO UPDATE SET role = 'superadmin', ativo = TRUE;

SELECT 'PASSO 05 INSTALADO' AS status, to_regclass('public.platform_admins') AS platform_admins;
