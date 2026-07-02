-- 044 — Refresh canonico das materialized views + agendamento
--
-- Antes: refresh manual via scripts Python avulsos, sem CONCURRENTLY (travava leituras)
-- e sem agendamento (views ficavam obsoletas entre execucoes).
--
-- Agora: funcao unica refresh_all_mvs() com CONCURRENTLY (todas as MVs tem indice
-- unico) + pg_cron diario 06:00 UTC (03:00 BRT). O ETL do TSE tambem deve chamar
-- SELECT public.refresh_all_mvs() ao final.

CREATE OR REPLACE FUNCTION public.refresh_all_mvs()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  mv record;
BEGIN
  FOR mv IN
    SELECT matviewname FROM pg_matviews WHERE schemaname = 'public' ORDER BY matviewname
  LOOP
    BEGIN
      EXECUTE format('REFRESH MATERIALIZED VIEW CONCURRENTLY public.%I', mv.matviewname);
    EXCEPTION WHEN OTHERS THEN
      EXECUTE format('REFRESH MATERIALIZED VIEW public.%I', mv.matviewname);
    END;
  END LOOP;
END;
$$;

REVOKE ALL ON FUNCTION public.refresh_all_mvs() FROM PUBLIC, anon, authenticated;

CREATE EXTENSION IF NOT EXISTS pg_cron;

SELECT cron.schedule('refresh-mvs-diario', '0 6 * * *', 'SELECT public.refresh_all_mvs()')
WHERE NOT EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'refresh-mvs-diario');
