 CREATE OR REPLACE FUNCTION public.fn_radar2_alertas_diarios()                                                                                                   +
  RETURNS TABLE(severidade text, campanha text, tipo text, mensagem text)                                                                                        +
  LANGUAGE plpgsql                                                                                                                                               +
  SECURITY DEFINER                                                                                                                                               +
  SET search_path TO 'public', 'pg_temp'                                                                                                                         +
 AS $function$\r                                                                                                                                                 +
 DECLARE\r                                                                                                                                                       +
   r                  record;\r                                                                                                                                  +
   k                  record;\r                                                                                                                                  +
   v_hoje             date := current_date;\r                                                                                                                    +
   v_ultimo_dia_midia date := '2026-10-01'::date;  -- ultimo dia de veiculacao paga (Theo, 24/09)\r                                                              +
   v_dias_restantes   int;\r                                                                                                                                     +
   v_gasto_total      numeric;\r                                                                                                                                 +
   v_gasto_recente    numeric;\r                                                                                                                                 +
   v_orcamento        numeric;\r                                                                                                                                 +
   v_restante         numeric;\r                                                                                                                                 +
   v_necessario_dia   numeric;\r                                                                                                                                 +
   v_cpm_recente      numeric;\r                                                                                                                                 +
   v_cpm_base         numeric;\r                                                                                                                                 +
   v_ctr_recente      numeric;\r                                                                                                                                 +
   v_ctr_base         numeric;\r                                                                                                                                 +
   v_ret_recente      numeric;\r                                                                                                                                 +
   v_ret_base         numeric;\r                                                                                                                                 +
   v_ultima_coleta    timestamptz;\r                                                                                                                             +
   v_tem_plano        boolean;\r                                                                                                                                 +
   v_alvo_ontem       numeric;\r                                                                                                                                 +
   v_alvo_hoje        numeric;\r                                                                                                                                 +
   v_gasto_ontem      numeric;\r                                                                                                                                 +
   v_ini_plano        date;\r                                                                                                                                    +
   v_prev_acum        numeric;\r                                                                                                                                 +
   v_real_acum        numeric;\r                                                                                                                                 +
   v_pos_prazo        numeric;\r                                                                                                                                 +
   v_g                numeric;\r                                                                                                                                 +
   v_i                numeric;\r                                                                                                                                 +
   v_p                numeric;\r                                                                                                                                 +
   v_iv               numeric;\r                                                                                                                                 +
   v_cpm_c            numeric;\r                                                                                                                                 +
   v_play_c           numeric;\r                                                                                                                                 +
   v_play_caiu        boolean;\r                                                                                                                                 +
   v_lista            text;\r                                                                                                                                    +
   v_lista2           text;\r                                                                                                                                    +
 BEGIN\r                                                                                                                                                         +
   -- dias de veiculacao que ainda restam, contando hoje e o proprio 01/10\r                                                                                     +
   v_dias_restantes := GREATEST(v_ultimo_dia_midia - v_hoje + 1, 0);\r                                                                                           +
 \r                                                                                                                                                              +
   FOR r IN\r                                                                                                                                                    +
     SELECT mc.id AS conta_id, c.id AS campanha_id, c.nome_candidato, c.orcamento\r                                                                              +
     FROM public.midia_conta mc\r                                                                                                                                +
     JOIN public.campanhas c ON c.id = mc.campanha_id\r                                                                                                          +
     WHERE mc.ativa\r                                                                                                                                            +
   LOOP\r                                                                                                                                                        +
     v_orcamento := COALESCE(r.orcamento, 0);\r                                                                                                                  +
 \r                                                                                                                                                              +
     SELECT COALESCE(sum(gasto), 0) INTO v_gasto_total\r                                                                                                         +
     FROM public.midia_fato_dia WHERE conta_id = r.conta_id AND grao = 'posicionamento';\r                                                                       +
 \r                                                                                                                                                              +
     SELECT COALESCE(max(coletado_em), '-infinity') INTO v_ultima_coleta\r                                                                                       +
     FROM public.midia_fato_dia WHERE conta_id = r.conta_id;\r                                                                                                   +
 \r                                                                                                                                                              +
     IF v_ultima_coleta < now() - interval '30 hours' THEN\r                                                                                                     +
       severidade := 'ALTA'; campanha := r.nome_candidato; tipo := 'coleta_parada';\r                                                                            +
       mensagem := format('Coleta de midia paga parada -- ultimo dado em %s.',\r                                                                                 +
         to_char(v_ultima_coleta, 'DD/MM HH24:MI'));\r                                                                                                           +
       RETURN NEXT;\r                                                                                                                                            +
     END IF;\r                                                                                                                                                   +
 \r                                                                                                                                                              +
     -- guarda do prazo de veiculacao (vale para toda campanha com midia)\r                                                                                      +
     IF v_hoje = v_ultimo_dia_midia - 1 THEN\r                                                                                                                   +
       severidade := 'MEDIA'; campanha := r.nome_candidato; tipo := 'prazo_amanha';\r                                                                            +
       mensagem := 'Amanha (01/10) e o ultimo dia de veiculacao paga. Conferir hoje se todos os conjuntos tem termino 01/10 23:59.';\r                           +
       RETURN NEXT;\r                                                                                                                                            +
     ELSIF v_hoje = v_ultimo_dia_midia THEN\r                                                                                                                    +
       severidade := 'ALTA'; campanha := r.nome_candidato; tipo := 'prazo_hoje';\r                                                                               +
       mensagem := 'HOJE (01/10) e o ultimo dia de veiculacao paga. Todos os conjuntos precisam terminar 01/10 23:59.';\r                                        +
       RETURN NEXT;\r                                                                                                                                            +
     ELSIF v_hoje > v_ultimo_dia_midia THEN\r                                                                                                                    +
       SELECT COALESCE(sum(gasto), 0) INTO v_pos_prazo\r                                                                                                         +
       FROM public.midia_fato_dia\r                                                                                                                              +
       WHERE conta_id = r.conta_id AND grao = 'posicionamento' AND data > v_ultimo_dia_midia;\r                                                                  +
       IF v_pos_prazo > 0 THEN\r                                                                                                                                 +
         severidade := 'ALTA'; campanha := r.nome_candidato; tipo := 'gasto_pos_prazo';\r                                                                        +
         mensagem := format('Gasto de R$ %s registrado DEPOIS de 01/10 -- ha anuncio rodando fora do prazo. Pausar tudo agora.',\r                               +
           to_char(v_pos_prazo, 'FM999G990D00'));\r                                                                                                              +
         RETURN NEXT;\r                                                                                                                                          +
       END IF;\r                                                                                                                                                 +
     END IF;\r                                                                                                                                                   +
 \r                                                                                                                                                              +
     -- datas de termino dos conjuntos no Meta (migracao 30, 24/09/2026):\r                                                                                      +
     -- conjunto que gastou nos ultimos 3 dias e para ANTES de 01/10 23:59, e\r                                                                                  +
     -- conjunto ativo que PASSA de 01/10 23:59 ou nao tem termino.\r                                                                                            +
     v_lista := NULL; v_lista2 := NULL;\r                                                                                                                        +
     IF v_hoje <= v_ultimo_dia_midia THEN\r                                                                                                                      +
       SELECT string_agg(format('%s / %s (%s)', a.campanha_nome, a.conjunto_nome,\r                                                                              +
                                to_char(a.fim AT TIME ZONE 'America/Sao_Paulo', 'DD/MM HH24:MI')), '; ' ORDER BY a.fim)\r                                        +
         INTO v_lista\r                                                                                                                                          +
       FROM public.midia_conjunto_alvo a\r                                                                                                                       +
       WHERE a.conta_id = r.conta_id\r                                                                                                                           +
         AND a.fim IS NOT NULL\r                                                                                                                                 +
         AND a.fim > now()\r                                                                                                                                     +
         AND a.fim < ((v_ultimo_dia_midia + 1)::timestamp AT TIME ZONE 'America/Sao_Paulo') - interval '1 minute'\r                                              +
         AND EXISTS (SELECT 1 FROM public.midia_fato_dia f\r                                                                                                     +
                     WHERE f.conta_id = a.conta_id AND f.conjunto_id_ext = a.conjunto_id_ext\r                                                                   +
                       AND f.grao = 'posicionamento' AND f.data >= v_hoje - 3 AND f.gasto > 0);\r                                                                +
       IF v_lista IS NOT NULL THEN\r                                                                                                                             +
         severidade := 'ALTA'; campanha := r.nome_candidato; tipo := 'termino_antes_prazo';\r                                                                    +
         mensagem := 'Conjuntos que param ANTES de 01/10 23:59: ' || v_lista ||\r                                                                                +
                     '. Se nao for de proposito, estender o termino no Gerenciador.';\r                                                                          +
         RETURN NEXT;\r                                                                                                                                          +
       END IF;\r                                                                                                                                                 +
     END IF;\r                                                                                                                                                   +
 \r                                                                                                                                                              +
     SELECT string_agg(format('%s / %s (%s)', a.campanha_nome, a.conjunto_nome,\r                                                                                +
                              COALESCE(to_char(a.fim AT TIME ZONE 'America/Sao_Paulo', 'DD/MM HH24:MI'), 'sem termino')),\r                                      +
                       '; ' ORDER BY a.campanha_nome, a.conjunto_nome)\r                                                                                         +
       INTO v_lista2\r                                                                                                                                           +
     FROM public.midia_conjunto_alvo a\r                                                                                                                         +
     WHERE a.conta_id = r.conta_id\r                                                                                                                             +
       AND a.status_efetivo = 'ACTIVE'\r                                                                                                                         +
       AND a.coletado_em > now() - interval '2 days'\r                                                                                                           +
       AND (a.fim IS NULL OR a.fim > ((v_ultimo_dia_midia + 1)::timestamp AT TIME ZONE 'America/Sao_Paulo'));\r                                                  +
     IF v_lista2 IS NOT NULL THEN\r                                                                                                                              +
       severidade := 'ALTA'; campanha := r.nome_candidato; tipo := 'termino_depois_prazo';\r                                                                     +
       mensagem := 'Conjuntos ativos que PASSAM de 01/10 23:59: ' || v_lista2 ||\r                                                                               +
                   '. Trazer o termino para 01/10 23:59.';\r                                                                                                     +
       RETURN NEXT;\r                                                                                                                                            +
     END IF;\r                                                                                                                                                   +
 \r                                                                                                                                                              +
     v_tem_plano := EXISTS (SELECT 1 FROM public.midia_plano_escalada p\r                                                                                        +
                            WHERE p.campanha_id = r.campanha_id AND p.data >= v_hoje - 1);\r                                                                     +
 \r                                                                                                                                                              +
     IF v_tem_plano THEN\r                                                                                                                                       +
       ---------------------------------------------------------------------\r                                                                                   +
       -- Campanha com plano de escalada: aderencia ao plano + trava por\r                                                                                       +
       -- campanha. Os alertas agregados (ritmo, CPM, CTR, retencao da conta)\r                                                                                  +
       -- ficam de fora -- com a escalada o mix muda de proposito e o numero\r                                                                                   +
       -- agregado vira ruido.\r                                                                                                                                 +
       ---------------------------------------------------------------------\r                                                                                   +
       SELECT p.gasto_alvo INTO v_alvo_ontem FROM public.midia_plano_escalada p\r                                                                                +
       WHERE p.campanha_id = r.campanha_id AND p.data = v_hoje - 1;\r                                                                                            +
       SELECT p.gasto_alvo INTO v_alvo_hoje FROM public.midia_plano_escalada p\r                                                                                 +
       WHERE p.campanha_id = r.campanha_id AND p.data = v_hoje;\r                                                                                                +
 \r                                                                                                                                                              +
       SELECT COALESCE(sum(gasto), 0) INTO v_gasto_ontem\r                                                                                                       +
       FROM public.midia_fato_dia\r                                                                                                                              +
       WHERE conta_id = r.conta_id AND grao = 'posicionamento' AND data = v_hoje - 1;\r                                                                          +
 \r                                                                                                                                                              +
       SELECT min(p.data), COALESCE(sum(p.gasto_alvo), 0) INTO v_ini_plano, v_prev_acum\r                                                                        +
       FROM public.midia_plano_escalada p\r                                                                                                                      +
       WHERE p.campanha_id = r.campanha_id AND p.data <= v_hoje - 1;\r                                                                                           +
 \r                                                                                                                                                              +
       IF v_ini_plano IS NOT NULL THEN\r                                                                                                                         +
         SELECT COALESCE(sum(gasto), 0) INTO v_real_acum\r                                                                                                       +
         FROM public.midia_fato_dia\r                                                                                                                            +
         WHERE conta_id = r.conta_id AND grao = 'posicionamento'\r                                                                                               +
           AND data BETWEEN v_ini_plano AND v_hoje - 1;\r                                                                                                        +
       ELSE\r                                                                                                                                                    +
         v_real_acum := 0;\r                                                                                                                                     +
       END IF;\r                                                                                                                                                 +
 \r                                                                                                                                                              +
       IF v_alvo_ontem IS NOT NULL AND v_alvo_ontem > 0\r                                                                                                        +
          AND (v_gasto_ontem < v_alvo_ontem * 0.85 OR v_gasto_ontem > v_alvo_ontem * 1.15) THEN\r                                                                +
         severidade := 'MEDIA'; campanha := r.nome_candidato; tipo := 'plano_fora';\r                                                                            +
         mensagem := format('Ontem gastou R$ %s; o alvo do plano era R$ %s (%s%% do alvo). Acumulado no plano: R$ %s de R$ %s previstos.',\r                     +
           to_char(v_gasto_ontem, 'FM999G990D00'), to_char(v_alvo_ontem, 'FM999G990D00'),\r                                                                      +
           round(v_gasto_ontem / v_alvo_ontem * 100),\r                                                                                                          +
           to_char(v_real_acum, 'FM999G990D00'), to_char(v_prev_acum, 'FM999G990D00'));\r                                                                        +
         RETURN NEXT;\r                                                                                                                                          +
       END IF;\r                                                                                                                                                 +
 \r                                                                                                                                                              +
       IF v_alvo_hoje IS NOT NULL THEN\r                                                                                                                         +
         severidade := 'INFO'; campanha := r.nome_candidato; tipo := 'plano_hoje';\r                                                                             +
         mensagem := format('Alvo de gasto hoje: R$ %s. Orcamento restante: R$ %s (%s dia(s) de veiculacao, contando hoje).',\r                                  +
           to_char(v_alvo_hoje, 'FM999G990D00'), to_char(v_orcamento - v_gasto_total, 'FM999G990D00'),\r                                                         +
           v_dias_restantes);\r                                                                                                                                  +
         RETURN NEXT;\r                                                                                                                                          +
       END IF;\r                                                                                                                                                 +
 \r                                                                                                                                                              +
       -- trava por campanha: CPM de ontem vs. base da propria campanha, lido\r                                                                                  +
       -- junto com a retencao 3s. Campanha sem video: trava so por CPM.\r                                                                                       +
       FOR k IN\r                                                                                                                                                +
         SELECT e.campanha_id_ext, e.campanha_nome, e.cpm_base, e.play3s_base_pct\r                                                                              +
         FROM public.midia_plano_escalada_campanha e\r                                                                                                           +
         WHERE e.campanha_id = r.campanha_id AND e.papel = 'escalar'\r                                                                                           +
         ORDER BY e.campanha_nome\r                                                                                                                              +
       LOOP\r                                                                                                                                                    +
         SELECT sum(gasto), sum(impressoes), sum(video_plays_3s),\r                                                                                              +
                sum(impressoes) FILTER (WHERE video_plays_3s IS NOT NULL)\r                                                                                      +
           INTO v_g, v_i, v_p, v_iv\r                                                                                                                            +
         FROM public.midia_fato_dia\r                                                                                                                            +
         WHERE conta_id = r.conta_id AND grao = 'posicionamento'\r                                                                                               +
           AND campanha_id_ext = k.campanha_id_ext AND data = v_hoje - 1;\r                                                                                      +
 \r                                                                                                                                                              +
         -- volume minimo para um dia so nao virar ruido\r                                                                                                       +
         CONTINUE WHEN COALESCE(v_i, 0) < 5000 OR COALESCE(k.cpm_base, 0) = 0;\r                                                                                 +
 \r                                                                                                                                                              +
         v_cpm_c  := v_g / v_i * 1000;\r                                                                                                                         +
         v_play_c := CASE WHEN COALESCE(v_iv, 0) > 0 THEN v_p / v_iv * 100 END;\r                                                                                +
         v_play_caiu := k.play3s_base_pct IS NULL\r                                                                                                              +
                        OR (v_play_c IS NOT NULL AND v_play_c < k.play3s_base_pct * 0.85);\r                                                                     +
 \r                                                                                                                                                              +
         IF v_cpm_c > k.cpm_base * 1.3 AND v_play_caiu THEN\r                                                                                                    +
           severidade := 'ALTA'; campanha := r.nome_candidato; tipo := 'trava_escalada';\r                                                                       +
           mensagem := format('TRAVA -- parar de escalar "%s": CPM ontem R$ %s (base R$ %s, +%s%%)%s. Segurar o orcamento dessa campanha onde esta.',\r          +
             k.campanha_nome, to_char(v_cpm_c, 'FM999G990D00'), to_char(k.cpm_base, 'FM999G990D00'),\r                                                           +
             round((v_cpm_c / k.cpm_base - 1) * 100),\r                                                                                                          +
             CASE WHEN k.play3s_base_pct IS NULL THEN ' -- campanha sem video, trava so por CPM'\r                                                               +
                  ELSE format(', retencao 3s %s%% (base %s%%)',\r                                                                                                +
                         to_char(v_play_c, 'FM990D0'), to_char(k.play3s_base_pct, 'FM990D0')) END);\r                                                            +
           RETURN NEXT;\r                                                                                                                                        +
         ELSIF v_cpm_c > k.cpm_base * 1.3 THEN\r                                                                                                                 +
           severidade := 'MEDIA'; campanha := r.nome_candidato; tipo := 'cpm_campanha_alta';\r                                                                   +
           mensagem := format('"%s": CPM ontem R$ %s (base R$ %s, +%s%%), mas a retencao 3s segurou (%s%% vs. base %s%%). Pode seguir escalando, com cautela.',\r+
             k.campanha_nome, to_char(v_cpm_c, 'FM999G990D00'), to_char(k.cpm_base, 'FM999G990D00'),\r                                                           +
             round((v_cpm_c / k.cpm_base - 1) * 100),\r                                                                                                          +
             COALESCE(to_char(v_play_c, 'FM990D0'), 's/d'), to_char(k.play3s_base_pct, 'FM990D0'));\r                                                            +
           RETURN NEXT;\r                                                                                                                                        +
         END IF;\r                                                                                                                                               +
       END LOOP;\r                                                                                                                                               +
 \r                                                                                                                                                              +
     ELSE\r                                                                                                                                                      +
       ---------------------------------------------------------------------\r                                                                                   +
       -- Campanha sem plano: alertas agregados de antes (27/27b), com a\r                                                                                       +
       -- retencao 3s corrigida para dividir so por impressoes de video.\r                                                                                       +
       ---------------------------------------------------------------------\r                                                                                   +
       SELECT COALESCE(avg(gasto_dia), 0) INTO v_gasto_recente FROM (\r                                                                                          +
         SELECT data, sum(gasto) AS gasto_dia FROM public.midia_fato_dia\r                                                                                       +
         WHERE conta_id = r.conta_id AND grao = 'posicionamento' AND data BETWEEN v_hoje - 3 AND v_hoje - 1\r                                                    +
         GROUP BY data\r                                                                                                                                         +
       ) x;\r                                                                                                                                                    +
 \r                                                                                                                                                              +
       v_restante := v_orcamento - v_gasto_total;\r                                                                                                              +
 \r                                                                                                                                                              +
       IF v_dias_restantes > 0 THEN\r                                                                                                                            +
         v_necessario_dia := v_restante / v_dias_restantes;\r                                                                                                    +
 \r                                                                                                                                                              +
         IF v_gasto_recente < v_necessario_dia * 0.7 THEN\r                                                                                                      +
           severidade := 'MEDIA'; campanha := r.nome_candidato; tipo := 'ritmo_abaixo';\r                                                                        +
           mensagem := format(\r                                                                                                                                 +
             'Ritmo atual R$ %s/dia; precisa de R$ %s/dia pra usar o orcamento ate 01/10 (%s dias de veiculacao, contando hoje). No ritmo atual, sobra R$ %s.',\r+
             to_char(v_gasto_recente, 'FM999G990D00'), to_char(v_necessario_dia, 'FM999G990D00'),\r                                                              +
             v_dias_restantes, to_char(v_restante - v_gasto_recente * v_dias_restantes, 'FM999G990D00'));\r                                                      +
           RETURN NEXT;\r                                                                                                                                        +
         ELSIF v_gasto_recente > v_necessario_dia * 1.5 THEN\r                                                                                                   +
           severidade := 'MEDIA'; campanha := r.nome_candidato; tipo := 'ritmo_acima';\r                                                                         +
           mensagem := format(\r                                                                                                                                 +
             'Ritmo atual R$ %s/dia, acima do necessario (R$ %s/dia) -- orcamento pode acabar antes de 01/10.',\r                                                +
             to_char(v_gasto_recente, 'FM999G990D00'), to_char(v_necessario_dia, 'FM999G990D00'));\r                                                             +
           RETURN NEXT;\r                                                                                                                                        +
         END IF;\r                                                                                                                                               +
       END IF;\r                                                                                                                                                 +
 \r                                                                                                                                                              +
       SELECT COALESCE(sum(gasto) / NULLIF(sum(impressoes), 0) * 1000, 0) INTO v_cpm_recente\r                                                                   +
       FROM public.midia_fato_dia WHERE conta_id = r.conta_id AND grao = 'posicionamento'\r                                                                      +
         AND data BETWEEN v_hoje - 3 AND v_hoje - 1;\r                                                                                                           +
       SELECT COALESCE(sum(gasto) / NULLIF(sum(impressoes), 0) * 1000, 0) INTO v_cpm_base\r                                                                      +
       FROM public.midia_fato_dia WHERE conta_id = r.conta_id AND grao = 'posicionamento'\r                                                                      +
         AND data BETWEEN v_hoje - 17 AND v_hoje - 4;\r                                                                                                          +
 \r                                                                                                                                                              +
       IF v_cpm_base > 0 AND v_cpm_recente > v_cpm_base * 1.3 THEN\r                                                                                             +
         severidade := 'MEDIA'; campanha := r.nome_candidato; tipo := 'cpm_alta';\r                                                                              +
         mensagem := format('CPM subiu de R$ %s pra R$ %s (+%s%%) nos ultimos 3 dias.',\r                                                                        +
           to_char(v_cpm_base, 'FM999G990D00'), to_char(v_cpm_recente, 'FM999G990D00'),\r                                                                        +
           round((v_cpm_recente / v_cpm_base - 1) * 100));\r                                                                                                     +
         RETURN NEXT;\r                                                                                                                                          +
       END IF;\r                                                                                                                                                 +
 \r                                                                                                                                                              +
       SELECT COALESCE(sum(cliques)::numeric / NULLIF(sum(impressoes), 0) * 100, 0) INTO v_ctr_recente\r                                                         +
       FROM public.midia_fato_dia WHERE conta_id = r.conta_id AND grao = 'posicionamento'\r                                                                      +
         AND data BETWEEN v_hoje - 3 AND v_hoje - 1;\r                                                                                                           +
       SELECT COALESCE(sum(cliques)::numeric / NULLIF(sum(impressoes), 0) * 100, 0) INTO v_ctr_base\r                                                            +
       FROM public.midia_fato_dia WHERE conta_id = r.conta_id AND grao = 'posicionamento'\r                                                                      +
         AND data BETWEEN v_hoje - 17 AND v_hoje - 4;\r                                                                                                          +
 \r                                                                                                                                                              +
       IF v_ctr_base > 0 AND v_ctr_recente < v_ctr_base * 0.75 THEN\r                                                                                            +
         severidade := 'MEDIA'; campanha := r.nome_candidato; tipo := 'ctr_queda';\r                                                                             +
         mensagem := format('CTR caiu de %s%% pra %s%% (-%s%%) nos ultimos 3 dias.',\r                                                                           +
           to_char(v_ctr_base, 'FM999D00'), to_char(v_ctr_recente, 'FM999D00'),\r                                                                                +
           round((1 - v_ctr_recente / v_ctr_base) * 100));\r                                                                                                     +
         RETURN NEXT;\r                                                                                                                                          +
       END IF;\r                                                                                                                                                 +
 \r                                                                                                                                                              +
       SELECT COALESCE(sum(video_plays_3s)::numeric\r                                                                                                            +
                / NULLIF(sum(impressoes) FILTER (WHERE video_plays_3s IS NOT NULL), 0) * 100, 0) INTO v_ret_recente\r                                            +
       FROM public.midia_fato_dia WHERE conta_id = r.conta_id AND grao = 'posicionamento'\r                                                                      +
         AND data BETWEEN v_hoje - 3 AND v_hoje - 1;\r                                                                                                           +
       SELECT COALESCE(sum(video_plays_3s)::numeric\r                                                                                                            +
                / NULLIF(sum(impressoes) FILTER (WHERE video_plays_3s IS NOT NULL), 0) * 100, 0) INTO v_ret_base\r                                               +
       FROM public.midia_fato_dia WHERE conta_id = r.conta_id AND grao = 'posicionamento'\r                                                                      +
         AND data BETWEEN v_hoje - 17 AND v_hoje - 4;\r                                                                                                          +
 \r                                                                                                                                                              +
       IF v_ret_base > 0 AND v_ret_recente < v_ret_base * 0.8 THEN\r                                                                                             +
         severidade := 'BAIXA'; campanha := r.nome_candidato; tipo := 'retencao_queda';\r                                                                        +
         mensagem := format('Retencao 3s caiu de %s%% pra %s%% (-%s%%) nos ultimos 3 dias.',\r                                                                   +
           to_char(v_ret_base, 'FM999D00'), to_char(v_ret_recente, 'FM999D00'),\r                                                                                +
           round((1 - v_ret_recente / v_ret_base) * 100));\r                                                                                                     +
         RETURN NEXT;\r                                                                                                                                          +
       END IF;\r                                                                                                                                                 +
     END IF;\r                                                                                                                                                   +
   END LOOP;\r                                                                                                                                                   +
 \r                                                                                                                                                              +
   FOR r IN\r                                                                                                                                                    +
     SELECT c.nome_candidato FROM public.campanhas c\r                                                                                                           +
     WHERE c.status = 'ativa'\r                                                                                                                                  +
       AND NOT EXISTS (SELECT 1 FROM public.midia_conta mc WHERE mc.campanha_id = c.id AND mc.ativa)\r                                                           +
   LOOP\r                                                                                                                                                        +
     severidade := 'INFO'; campanha := r.nome_candidato; tipo := 'sem_conta_midia';\r                                                                            +
     mensagem := 'Sem conta de midia paga conectada -- fora do alcance destes alertas.';\r                                                                       +
     RETURN NEXT;\r                                                                                                                                              +
   END LOOP;\r                                                                                                                                                   +
 END;\r                                                                                                                                                          +
 $function$                                                                                                                                                      +
 

