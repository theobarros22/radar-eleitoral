-- Rollback de 31_totais_auditoria_20260925.sql
-- Recria fn_radar2_midia_auditoria exatamente como estava (definicao salva em
-- migracao_backup_funcoes pela propria 31).
-- Painel: restaurar index.antes_totais_20260925.html (passo manual).

\set ON_ERROR_STOP on
BEGIN;
DO $$
DECLARE r record;
BEGIN
  IF (SELECT count(*) FROM public.migracao_backup_funcoes WHERE migracao = '31') <> 1 THEN
    RAISE EXCEPTION 'backup da funcao da migracao 31 ausente';
  END IF;
  FOR r IN SELECT definicao FROM public.migracao_backup_funcoes WHERE migracao = '31' LOOP
    EXECUTE r.definicao;
  END LOOP;
END $$;
DELETE FROM public.migracao_backup_funcoes WHERE migracao = '31';
COMMIT;

NOTIFY pgrst, 'reload schema';
