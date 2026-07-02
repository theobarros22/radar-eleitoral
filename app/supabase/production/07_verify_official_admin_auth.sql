-- DIAGNOSTICO SEGURO DO ADMINISTRADOR OFICIAL
-- Nao exibe nem altera senha.
SELECT
  u.email,
  u.email_confirmed_at IS NOT NULL AS email_confirmado,
  u.banned_until,
  u.last_sign_in_at,
  p.role,
  p.ativo AS admin_ativo
FROM auth.users u
LEFT JOIN public.platform_admins p ON p.user_id = u.id
WHERE lower(u.email) = lower('contato@sinalverde.ia.br');
