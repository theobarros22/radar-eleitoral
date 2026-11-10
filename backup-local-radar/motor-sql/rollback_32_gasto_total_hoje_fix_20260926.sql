-- Rollback da migracao 32.
-- Restaura fn_radar2_alertas_diarios ao estado exato de antes (verificar
-- md5 do corpo == 77fe0a9252bc6b2c0a355ce5fbc7190238097517a21fec6805e26dcaaff2249a
-- apos aplicar este rollback).
-- Remove os objetos aditivos (midia_fato_hoje_resumo, fn_radar2_midia_hoje) --
-- seguro, pois nenhum outro objeto do sistema depende deles ainda.
BEGIN;

DO $$
DECLARE
  v_def text;
BEGIN
  SELECT definicao INTO v_def FROM migracao_backup_funcoes
  WHERE migracao='32' AND funcao='fn_radar2_alertas_diarios()'::regprocedure;
  IF v_def IS NULL THEN
    RAISE EXCEPTION 'backup da migracao 32 nao encontrado em migracao_backup_funcoes';
  END IF;
  EXECUTE v_def;
END $$;

DROP FUNCTION IF EXISTS public.fn_radar2_midia_hoje(uuid);
DROP TABLE IF EXISTS public.midia_fato_hoje_resumo;

COMMIT;
