-- Rollback de 26_cache_rpcs_pesadas_20260924.sql (+ 26b_ + 26c_, mesmo dia).
-- Restaura o corpo ORIGINAL (pre-cache) das duas funcoes, byte-a-byte igual
-- ao que "pg_get_functiondef" devolveu antes da mudanca (capturado em
-- C:\RadarEleitoral\operacao\def_historico.sql e def_cruzamento.sql), e
-- remove todos os objetos novos (tabelas de cache, funcoes _live, refresh).

\set ON_ERROR_STOP on
BEGIN;

CREATE OR REPLACE FUNCTION public.fn_radar2_historico_por_nome(p_uf text, p_nome text)
 RETURNS TABLE(ano smallint, cargo text, nome text, numero text, partido text, votos bigint)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  termos text[];
  filtro text;
BEGIN
  -- pega os dois nomes mais longos: sobrenomes raros discriminam melhor
  SELECT array_agg(p ORDER BY length(p) DESC)
    INTO termos
  FROM unnest(string_to_array(upper(unaccent_simples(p_nome)), ' ')) AS p
  WHERE length(p) > 3
    AND p NOT IN ('DOS','DAS','JUNIOR','FILHO','NETO','SOBRINHO');

  IF termos IS NULL OR array_length(termos, 1) = 0 THEN RETURN; END IF;
  filtro := '%' || termos[1] || '%';

  RETURN QUERY
  SELECT v.ano_eleicao, v.ds_cargo, max(v.nm_candidato), max(v.nr_candidato),
         max(v.sg_partido), sum(v.qt_votos)::bigint
  FROM public.tse_votacao_secao v
  WHERE v.sg_uf = upper(p_uf)
    AND upper(unaccent_simples(v.nm_candidato)) LIKE filtro
  GROUP BY v.ano_eleicao, v.ds_cargo, v.nm_candidato
  ORDER BY 1 DESC;
END $function$;

CREATE OR REPLACE FUNCTION public.fn_radar2_cruzamento_trafego_avancado(p_campanha_id uuid)
 RETURNS TABLE(municipio text, uf text, seguidores_ig integer, pct_audiencia_ig numeric, eleitoras_tse_alvo bigint, taxa_penetracao_pct numeric, votos_concorrentes_nicho integer, principal_concorrente text, lat_centroide numeric, lon_centroide numeric, raio_meta_ads_km numeric, orcamento_recomendado numeric, meta_votos integer, cpv_alvo numeric, acao_trafego_recomendada text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_uf text;
    v_nome_cand text;
    v_tem_ig boolean := false;
BEGIN
    -- Declaracao correta de v_nome_cand e v_uf
    SELECT COALESCE(c.sg_uf, 'SP'), COALESCE(c.nome_urna, c.nome_candidato)
    INTO v_uf, v_nome_cand
    FROM public.campanhas c
    WHERE c.id = p_campanha_id;

    SELECT EXISTS (
        SELECT 1 FROM public.instagram_audiencia a
        WHERE a.campanha_id = p_campanha_id
          AND a.cidades IS NOT NULL
          AND jsonb_typeof(a.cidades) = 'array'
          AND jsonb_array_length(a.cidades) > 0
    ) INTO v_tem_ig;

    RETURN QUERY
    WITH plano AS (
        SELECT * FROM public.fn_radar2_plano_midia_recomendado(p_campanha_id)
    ),
    matriz AS (
        SELECT * FROM public.fn_radar2_matriz_trafego(p_campanha_id)
    ),
    tot_matriz AS (
        SELECT NULLIF(SUM(m.seguidores_ig), 0)::numeric AS soma_audiencia FROM matriz m
    ),
    -- Demografia ESTRITA: Mulheres de 25 a 54 anos conforme perfil eleitorado TSE
    tse_pop AS (
        SELECT
            m.nm_municipio::text AS mun_nome,
            SUM(p.qt_eleitores)::bigint AS total_eleitoras
        FROM public.tse_perfil_eleitorado p
        JOIN (
            SELECT DISTINCT cd_municipio::integer AS cd_mun, nm_municipio
            FROM public.tse_locais_votacao
            WHERE sg_uf = v_uf
        ) m ON m.cd_mun = p.cd_municipio
        WHERE p.sg_uf = v_uf
          AND (
            p.ano_eleicao = 2024
            OR (p.ano_eleicao = 2022 AND NOT EXISTS (SELECT 1 FROM public.tse_perfil_eleitorado WHERE sg_uf = v_uf AND ano_eleicao = 2024))
          )
          AND p.ds_genero = 'FEMININO'
          AND p.ds_faixa_etaria IN ('25 a 29 anos', '30 a 34 anos', '35 a 39 anos', '40 a 44 anos', '45 a 49 anos', '50 a 54 anos')
        GROUP BY m.nm_municipio
    ),
    geo_polos AS (
        SELECT
            l.nm_municipio::text AS mun_nome,
            ROUND(AVG(l.latitude), 6)::numeric AS lat_med,
            ROUND(AVG(l.longitude), 6)::numeric AS lon_med
        FROM public.tse_locais_votacao l
        WHERE l.sg_uf = v_uf AND l.latitude IS NOT NULL
        GROUP BY l.nm_municipio
    ),
    concorrentes_geo AS (
        SELECT
            UPPER(TRIM(g.nm_municipio))::text AS mun_nome,
            SUM(g.total_votos)::integer AS votos_nicho,
            (ARRAY_AGG(g.nome_urna ORDER BY g.total_votos DESC))[1]::text AS top_concorrente
        FROM public.candidato_concorrentes_geo_resumo g
        WHERE g.campanha_id = p_campanha_id
        GROUP BY UPPER(TRIM(g.nm_municipio))
    ),
    concorrentes_geral AS (
        SELECT
            (ARRAY_AGG(COALESCE(c.nome_urna, c.nome) ORDER BY c.votos_referencia DESC NULLS LAST))[1]::text AS top_geral
        FROM public.candidato_concorrentes c
        WHERE c.campanha_id = p_campanha_id
    )
    SELECT
        p.municipio::text,
        p.uf::text,
        m.seguidores_ig::integer,
        CASE
          WHEN tm.soma_audiencia IS NOT NULL AND m.seguidores_ig IS NOT NULL
          THEN ROUND((m.seguidores_ig::numeric / tm.soma_audiencia) * 100, 1)::numeric
          ELSE NULL::numeric
        END AS pct_audiencia_ig,
        COALESCE(t.total_eleitoras, 0)::bigint AS eleitoras_tse_alvo,
        CASE
            WHEN m.seguidores_ig IS NOT NULL AND COALESCE(t.total_eleitoras, 0) > 0
            THEN ROUND((m.seguidores_ig::numeric / t.total_eleitoras) * 100, 2)
            ELSE NULL::numeric
        END AS taxa_penetracao_pct,
        cg.votos_nicho::integer AS votos_concorrentes_nicho,
        -- Sem nomes hardcoded de terceiros
        COALESCE(cg.top_concorrente, c_geral.top_geral)::text AS principal_concorrente,
        g.lat_med::numeric AS lat_centroide,
        g.lon_med::numeric AS lon_centroide,
        CASE WHEN UPPER(TRIM(p.municipio)) IN ('SÃO PAULO', 'RIO DE JANEIRO') THEN 4.0 ELSE 6.0 END::numeric AS raio_meta_ads_km,
        p.orcamento_recomendado::numeric,
        p.meta_votos_praca::integer AS meta_votos,
        p.cpv_alvo::numeric,
        CASE
            WHEN COALESCE(m.seguidores_ig, 0) >= 50000 THEN 'ALTA DENSIDADE: Retargeting de Envolvidos + LAL 1% + Fundo de Funil'
            WHEN COALESCE(cg.votos_nicho, 0) >= 2000 THEN 'ZONA DE ABSORÇÃO: Conquistar Eleitores de Concorrentes via Anúncios Temáticos'
            ELSE 'EXPANSÃO DE MARCA: Vídeos de Atração + Reconhecimento nos Polos Eleitorais'
        END::text AS acao_trafego_recomendada
    FROM plano p
    JOIN matriz m ON UPPER(TRIM(m.municipio)) = UPPER(TRIM(p.municipio))
    CROSS JOIN tot_matriz tm
    LEFT JOIN tse_pop t ON UPPER(TRIM(t.mun_nome)) = UPPER(TRIM(p.municipio))
    LEFT JOIN geo_polos g ON UPPER(TRIM(g.mun_nome)) = UPPER(TRIM(p.municipio))
    LEFT JOIN concorrentes_geo cg ON cg.mun_nome = UPPER(TRIM(p.municipio))
    CROSS JOIN concorrentes_geral c_geral
    ORDER BY COALESCE(p.orcamento_recomendado, m.score_prioridade) DESC;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.fn_radar2_historico_por_nome(text, text)
  TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.fn_radar2_cruzamento_trafego_avancado(uuid)
  TO anon, authenticated, service_role;

DROP FUNCTION IF EXISTS public.fn_radar2_refresh_cache_pesadas();
DROP FUNCTION IF EXISTS public.fn_radar2_historico_por_nome_live(text, text);
DROP FUNCTION IF EXISTS public.fn_radar2_cruzamento_trafego_avancado_live(uuid);
DROP TABLE IF EXISTS public.cache_historico_por_nome;
DROP TABLE IF EXISTS public.cache_historico_por_nome_vazio;
DROP TABLE IF EXISTS public.cache_cruzamento_trafego_avancado;

COMMIT;

NOTIFY pgrst, 'reload schema';
