-- PASSO 06 - PROMOVER O ADMINISTRADOR OFICIAL
-- A senha deve ser criada exclusivamente pelo Supabase Authentication.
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

SELECT
  u.email,
  p.role,
  p.ativo
FROM public.platform_admins p
JOIN auth.users u ON u.id = p.user_id
WHERE lower(u.email) = lower('contato@sinalverde.ia.br');
