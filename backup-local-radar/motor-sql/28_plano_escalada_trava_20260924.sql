-- 28 (24/09/2026): plano de escalada do trafego pago da Natthalia + trava de CPM
-- por campanha. Autorizacao: Theo, 24/09 -- "vamos seguir as suas recomendacoes"
-- (cenario moderado: escalar em degraus, com trava).
--
-- Por que trava POR CAMPANHA e nao no CPM da conta: a alta de 41% no CPM da conta
-- (R$ 4,03 -> R$ 5,68) e quase toda efeito de mix. As campanhas que ja rodavam
-- antes de 21/09 foram de R$ 3,47 para R$ 3,85 (+11%); as campanhas novas de
-- engajamento entraram com CPM medio de R$ 7,65 e responderam por R$ 9.531 dos
-- R$ 14.714 gastos em 21-23/09. Uma trava no CPM agregado confundiria mudanca de
-- mix com leilao encarecendo. Pelo mesmo motivo, para campanha com plano, os
-- alertas agregados de CPM/CTR/retencao da conta sao substituidos pela leitura
-- por campanha (CPM sempre junto com retencao 3s -- regra do HANDOFF).
--
-- Objetos novos:
--   midia_plano_escalada           -- alvo de gasto real por dia (24/09 a 01/10)
--   midia_plano_escalada_campanha  -- papel de cada campanha Meta + base de CPM e
--                                     retencao 3s (21-23/09, calculada do dado)
-- Funcao: fn_radar2_alertas_diarios() ganha aderencia ao plano, trava por
-- campanha e guarda do prazo de 01/10 (lembrete em 30/09 e 01/10; alerta se
-- aparecer gasto depois de 01/10).
--
-- O modulo continua SOMENTE LEITURA na Meta: nada aqui mexe em orcamento de
-- anuncio. Quem executa e o Thiago.
--
-- Rollback: rollback_28_plano_escalada_trava_20260924.sql

\set ON_ERROR_STOP on
BEGIN;

CREATE TABLE public.midia_plano_escalada (
  campanha_id uuid NOT NULL REFERENCES public.campanhas(id),
  data        date NOT NULL,
  gasto_alvo  numeric(12,2) NOT NULL CHECK (gasto_alvo >= 0),
  origem      text NOT NULL,
  criado_em   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (campanha_id, data)
);

CREATE TABLE public.midia_plano_escalada_campanha (
  campanha_id      uuid NOT NULL REFERENCES public.campanhas(id),
  campanha_id_ext  text NOT NULL,
  campanha_nome    text NOT NULL,
  papel            text NOT NULL CHECK (papel IN ('escalar','manter','avaliar_corte')),
  cpm_base         numeric(10,2),
  play3s_base_pct  numeric(6,2),
  janela_base      text NOT NULL,
  criado_em        timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (campanha_id, campanha_id_ext)
);

REVOKE ALL ON public.midia_plano_escalada, public.midia_plano_escalada_campanha FROM anon, authenticated;

-- Plano: degraus de ~6% a 18% ao dia, crescimento concentrado no inicio
-- (para a fase de aprendizado assentar antes da reta final). Soma = R$ 69.500,
-- contra R$ 69.955 restantes em 24/09 07:00.
INSERT INTO public.midia_plano_escalada (campanha_id, data, gasto_alvo, origem) VALUES
  ('da2be10c-39b1-4f10-91cc-c6df67db32d3', '2026-09-24',  5500, 'plano moderado 24/09 (Theo aprovou)'),
  ('da2be10c-39b1-4f10-91cc-c6df67db32d3', '2026-09-25',  6500, 'plano moderado 24/09 (Theo aprovou)'),
  ('da2be10c-39b1-4f10-91cc-c6df67db32d3', '2026-09-26',  7500, 'plano moderado 24/09 (Theo aprovou)'),
  ('da2be10c-39b1-4f10-91cc-c6df67db32d3', '2026-09-27',  8500, 'plano moderado 24/09 (Theo aprovou)'),
  ('da2be10c-39b1-4f10-91cc-c6df67db32d3', '2026-09-28',  9300, 'plano moderado 24/09 (Theo aprovou)'),
  ('da2be10c-39b1-4f10-91cc-c6df67db32d3', '2026-09-29', 10000, 'plano moderado 24/09 (Theo aprovou)'),
  ('da2be10c-39b1-4f10-91cc-c6df67db32d3', '2026-09-30', 10800, 'plano moderado 24/09 (Theo aprovou)'),
  ('da2be10c-39b1-4f10-91cc-c6df67db32d3', '2026-10-01', 11400, 'plano moderado 24/09 (Theo aprovou)');

-- Papel e base de cada campanha Meta, calculados do proprio dado (21-23/09,
-- grao='posicionamento'; retencao 3s so sobre impressoes de linhas com video).
INSERT INTO public.midia_plano_escalada_campanha
  (campanha_id, campanha_id_ext, campanha_nome, papel, cpm_base, play3s_base_pct, janela_base)
SELECT mc.campanha_id, f.campanha_id_ext, max(f.campanha_nome),
       CASE WHEN f.campanha_id_ext IN ('120251233566420189',   -- Assedio_Juiz
                                       '120251125398900189',   -- Reconhecimento nome e numero
                                       '120251270496830189')   -- Professora ansiedade (Copia)
            THEN 'escalar'
            WHEN f.campanha_id_ext = '120251252356470189'      -- NATH_7711_VIOLENCIA_POLITICA
            THEN 'avaliar_corte'
            ELSE 'manter' END,
       round(sum(f.gasto) / NULLIF(sum(f.impressoes), 0) * 1000, 2),
       round(sum(f.video_plays_3s)::numeric
             / NULLIF(sum(f.impressoes) FILTER (WHERE f.video_plays_3s IS NOT NULL), 0) * 100, 2),
       '21-23/09/2026'
FROM public.midia_fato_dia f
JOIN public.midia_conta mc ON mc.id = f.conta_id
WHERE mc.campanha_id = 'da2be10c-39b1-4f10-91cc-c6df67db32d3'
  AND f.grao = 'posicionamento'
  AND f.data BETWEEN '2026-09-21' AND '2026-09-23'
GROUP BY mc.campanha_id, f.campanha_id_ext
HAVING sum(f.gasto) > 0;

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
    FROM public.midia_fato_dia WHERE conta_id = r.conta_id AND grao = 'posicionamento';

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

REVOKE EXECUTE ON FUNCTION public.fn_radar2_alertas_diarios() FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fn_radar2_alertas_diarios() TO service_role;

COMMIT;
