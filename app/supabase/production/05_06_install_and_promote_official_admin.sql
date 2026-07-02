-- INSTALADOR UNICO - CONSOLE MESTRE + ADMINISTRADOR OFICIAL
BEGIN;

CREATE TABLE IF NOT EXISTS public.platform_admins (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'superadmin'
    CHECK (role IN ('superadmin', 'financeiro', 'suporte', 'auditor')),
  ativo BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.platform_admins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_admins FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "platform_admins_read_own" ON public.platform_admins;
CREATE POLICY "platform_admins_read_own" ON public.platform_admins
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() AND ativo = TRUE);

REVOKE INSERT, UPDATE, DELETE ON public.platform_admins FROM anon, authenticated;
GRANT SELECT ON public.platform_admins TO authenticated;

CREATE OR REPLACE FUNCTION public.is_platform_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.platform_admins
    WHERE user_id = auth.uid()
      AND ativo = TRUE
  );
$$;

REVOKE ALL ON FUNCTION public.is_platform_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_platform_admin() TO authenticated;

DO $$
DECLARE
  v_user_id UUID;
BEGIN
  SELECT id INTO v_user_id
  FROM auth.users
  WHERE lower(email) = lower('contato@sinalverde.ia.br')
  LIMIT 1;

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION
      'Crie primeiro o usuario contato@sinalverde.ia.br em Authentication > Users.';
  END IF;

  INSERT INTO public.platform_admins (user_id, role, ativo)
  VALUES (v_user_id, 'superadmin', TRUE)
  ON CONFLICT (user_id)
  DO UPDATE SET role = 'superadmin', ativo = TRUE;
END $$;

COMMIT;

SELECT
  'CONSOLE MESTRE INSTALADO' AS status,
  u.email,
  p.role,
  p.ativo
FROM public.platform_admins p
JOIN auth.users u ON u.id = p.user_id
WHERE lower(u.email) = lower('contato@sinalverde.ia.br');
