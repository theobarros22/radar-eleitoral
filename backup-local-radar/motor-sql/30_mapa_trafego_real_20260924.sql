-- 30 (24/09/2026): camada de tráfego pago do mapa (Seção C) passa a mostrar a
-- SEGMENTAÇÃO REAL de cada conjunto no Meta + o gasto real dos últimos 7 dias.
-- Pedido do Theo: "o mapa mostra com precisão onde o tráfego pago está
-- alcançando?" -- não mostrava nada (RLS de ibge_municipios devolvia 0 linhas
-- para anon => coordenadas nulas) e a fonte era alocacao_orcamentaria, 6
-- lançamentos manuais de 20/09 (R$ 792 de R$ 22.642 gastos em 7 dias).
--
-- Limite do Meta: não existe entrega por cidade. O que o mapa mostra agora é
-- para ONDE cada conjunto está mirando (cidade, raio, ponto) e quanto ele
-- gastou. Verba de conjunto com várias cidades não é dividida entre elas;
-- verba estadual/nacional não vira ponto (vai no selo do mapa).
--
-- Objetos:
--   midia_conjunto_alvo                -- segmentação por conjunto (coletor_alvo.py)
--   migracao_backup_funcoes            -- corpo antigo das funções trocadas aqui
--   fn_radar2_midia_geo_pago(uuid,bpchar) -- reescrita, SECURITY DEFINER, mesmo formato
--   fn_radar2_alertas_diarios()        -- + datas de término antes/depois de 01/10
--
-- Rollback: rollback_30_mapa_trafego_real_20260924.sql

\set ON_ERROR_STOP on
BEGIN;

CREATE TABLE IF NOT EXISTS public.migracao_backup_funcoes (
  migracao  text NOT NULL,
  funcao    regprocedure NOT NULL,
  definicao text NOT NULL,
  salvo_em  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (migracao, funcao)
);
REVOKE ALL ON public.migracao_backup_funcoes FROM anon, authenticated;

INSERT INTO public.migracao_backup_funcoes (migracao, funcao, definicao)
VALUES
  ('30', 'public.fn_radar2_midia_geo_pago(uuid,character)'::regprocedure,
         pg_get_functiondef('public.fn_radar2_midia_geo_pago(uuid,character)'::regprocedure)),
  ('30', 'public.fn_radar2_alertas_diarios()'::regprocedure,
         pg_get_functiondef('public.fn_radar2_alertas_diarios()'::regprocedure));

CREATE TABLE public.midia_conjunto_alvo (
  conta_id         uuid NOT NULL REFERENCES public.midia_conta(id),
  conjunto_id_ext  text NOT NULL,
  conjunto_nome    text,
  campanha_id_ext  text,
  campanha_nome    text,
  status_efetivo   text,
  inicio           timestamptz,
  fim              timestamptz,
  orcamento_diario numeric(12,2),
  orcamento_total  numeric(12,2),
  alvo             jsonb NOT NULL,
  gasto_janela     numeric(12,2),
  janela_ini       date,
  janela_fim       date,
  coletado_em      timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (conta_id, conjunto_id_ext)
);
REVOKE ALL ON public.midia_conjunto_alvo FROM anon, authenticated;

-- Nome de UF a partir da "region" que o Meta devolve em cada cidade
CREATE OR REPLACE FUNCTION public.fn_radar2_uf_meta(p_regiao text, p_padrao text DEFAULT 'SP')
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT COALESCE((
    SELECT uf FROM (VALUES
      ('ACRE','AC'),('ALAGOAS','AL'),('AMAPA','AP'),('AMAZONAS','AM'),('BAHIA','BA'),
      ('CEARA','CE'),('DISTRITO FEDERAL','DF'),('ESPIRITO SANTO','ES'),('GOIAS','GO'),
      ('MARANHAO','MA'),('MATO GROSSO','MT'),('MATO GROSSO DO SUL','MS'),('MINAS GERAIS','MG'),
      ('PARA','PA'),('PARAIBA','PB'),('PARANA','PR'),('PERNAMBUCO','PE'),('PIAUI','PI'),
      ('RIO DE JANEIRO','RJ'),('RIO GRANDE DO NORTE','RN'),('RIO GRANDE DO SUL','RS'),
      ('RONDONIA','RO'),('RORAIMA','RR'),('SANTA CATARINA','SC'),('SAO PAULO','SP'),
      ('SERGIPE','SE'),('TOCANTINS','TO')
    ) m(nome, uf)
    WHERE m.nome = btrim(regexp_replace(upper(public.unaccent_simples(COALESCE(p_regiao, ''))), '\s*\(STATE\)\s*', '', 'g'))
  ), p_padrao);
$function$;

-- Normalização de nome de município igual à de ibge_municipios.nm_municipio_norm
CREATE OR REPLACE FUNCTION public.fn_radar2_norm_municipio(p text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT regexp_replace(btrim(upper(translate(public.unaccent_simples(COALESCE(p, '')), '''-', '  '))), '\s+', ' ', 'g');
$function$;

CREATE OR REPLACE FUNCTION public.fn_radar2_midia_geo_pago(p_campanha_id uuid, p_uf character DEFAULT 'SP'::bpchar)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
WITH contas AS (
  SELECT mc.id FROM public.midia_conta mc WHERE mc.campanha_id = p_campanha_id
),
gasto AS (   -- gasto real por conjunto, últimos 7 dias (hoje parcial incluso)
  SELECT f.conta_id, f.conjunto_id_ext, sum(f.gasto) AS g7
  FROM public.midia_fato_dia f
  JOIN contas c ON c.id = f.conta_id
  WHERE f.grao = 'posicionamento' AND f.data >= current_date - 6
  GROUP BY 1, 2
  HAVING sum(f.gasto) > 0
),
conj AS (
  SELECT a.*, g.g7,
         (SELECT count(*) FROM jsonb_array_elements(COALESCE(a.alvo->'geo_locations'->'cities', '[]'::jsonb)))
       + (SELECT count(*) FROM jsonb_array_elements(COALESCE(a.alvo->'geo_locations'->'custom_locations', '[]'::jsonb))) AS n_locais
  FROM public.midia_conjunto_alvo a
  JOIN gasto g ON g.conta_id = a.conta_id AND g.conjunto_id_ext = a.conjunto_id_ext
  WHERE a.status_efetivo = 'ACTIVE' AND (a.fim IS NULL OR a.fim > now())   -- so o que esta rodando agora (30b)
),
alvo_cidade AS (
  SELECT c.conjunto_id_ext, 'cidade'::text AS tipo,
         x->>'name' AS nome_meta,
         public.fn_radar2_uf_meta(x->>'region', p_uf::text) AS uf,
         CASE WHEN x ? 'radius'
              THEN round((x->>'radius')::numeric * CASE WHEN x->>'distance_unit' = 'mile' THEN 1.609344 ELSE 1 END, 1) END AS raio_km,
         NULL::numeric AS lat, NULL::numeric AS lon
  FROM conj c, jsonb_array_elements(COALESCE(c.alvo->'geo_locations'->'cities', '[]'::jsonb)) x
),
alvo_ponto AS (
  SELECT c.conjunto_id_ext, 'ponto'::text AS tipo, NULL::text AS nome_meta, NULL::text AS uf,
         round((x->>'radius')::numeric * CASE WHEN x->>'distance_unit' = 'mile' THEN 1.609344 ELSE 1 END, 1) AS raio_km,
         (x->>'latitude')::numeric AS lat, (x->>'longitude')::numeric AS lon
  FROM conj c, jsonb_array_elements(COALESCE(c.alvo->'geo_locations'->'custom_locations', '[]'::jsonb)) x
),
locais AS (
  SELECT ac.conjunto_id_ext, ac.tipo, ac.raio_km,
         COALESCE(ib.nm_municipio, ac.nome_meta) AS municipio,
         ib.latitude AS lat, ib.longitude AS lon
  FROM alvo_cidade ac
  LEFT JOIN public.ibge_municipios ib
    ON ib.sg_uf = ac.uf AND ib.nm_municipio_norm = public.fn_radar2_norm_municipio(ac.nome_meta)
  UNION ALL
  SELECT ap.conjunto_id_ext, ap.tipo, ap.raio_km,
         'Ponto ' || to_char(ap.raio_km, 'FM990D0') || ' km perto de ' ||
           COALESCE((SELECT ib.nm_municipio FROM public.ibge_municipios ib
                     WHERE ib.latitude IS NOT NULL
                     ORDER BY (ib.latitude - ap.lat)^2 + (ib.longitude - ap.lon)^2 LIMIT 1), '?'),
         ap.lat, ap.lon
  FROM alvo_ponto ap
),
lanc AS (
  SELECT l.municipio, l.lat, l.lon, l.tipo, l.raio_km, c.conjunto_id_ext, c.g7,
         jsonb_build_object(
           'valor', round(c.g7, 2),
           'campanha', c.campanha_nome,
           'conjunto', c.conjunto_nome,
           'raioKm', l.raio_km,
           'compartilhadoCom', GREATEST(c.n_locais - 1, 0),
           'fim', c.fim,
           'observacao',
             'Campanha ' || COALESCE(c.campanha_nome, '?') || ' · conjunto ' || COALESCE(c.conjunto_nome, '?') ||
             ' · alvo: ' || CASE WHEN l.tipo = 'ponto' THEN 'raio de ' || to_char(l.raio_km, 'FM990D0') || ' km'
                                 WHEN l.raio_km IS NOT NULL THEN 'cidade + ' || to_char(l.raio_km, 'FM990D0') || ' km'
                                 ELSE 'cidade' END ||
             CASE WHEN c.n_locais > 1 THEN ' · verba do conjunto dividida com mais ' || (c.n_locais - 1) || ' local(is), sem separação por cidade no Meta' ELSE ' · conjunto exclusivo deste local' END ||
             ' · ' || CASE WHEN c.fim IS NULL THEN 'SEM data de término'
                           WHEN c.fim < now() THEN 'encerrado em ' || to_char(c.fim AT TIME ZONE 'America/Sao_Paulo', 'DD/MM HH24:MI')
                           ELSE 'roda até ' || to_char(c.fim AT TIME ZONE 'America/Sao_Paulo', 'DD/MM HH24:MI') END ||
             ' · gasto 7 dias do conjunto'
         ) AS item
  FROM locais l
  JOIN conj c ON c.conjunto_id_ext = l.conjunto_id_ext
),
por_local AS (
  SELECT municipio,
         max(lat) AS lat, max(lon) AS lon,
         sum(g7) AS total_bruto,
         array_remove(array_agg(DISTINCT raio_km), NULL) AS raios,
         jsonb_agg(item ORDER BY g7 DESC) AS lancamentos
  FROM lanc
  GROUP BY municipio
),
amplo AS (   -- estado inteiro / Brasil inteiro: não vira ponto no mapa
  SELECT CASE WHEN c.alvo->'geo_locations' ? 'countries' THEN 'nacional' ELSE 'estadual' END AS escopo,
         CASE WHEN c.alvo->'geo_locations' ? 'countries' THEN 'Brasil inteiro'
              ELSE 'Estado de ' || COALESCE((SELECT string_agg(public.fn_radar2_uf_meta(rg->>'name', p_uf::text), ', ')
                                          FROM jsonb_array_elements(c.alvo->'geo_locations'->'regions') rg), '?') || ' (inteiro)' END AS nome,
         c.g7,
         jsonb_build_object('valor', round(c.g7, 2), 'campanha', c.campanha_nome, 'conjunto', c.conjunto_nome,
                            'fim', c.fim,
                            'observacao', 'Campanha ' || COALESCE(c.campanha_nome, '?') || ' · conjunto ' || COALESCE(c.conjunto_nome, '?') ||
                                          ' · alvo amplo, sem ponto no mapa · gasto 7 dias do conjunto') AS item
  FROM conj c
  WHERE c.n_locais = 0
    AND (c.alvo->'geo_locations' ? 'regions' OR c.alvo->'geo_locations' ? 'countries')
)
SELECT COALESCE(jsonb_agg(o ORDER BY (o->>'totalBruto')::numeric DESC), '[]'::jsonb)
FROM (
  SELECT jsonb_build_object(
           'municipio', municipio,
           'coords', CASE WHEN lat IS NOT NULL THEN jsonb_build_array(lat, lon) END,
           'raiosKm', to_jsonb(raios),
           'totalBruto', round(total_bruto, 2),
           'totalBrutoNota', 'Soma do gasto de 7 dias dos conjuntos que miram este local -- conjunto com várias cidades conta inteiro em cada uma',
           'lancamentos', lancamentos,
           'semCoordenada', lat IS NULL,
           'escopo', 'local',
           'fonte', 'segmentacao_meta') AS o
  FROM por_local
  UNION ALL
  SELECT jsonb_build_object(
           'municipio', nome, 'coords', NULL, 'raiosKm', '[]'::jsonb,
           'totalBruto', round(sum(g7), 2),
           'lancamentos', jsonb_agg(item ORDER BY g7 DESC),
           'semCoordenada', false, 'escopo', escopo, 'fonte', 'segmentacao_meta')
  FROM amplo
  GROUP BY escopo, nome
) s;
$function$;

REVOKE ALL ON FUNCTION public.fn_radar2_midia_geo_pago(uuid, character) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.fn_radar2_midia_geo_pago(uuid, character) TO anon, authenticated, service_role;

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

REVOKE EXECUTE ON FUNCTION public.fn_radar2_alertas_diarios() FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fn_radar2_alertas_diarios() TO service_role;

COMMIT;

NOTIFY pgrst, 'reload schema';
