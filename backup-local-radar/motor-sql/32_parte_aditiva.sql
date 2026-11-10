-- 3. tabela nova (aditiva) para "hoje ao vivo": leitura account-level
--    (sem quebra por anuncio/posicionamento), que a API fecha mais rapido.
--    Uma linha por conta+dia, sobrescrita a cada coleta.
CREATE TABLE IF NOT EXISTS public.midia_fato_hoje_resumo (
  conta_id     uuid NOT NULL REFERENCES public.midia_conta(id),
  data         date NOT NULL,
  gasto        numeric(14,2) NOT NULL DEFAULT 0,
  impressoes   bigint,
  alcance      bigint,
  cliques      bigint,
  engajamento  bigint,
  coletado_em  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (conta_id, data)
);
COMMENT ON TABLE public.midia_fato_hoje_resumo IS
  'Migracao 32: leitura account-level (sem quebra por anuncio/posicionamento) do dia em andamento -- a Meta fecha esse nivel mais rapido que o grao posicionamento de midia_fato_dia. NUNCA somar com midia_fato_dia na mesma consulta (janelas diferentes, dupla contagem). So para o dia atual; dias fechados continuam vindo de midia_fato_dia grao=posicionamento.';

CREATE OR REPLACE FUNCTION public.fn_radar2_midia_hoje(p_campanha_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
AS $function$
DECLARE
  v_resultado jsonb;
BEGIN
  SELECT jsonb_build_object(
    'data',        h.data,
    'gasto',       h.gasto,
    'impressoes',  h.impressoes,
    'alcance',     h.alcance,
    'cliques',     h.cliques,
    'engajamento', h.engajamento,
    'coletadoEm',  h.coletado_em,
    'fonte',       'account-level, sem quebra por posicionamento -- fecha mais rapido que o grao detalhado',
    'nota',        'Nao somar com fn_radar2_midia_auditoria: janelas diferentes (hoje vs. dias fechados).'
  ) INTO v_resultado
  FROM public.midia_fato_hoje_resumo h
  JOIN public.midia_conta mc ON mc.id = h.conta_id
  WHERE mc.campanha_id = p_campanha_id
    AND mc.ativa = true AND mc.somente_leitura = true
    AND h.data = CURRENT_DATE;

  RETURN COALESCE(v_resultado, jsonb_build_object(
    'data', CURRENT_DATE, 'gasto', null, 'nota', 'sem leitura de hoje ainda -- aguardar proxima coleta'
  ));
END;
$function$;
