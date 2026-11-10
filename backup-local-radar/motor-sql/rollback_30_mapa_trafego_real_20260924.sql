-- Rollback de 30_mapa_trafego_real_20260924.sql
-- Recria fn_radar2_midia_geo_pago e fn_radar2_alertas_diarios exatamente como
-- estavam (definicao salva em migracao_backup_funcoes pela propria 30), remove
-- a tabela de segmentacao e as funcoes auxiliares.
-- Painel: restaurar index.antes_mapa_20260924.html (passo manual).
-- Coleta: tirar o passo 4b de coleta_diaria.ps1 (backup .antes_mapa_20260924.bak).

\set ON_ERROR_STOP on
BEGIN;
DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT definicao FROM public.migracao_backup_funcoes WHERE migracao = '30' LOOP
    EXECUTE r.definicao;
  END LOOP;
  IF (SELECT count(*) FROM public.migracao_backup_funcoes WHERE migracao = '30') <> 2 THEN
    RAISE EXCEPTION 'backup das funcoes da migracao 30 incompleto';
  END IF;
END $$;
REVOKE ALL ON FUNCTION public.fn_radar2_midia_geo_pago(uuid, character) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.fn_radar2_midia_geo_pago(uuid, character) TO anon, authenticated, service_role;
REVOKE EXECUTE ON FUNCTION public.fn_radar2_alertas_diarios() FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fn_radar2_alertas_diarios() TO service_role;
DROP FUNCTION IF EXISTS public.fn_radar2_norm_municipio(text);
DROP FUNCTION IF EXISTS public.fn_radar2_uf_meta(text, text);
DROP TABLE IF EXISTS public.midia_conjunto_alvo;
DELETE FROM public.migracao_backup_funcoes WHERE migracao = '30';
COMMIT;

NOTIFY pgrst, 'reload schema';