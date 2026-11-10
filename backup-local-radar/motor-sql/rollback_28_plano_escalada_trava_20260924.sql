-- Rollback de 28_plano_escalada_trava_20260924.sql
-- 1) volta fn_radar2_alertas_diarios() ao 27b (corpo identico: md5(prosrc) = 9e5aab857ad418b69d7d7717246a5f7f)
-- 2) remove midia_plano_escalada_campanha e midia_plano_escalada
-- 3) ALERTAS_DIARIOS.ps1: restaurar a copia ALERTAS_DIARIOS.ps1.antes_28_20260924.bak (passo manual)

-- 27b (24/09/2026): prazo de gasto do trafego pago corrigido de 04/10 para 01/10.
-- Fonte: Theo, 24/09 -- "orcamento ate 01/10". Data da eleicao (04/10) nao muda
-- em nenhum outro lugar; esta funcao era o unico ponto que usava a data como prazo.

-- Item C do relatório de melhorias (24/09/2026): alertas diários.
-- Autorização de canal: Theo confirmou WhatsApp (21) 97182-1251.
--
-- fn_radar2_alertas_diarios() -- calcula, não envia. A camada de envio
-- (WhatsApp Cloud API) entra num passo separado assim que houver credencial.
--
-- Cobre, por campanha com conta de mídia paga conectada (hoje só Natthalia):
--   * ritmo de gasto vs. necessário para usar o orçamento até 01/10 (último
--     dia de veiculação paga, definido pelo Theo em 24/09; hardcoded --
--     campanhas.periodo_fim está vazio)
--   * CPM (últimos 3 dias fechados vs. 14 dias anteriores a esses)
--   * CTR (mesma janela)
--   * retenção de vídeo 3s (proxy video_plays_3s/impressões -- não é
--     ThruPlay, ver HANDOFF: Windsor não entrega ThruPlay hoje)
--   * coleta parada (>30h sem dado novo)
-- E, informativo: campanhas ativas sem nenhuma conta de mídia conectada.
--
-- IMPORTANTE (achado nesta implementação, não é bug do cache): midia_fato_dia
-- tem duas granularidades misturadas (grao='campanha_dia' e
-- grao='posicionamento'), com sobreposição de datas (09-12/09) -- somar sem
-- filtrar por grao infla o gasto (~R$1.536 a mais). Esta função sempre filtra
-- grao='posicionamento', que é a única granularidade com cobertura completa
-- do período (27/07-24/09).
--
-- Limiares (0,7x / 1,5x / 1,3x / 0,75x / 0,8x) são ponto de partida, não
-- validados com mais de ~15 dias de dado real -- ajustar depois de ver os
-- primeiros alertas de verdade.
--
-- Rollback: rollback_27b_prazo_midia_0110_20260924.sql (volta ao 27, prazo 04/10).

\set ON_ERROR_STOP on
BEGIN;

CREATE OR REPLACE FUNCTION public.fn_radar2_alertas_diarios()
RETURNS TABLE(severidade text, campanha text, tipo text, mensagem text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  r                record;
  v_hoje           date := current_date;
  v_ultimo_dia_midia date := '2026-10-01'::date;  -- ultimo dia de veiculacao paga (Theo, 24/09)
  v_dias_restantes int;
  v_gasto_total    numeric;
  v_gasto_recente  numeric;
  v_orcamento      numeric;
  v_restante       numeric;
  v_necessario_dia numeric;
  v_cpm_recente    numeric;
  v_cpm_base       numeric;
  v_ctr_recente    numeric;
  v_ctr_base       numeric;
  v_ret_recente    numeric;
  v_ret_base       numeric;
  v_ultima_coleta  timestamptz;
BEGIN
  -- dias de veiculacao que ainda restam, contando hoje e o proprio 01/10
  v_dias_restantes := GREATEST(v_ultimo_dia_midia - v_hoje + 1, 0);

  FOR r IN
    SELECT mc.id AS conta_id, c.nome_candidato, c.orcamento
    FROM public.midia_conta mc
    JOIN public.campanhas c ON c.id = mc.campanha_id
    WHERE mc.ativa
  LOOP
    v_orcamento := COALESCE(r.orcamento, 0);

    SELECT COALESCE(sum(gasto), 0) INTO v_gasto_total
    FROM public.midia_fato_dia WHERE conta_id = r.conta_id AND grao = 'posicionamento';

    SELECT COALESCE(max(coletado_em), '-infinity') INTO v_ultima_coleta
    FROM public.midia_fato_dia WHERE conta_id = r.conta_id;

    IF v_ultima_coleta < now() - interval '30 hours' THEN
      severidade := 'ALTA'; campanha := r.nome_candidato; tipo := 'coleta_parada';
      mensagem := format('Coleta de midia paga parada -- ultimo dado em %s.',
        to_char(v_ultima_coleta, 'DD/MM HH24:MI'));
      RETURN NEXT;
    END IF;

    SELECT COALESCE(avg(gasto_dia), 0) INTO v_gasto_recente FROM (
      SELECT data, sum(gasto) AS gasto_dia FROM public.midia_fato_dia
      WHERE conta_id = r.conta_id AND grao = 'posicionamento' AND data BETWEEN v_hoje - 3 AND v_hoje - 1
      GROUP BY data
    ) x;

    v_restante := v_orcamento - v_gasto_total;

    IF v_dias_restantes > 0 THEN
      v_necessario_dia := v_restante / v_dias_restantes;

      IF v_gasto_recente < v_necessario_dia * 0.7 THEN
        severidade := 'MEDIA'; campanha := r.nome_candidato; tipo := 'ritmo_abaixo';
        mensagem := format(
          'Ritmo atual R$ %s/dia; precisa de R$ %s/dia pra usar o orcamento ate 01/10 (%s dias de veiculacao, contando hoje). No ritmo atual, sobra R$ %s.',
          to_char(v_gasto_recente, 'FM999G999D00'), to_char(v_necessario_dia, 'FM999G999D00'),
          v_dias_restantes, to_char(v_restante - v_gasto_recente * v_dias_restantes, 'FM999G999D00'));
        RETURN NEXT;
      ELSIF v_gasto_recente > v_necessario_dia * 1.5 THEN
        severidade := 'MEDIA'; campanha := r.nome_candidato; tipo := 'ritmo_acima';
        mensagem := format(
          'Ritmo atual R$ %s/dia, acima do necessario (R$ %s/dia) -- orcamento pode acabar antes de 01/10.',
          to_char(v_gasto_recente, 'FM999G999D00'), to_char(v_necessario_dia, 'FM999G999D00'));
        RETURN NEXT;
      END IF;
    END IF;

    SELECT COALESCE(sum(gasto) / NULLIF(sum(impressoes), 0) * 1000, 0) INTO v_cpm_recente
    FROM public.midia_fato_dia WHERE conta_id = r.conta_id AND grao = 'posicionamento'
      AND data BETWEEN v_hoje - 3 AND v_hoje - 1;
    SELECT COALESCE(sum(gasto) / NULLIF(sum(impressoes), 0) * 1000, 0) INTO v_cpm_base
    FROM public.midia_fato_dia WHERE conta_id = r.conta_id AND grao = 'posicionamento'
      AND data BETWEEN v_hoje - 17 AND v_hoje - 4;

    IF v_cpm_base > 0 AND v_cpm_recente > v_cpm_base * 1.3 THEN
      severidade := 'MEDIA'; campanha := r.nome_candidato; tipo := 'cpm_alta';
      mensagem := format('CPM subiu de R$ %s pra R$ %s (+%s%%) nos ultimos 3 dias.',
        to_char(v_cpm_base, 'FM999G999D00'), to_char(v_cpm_recente, 'FM999G999D00'),
        round((v_cpm_recente / v_cpm_base - 1) * 100));
      RETURN NEXT;
    END IF;

    SELECT COALESCE(sum(cliques)::numeric / NULLIF(sum(impressoes), 0) * 100, 0) INTO v_ctr_recente
    FROM public.midia_fato_dia WHERE conta_id = r.conta_id AND grao = 'posicionamento'
      AND data BETWEEN v_hoje - 3 AND v_hoje - 1;
    SELECT COALESCE(sum(cliques)::numeric / NULLIF(sum(impressoes), 0) * 100, 0) INTO v_ctr_base
    FROM public.midia_fato_dia WHERE conta_id = r.conta_id AND grao = 'posicionamento'
      AND data BETWEEN v_hoje - 17 AND v_hoje - 4;

    IF v_ctr_base > 0 AND v_ctr_recente < v_ctr_base * 0.75 THEN
      severidade := 'MEDIA'; campanha := r.nome_candidato; tipo := 'ctr_queda';
      mensagem := format('CTR caiu de %s%% pra %s%% (-%s%%) nos ultimos 3 dias.',
        to_char(v_ctr_base, 'FM999D00'), to_char(v_ctr_recente, 'FM999D00'),
        round((1 - v_ctr_recente / v_ctr_base) * 100));
      RETURN NEXT;
    END IF;

    SELECT COALESCE(sum(video_plays_3s)::numeric / NULLIF(sum(impressoes), 0) * 100, 0) INTO v_ret_recente
    FROM public.midia_fato_dia WHERE conta_id = r.conta_id AND grao = 'posicionamento'
      AND data BETWEEN v_hoje - 3 AND v_hoje - 1;
    SELECT COALESCE(sum(video_plays_3s)::numeric / NULLIF(sum(impressoes), 0) * 100, 0) INTO v_ret_base
    FROM public.midia_fato_dia WHERE conta_id = r.conta_id AND grao = 'posicionamento'
      AND data BETWEEN v_hoje - 17 AND v_hoje - 4;

    IF v_ret_base > 0 AND v_ret_recente < v_ret_base * 0.8 THEN
      severidade := 'BAIXA'; campanha := r.nome_candidato; tipo := 'retencao_queda';
      mensagem := format('Retencao 3s caiu de %s%% pra %s%% (-%s%%) nos ultimos 3 dias.',
        to_char(v_ret_base, 'FM999D00'), to_char(v_ret_recente, 'FM999D00'),
        round((1 - v_ret_recente / v_ret_base) * 100));
      RETURN NEXT;
    END IF;
  END LOOP;

  FOR r IN
    SELECT c.nome_candidato FROM public.campanhas c
    WHERE c.status = 'ativa'
      AND NOT EXISTS (SELECT 1 FROM public.midia_conta mc WHERE mc.campanha_id = c.id AND mc.ativa)
  LOOP
    severidade := 'INFO'; campanha := r.nome_candidato; tipo := 'sem_conta_midia';
    mensagem := 'Sem conta de midia paga conectada -- fora do alcance destes alertas.';
    RETURN NEXT;
  END LOOP;
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.fn_radar2_alertas_diarios() FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fn_radar2_alertas_diarios() TO service_role;

COMMIT;

\set ON_ERROR_STOP on
BEGIN;
DROP TABLE IF EXISTS public.midia_plano_escalada_campanha;
DROP TABLE IF EXISTS public.midia_plano_escalada;
COMMIT;
