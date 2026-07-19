-- P0: reconcilia no Git o hardening que pode ja existir em producao desde 17/07.
-- Se security_invoker ja estiver ativo, estes ALTER VIEW sao no-op.
-- Revisar separadamente se anon ainda possui SELECT; grants nao fazem parte deste fix.

alter view public.vw_territorio_abandonado set (security_invoker = true);
alter view public.vw_eficiencia_agenda set (security_invoker = true);
alter view public.vw_cobertura_lideranca set (security_invoker = true);

