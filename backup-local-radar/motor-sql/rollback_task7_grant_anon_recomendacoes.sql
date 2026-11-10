-- ROLLBACK do Task 7 (2026-09-24): reverte o REVOKE de SELECT direto de anon
-- sobre a tabela public.recomendacoes, caso a mudanca precise ser desfeita.
-- Uso: psql -f rollback_task7_grant_anon_recomendacoes.sql
BEGIN;
GRANT SELECT ON public.recomendacoes TO anon;
COMMIT;
