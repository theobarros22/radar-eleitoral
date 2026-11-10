BEGIN;

INSERT INTO migracao_backup_funcoes (migracao, funcao, definicao)
SELECT '32', 'fn_radar2_alertas_diarios()'::regprocedure, pg_get_functiondef('fn_radar2_alertas_diarios()'::regprocedure)
WHERE NOT EXISTS (
  SELECT 1 FROM migracao_backup_funcoes WHERE migracao='32' AND funcao='fn_radar2_alertas_diarios()'::regprocedure
);
CREATE OR REPLACE FUNCTION public.fn_radar2_alertas_diarios()
 RETURNS TABLE(severidade text, campanha text, tipo text, mensagem text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  r                  record;
  k                  record;
  v_hoje             date := current_date;
  v_ultimo_dia_midia date := '2026-10-01'::date;  -- ultimo dia de veiculacao paga (Theo, 24/09)
  v_dias_restantes   int;
  v_gasto_total      numeric;
  v_gasto_recente    numeric;
  v_orcamento        numeric;
  v_restante         numeric;
  v_necessario_dia   numeric;
  v_cpm_recente      numeric;
  v_cpm_base         numeric;
  v_ctr_recente      numeric;
  v_ctr_base         numeric;
  v_ret_recente      numeric;
  v_ret_base         numeric;
  v_ultima_coleta    timestamptz;
  v_tem_plano        boolean;
  v_alvo_ontem       numeric;
  v_alvo_hoje        numeric;
  v_gasto_ontem      numeric;
  v_ini_plano        date;
  v_prev_acum        numeric;
  v_real_acum        numeric;
  v_pos_prazo        numeric;
  v_g                numeric;
  v_i                numeric;
  v_p                numeric;
  v_iv               numeric;
  v_cpm_c            numeric;
  v_play_c           numeric;
  v_play_caiu        boolean;
  v_lista            text;
  v_lista2           text;
BEGIN
  -- dias de veiculacao que ainda restam, contando hoje e o proprio 01/10
  v_dias_restantes := GREATEST(v_ultimo_dia_midia - v_hoje + 1, 0);

  FOR r IN
    SELECT mc.id AS conta_id, c.id AS campanha_id, c.nome_candidato, c.orcamento
    FROM public.midia_conta mc
    JOIN public.campanhas c ON c.id = mc.campanha_id
    WHERE mc.ativa
  LOOP
    v_orcamento := COALESCE(r.orcamento, 0);

    SELECT COALESCE(sum(gasto), 0) INTO v_gasto_total
    FROM public.midia_fato_dia WHERE conta_id = r.conta_id AND grao = 'posicionamento' AND data <= v_hoje - 1;  -- FIX 32: exclui hoje (grao posicionamento fecha com atraso no dia)

    SELECT COALESCE(max(coletado_em), '-infinity') INTO v_ultima_coleta
    FROM public.midia_fato_dia WHERE conta_id = r.conta_id;

    IF v_ultima_coleta < now() - interval '30 hours' THEN
      severidade := 'ALTA'; campanha := r.nome_candidato; tipo := 'coleta_parada';
      mensagem := format('Coleta de midia paga parada -- ultimo dado em %s.',
        to_char(v_ultima_coleta, 'DD/MM HH24:MI'));
      RETURN NEXT;
    END IF;

    -- guarda do prazo de veiculacao (vale para toda campanha com midia)
    IF v_hoje = v_ultimo_dia_midia - 1 THEN
      severidade := 'MEDIA'; campanha := r.nome_candidato; tipo := 'prazo_amanha';
      mensagem := 'Amanha (01/10) e o ultimo dia de veiculacao paga. Conferir hoje se todos os conjuntos tem termino 01/10 23:59.';
      RETURN NEXT;
    ELSIF v_hoje = v_ultimo_dia_midia THEN
      severidade := 'ALTA'; campanha := r.nome_candidato; tipo := 'prazo_hoje';
      mensagem := 'HOJE (01/10) e o ultimo dia de veiculacao paga. Todos os conjuntos precisam terminar 01/10 23:59.';
      RETURN NEXT;
    ELSIF v_hoje > v_ultimo_dia_midia THEN
      SELECT COALESCE(sum(gasto), 0) INTO v_pos_prazo
      FROM public.midia_fato_dia
      WHERE conta_id = r.conta_id AND grao = 'posicionamento' AND data > v_ultimo_dia_midia;
      IF v_pos_prazo > 0 THEN
        severidade := 'ALTA'; campanha := r.nome_candidato; tipo := 'gasto_pos_prazo';
        mensagem := format('Gasto de R$ %s registrado DEPOIS de 01/10 -- ha anuncio rodando fora do prazo. Pausar tudo agora.',
          to_char(v_pos_prazo, 'FM999G990D00'));
        RETURN NEXT;
      END IF;
    END IF;

    -- datas de termino dos conjuntos no Meta (migracao 30, 24/09/2026):
    -- conjunto que gastou nos ultimos 3 dias e para ANTES de 01/10 23:59, e
    -- conjunto ativo que PASSA de 01/10 23:59 ou nao tem termino.
    v_lista := NULL; v_lista2 := NULL;
    IF v_hoje <= v_ultimo_dia_midia THEN
      SELECT string_agg(format('%s / %s (%s)', a.campanha_nome, a.conjunto_nome,
                               to_char(a.fim AT TIME ZONE 'America/Sao_Paulo', 'DD/MM HH24:MI')), '; ' ORDER BY a.fim)
        INTO v_lista
      FROM public.midia_conjunto_alvo a
      WHERE a.conta_id = r.conta_id
        AND a.fim IS NOT NULL
        AND a.fim > now()
        AND a.fim < ((v_ultimo_dia_midia + 1)::timestamp AT TIME ZONE 'America/Sao_Paulo') - interval '1 minute'
        AND EXISTS (SELECT 1 FROM public.midia_fato_dia f
                    WHERE f.conta_id = a.conta_id AND f.conjunto_id_ext = a.conjunto_id_ext
                      AND f.grao = 'posicionamento' AND f.data >= v_hoje - 3 AND f.gasto > 0);
      IF v_lista IS NOT NULL THEN
        severidade := 'ALTA'; campanha := r.nome_candidato; tipo := 'termino_antes_prazo';
        mensagem := 'Conjuntos que param ANTES de 01/10 23:59: ' || v_lista ||
                    '. Se nao for de proposito, estender o termino no Gerenciador.';
        RETURN NEXT;
      END IF;
    END IF;

    SELECT string_agg(format('%s / %s (%s)', a.campanha_nome, a.conjunto_nome,
                             COALESCE(to_char(a.fim AT TIME ZONE 'America/Sao_Paulo', 'DD/MM HH24:MI'), 'sem termino')),
                      '; ' ORDER BY a.campanha_nome, a.conjunto_nome)
      INTO v_lista2
    FROM public.midia_conjunto_alvo a
    WHERE a.conta_id = r.conta_id
      AND a.status_efetivo = 'ACTIVE'
      AND a.coletado_em > now() - interval '2 days'
      AND (a.fim IS NULL OR a.fim > ((v_ultimo_dia_midia + 1)::timestamp AT TIME ZONE 'America/Sao_Paulo'));
    IF v_lista2 IS NOT NULL THEN
      severidade := 'ALTA'; campanha := r.nome_candidato; tipo := 'termino_depois_prazo';
      mensagem := 'Conjuntos ativos que PASSAM de 01/10 23:59: ' || v_lista2 ||
                  '. Trazer o termino para 01/10 23:59.';
      RETURN NEXT;
    END IF;

    v_tem_plano := EXISTS (SELECT 1 FROM public.midia_plano_escalada p
                           WHERE p.campanha_id = r.campanha_id AND p.data >= v_hoje - 1);

    IF v_tem_plano THEN
      ---------------------------------------------------------------------
      -- Campanha com plano de escalada: aderencia ao plano + trava por
      -- campanha. Os alertas agregados (ritmo, CPM, CTR, retencao da conta)
      -- ficam de fora -- com a escalada o mix muda de proposito e o numero
      -- agregado vira ruido.
      ---------------------------------------------------------------------
      SELECT p.gasto_alvo INTO v_alvo_ontem FROM public.midia_plano_escalada p
      WHERE p.campanha_id = r.campanha_id AND p.data = v_hoje - 1;
      SELECT p.gasto_alvo INTO v_alvo_hoje FROM public.midia_plano_escalada p
      WHERE p.campanha_id = r.campanha_id AND p.data = v_hoje;

      SELECT COALESCE(sum(gasto), 0) INTO v_gasto_ontem
      FROM public.midia_fato_dia
      WHERE conta_id = r.conta_id AND grao = 'posicionamento' AND data = v_hoje - 1;

      SELECT min(p.data), COALESCE(sum(p.gasto_alvo), 0) INTO v_ini_plano, v_prev_acum
      FROM public.midia_plano_escalada p
      WHERE p.campanha_id = r.campanha_id AND p.data <= v_hoje - 1;

      IF v_ini_plano IS NOT NULL THEN
        SELECT COALESCE(sum(gasto), 0) INTO v_real_acum
        FROM public.midia_fato_dia
        WHERE conta_id = r.conta_id AND grao = 'posicionamento'
          AND data BETWEEN v_ini_plano AND v_hoje - 1;
      ELSE
        v_real_acum := 0;
      END IF;

      IF v_alvo_ontem IS NOT NULL AND v_alvo_ontem > 0
         AND (v_gasto_ontem < v_alvo_ontem * 0.85 OR v_gasto_ontem > v_alvo_ontem * 1.15) THEN
        severidade := 'MEDIA'; campanha := r.nome_candidato; tipo := 'plano_fora';
        mensagem := format('Ontem gastou R$ %s; o alvo do plano era R$ %s (%s%% do alvo). Acumulado no plano: R$ %s de R$ %s previstos.',
          to_char(v_gasto_ontem, 'FM999G990D00'), to_char(v_alvo_ontem, 'FM999G990D00'),
          round(v_gasto_ontem / v_alvo_ontem * 100),
          to_char(v_real_acum, 'FM999G990D00'), to_char(v_prev_acum, 'FM999G990D00'));
        RETURN NEXT;
      END IF;

      IF v_alvo_hoje IS NOT NULL THEN
        severidade := 'INFO'; campanha := r.nome_candidato; tipo := 'plano_hoje';
        mensagem := format('Alvo de gasto hoje: R$ %s. Orcamento restante: R$ %s (%s dia(s) de veiculacao, contando hoje).',
          to_char(v_alvo_hoje, 'FM999G990D00'), to_char(v_orcamento - v_gasto_total, 'FM999G990D00'),
          v_dias_restantes);
        RETURN NEXT;
      END IF;

      -- trava por campanha: CPM de ontem vs. base da propria campanha, lido
      -- junto com a retencao 3s. Campanha sem video: trava so por CPM.
      FOR k IN
        SELECT e.campanha_id_ext, e.campanha_nome, e.cpm_base, e.play3s_base_pct
        FROM public.midia_plano_escalada_campanha e
        WHERE e.campanha_id = r.campanha_id AND e.papel = 'escalar'
        ORDER BY e.campanha_nome
      LOOP
        SELECT sum(gasto), sum(impressoes), sum(video_plays_3s),
               sum(impressoes) FILTER (WHERE video_plays_3s IS NOT NULL)
          INTO v_g, v_i, v_p, v_iv
        FROM public.midia_fato_dia
        WHERE conta_id = r.conta_id AND grao = 'posicionamento'
          AND campanha_id_ext = k.campanha_id_ext AND data = v_hoje - 1;

        -- volume minimo para um dia so nao virar ruido
        CONTINUE WHEN COALESCE(v_i, 0) < 5000 OR COALESCE(k.cpm_base, 0) = 0;

        v_cpm_c  := v_g / v_i * 1000;
        v_play_c := CASE WHEN COALESCE(v_iv, 0) > 0 THEN v_p / v_iv * 100 END;
        v_play_caiu := k.play3s_base_pct IS NULL
                       OR (v_play_c IS NOT NULL AND v_play_c < k.play3s_base_pct * 0.85);

        IF v_cpm_c > k.cpm_base * 1.3 AND v_play_caiu THEN
          severidade := 'ALTA'; campanha := r.nome_candidato; tipo := 'trava_escalada';
          mensagem := format('TRAVA -- parar de escalar "%s": CPM ontem R$ %s (base R$ %s, +%s%%)%s. Segurar o orcamento dessa campanha onde esta.',
            k.campanha_nome, to_char(v_cpm_c, 'FM999G990D00'), to_char(k.cpm_base, 'FM999G990D00'),
            round((v_cpm_c / k.cpm_base - 1) * 100),
            CASE WHEN k.play3s_base_pct IS NULL THEN ' -- campanha sem video, trava so por CPM'
                 ELSE format(', retencao 3s %s%% (base %s%%)',
                        to_char(v_play_c, 'FM990D0'), to_char(k.play3s_base_pct, 'FM990D0')) END);
          RETURN NEXT;
        ELSIF v_cpm_c > k.cpm_base * 1.3 THEN
          severidade := 'MEDIA'; campanha := r.nome_candidato; tipo := 'cpm_campanha_alta';
          mensagem := format('"%s": CPM ontem R$ %s (base R$ %s, +%s%%), mas a retencao 3s segurou (%s%% vs. base %s%%). Pode seguir escalando, com cautela.',
            k.campanha_nome, to_char(v_cpm_c, 'FM999G990D00'), to_char(k.cpm_base, 'FM999G990D00'),
            round((v_cpm_c / k.cpm_base - 1) * 100),
            COALESCE(to_char(v_play_c, 'FM990D0'), 's/d'), to_char(k.play3s_base_pct, 'FM990D0'));
          RETURN NEXT;
        END IF;
      END LOOP;

    ELSE
      ---------------------------------------------------------------------
      -- Campanha sem plano: alertas agregados de antes (27/27b), com a
      -- retencao 3s corrigida para dividir so por impressoes de video.
      ---------------------------------------------------------------------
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
            to_char(v_gasto_recente, 'FM999G990D00'), to_char(v_necessario_dia, 'FM999G990D00'),
            v_dias_restantes, to_char(v_restante - v_gasto_recente * v_dias_restantes, 'FM999G990D00'));
          RETURN NEXT;
        ELSIF v_gasto_recente > v_necessario_dia * 1.5 THEN
          severidade := 'MEDIA'; campanha := r.nome_candidato; tipo := 'ritmo_acima';
          mensagem := format(
            'Ritmo atual R$ %s/dia, acima do necessario (R$ %s/dia) -- orcamento pode acabar antes de 01/10.',
            to_char(v_gasto_recente, 'FM999G990D00'), to_char(v_necessario_dia, 'FM999G990D00'));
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
          to_char(v_cpm_base, 'FM999G990D00'), to_char(v_cpm_recente, 'FM999G990D00'),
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

      SELECT COALESCE(sum(video_plays_3s)::numeric
               / NULLIF(sum(impressoes) FILTER (WHERE video_plays_3s IS NOT NULL), 0) * 100, 0) INTO v_ret_recente
      FROM public.midia_fato_dia WHERE conta_id = r.conta_id AND grao = 'posicionamento'
        AND data BETWEEN v_hoje - 3 AND v_hoje - 1;
      SELECT COALESCE(sum(video_plays_3s)::numeric
               / NULLIF(sum(impressoes) FILTER (WHERE video_plays_3s IS NOT NULL), 0) * 100, 0) INTO v_ret_base
      FROM public.midia_fato_dia WHERE conta_id = r.conta_id AND grao = 'posicionamento'
        AND data BETWEEN v_hoje - 17 AND v_hoje - 4;

      IF v_ret_base > 0 AND v_ret_recente < v_ret_base * 0.8 THEN
        severidade := 'BAIXA'; campanha := r.nome_candidato; tipo := 'retencao_queda';
        mensagem := format('Retencao 3s caiu de %s%% pra %s%% (-%s%%) nos ultimos 3 dias.',
          to_char(v_ret_base, 'FM999D00'), to_char(v_ret_recente, 'FM999D00'),
          round((1 - v_ret_recente / v_ret_base) * 100));
        RETURN NEXT;
      END IF;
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

COMMIT;
