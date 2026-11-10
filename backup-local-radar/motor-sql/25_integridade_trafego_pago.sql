-- =============================================================================
-- RADAR ELEITORAL 2.0 — MIGRAÇÃO 25: INTEGRIDADE, DEMOGRAFIA E ZERO FABRICAÇÃO
-- Volare Intelligence
--
-- Objetivos:
-- 1. Declarar variáveis ausentes (v_nome_cand) em fn_radar2_cruzamento_trafego_avancado
--    e fn_radar2_pinos_meta_ads.
-- 2. Restaurar o filtro estrito de gênero (FEMININO) e faixa etária (25 a 54 anos)
--    na contagem demográfica de tse_perfil_eleitorado.
-- 3. Eliminar números e públicos inventados:
--    - Zero seguidores arbitrários (remover fallback de 100k; retornar NULL se ausente).
--    - Zero orçamento/meta fictícios (remover 100k/50k; retornar NULL se ausente).
--    - Zero público fabricado por fórmula fixa (remover seguidores_ig * 4.5; retornar NULL).
--    - Zero concorrentes inventados (remover Delegado Bruno Lima / Sargento Portugal hardcoded).
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. MATRIZ DE TRÁFEGO: Audiência Real do Instagram ou Centros Eleitorais TSE
-- -----------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.fn_radar2_matriz_trafego(uuid);
CREATE OR REPLACE FUNCTION public.fn_radar2_matriz_trafego(p_campanha_id uuid)
RETURNS TABLE (
    municipio text,
    uf text,
    seguidores_ig integer,
    pct_audiencia_ig numeric,
    votos_benchmarks_2022 integer,
    score_prioridade numeric,
    recomendacao_meta_ads text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO public, pg_temp
AS $$
DECLARE
  v_uf text;
  v_nome_cand text;
  v_tem_cidades_ig boolean := false;
  v_tot_seg bigint := 0;
BEGIN
  SELECT COALESCE(c.sg_uf, 'SP'), COALESCE(c.nome_urna, c.nome_candidato)
  INTO v_uf, v_nome_cand
  FROM public.campanhas c 
  WHERE c.id = p_campanha_id;

  -- Verifica se ha dados reais de distribuicao de cidades no Instagram
  SELECT EXISTS (
    SELECT 1 FROM public.instagram_audiencia a 
    WHERE a.campanha_id = p_campanha_id 
      AND a.cidades IS NOT NULL 
      AND jsonb_typeof(a.cidades) = 'array'
      AND jsonb_array_length(a.cidades) > 0
  ) INTO v_tem_cidades_ig;

  -- CASO 1: Instagram possui distribuicao territorial real
  IF v_tem_cidades_ig THEN
    SELECT COALESCE(SUM((elem->>'seguidores')::bigint), 0)
    INTO v_tot_seg
    FROM public.instagram_audiencia a,
         jsonb_array_elements(a.cidades) elem
    WHERE a.campanha_id = p_campanha_id;

    RETURN QUERY
    WITH raw_ig AS (
      SELECT 
        TRIM(REGEXP_REPLACE(elem->>'cidade', '\s*\([A-Z]{2}\)\s*$', '', 'i')) AS cidade_pura,
        COALESCE(NULLIF(elem->>'uf', ''), v_uf) AS cidade_uf,
        (elem->>'seguidores')::integer AS seg
      FROM public.instagram_audiencia a,
           jsonb_array_elements(a.cidades) elem
      WHERE a.campanha_id = p_campanha_id
    ),
    item AS (
      SELECT 
        r.cidade_pura::text AS mun_nome,
        r.cidade_uf::text AS mun_uf,
        r.seg::integer AS seg
      FROM raw_ig r
      WHERE r.seg > 0
    ),
    bench AS (
      SELECT 
        UPPER(TRIM(c.municipio)) AS mun_nome,
        SUM(c.votos_referencia)::integer AS tot_votos
      FROM public.candidato_concorrentes c
      WHERE c.campanha_id = p_campanha_id
      GROUP BY UPPER(TRIM(c.municipio))
    )
    SELECT
      i.mun_nome::text AS municipio,
      i.mun_uf::text AS uf,
      i.seg::integer AS seguidores_ig,
      CASE WHEN v_tot_seg > 0 THEN ROUND((i.seg::numeric / v_tot_seg) * 100, 1)::numeric ELSE NULL END AS pct_audiencia_ig,
      b.tot_votos::integer AS votos_benchmarks_2022,
      ROUND(
        (CASE WHEN v_tot_seg > 0 THEN (i.seg::numeric / v_tot_seg) * 60 ELSE 0 END) + 
        (CASE WHEN i.mun_uf = v_uf THEN 40 ELSE 10 END), 
        1
      )::numeric AS score_prioridade,
      CASE 
        WHEN i.seg >= 50000 THEN 'ALTA DENSIDADE: Retargeting Envolvidos IG + Anúncios de Retenção'
        WHEN i.seg >= 8000  THEN 'EXPANSÃO TÁTICA: Tráfego Localizado + Raio 5km Centros Urbanos'
        WHEN i.mun_uf = v_uf THEN 'IMPACTO REGIONAL: Prospecção de Novo Público + LAL 1% ' || v_uf
        ELSE 'MONITORAMENTO: Alcance Nacional de Marca'
      END::text AS recomendacao_meta_ads
    FROM item i
    LEFT JOIN bench b ON b.mun_nome = UPPER(TRIM(i.mun_nome))
    ORDER BY score_prioridade DESC, i.seg DESC;
    RETURN;
  END IF;

  -- CASO 2: Sem distribuicao de Instagram territorial -> Basear-se nos maiores polos eleitorais oficiais do TSE
  -- NUNCA fabricar seguidores: seguidores_ig e pct_audiencia_ig retornam NULL
  RETURN QUERY
  WITH pracas_top AS (
    SELECT 
      l.nm_municipio::text AS mun_nome,
      v_uf::text AS mun_uf,
      SUM(l.qtd_secoes)::bigint AS secoes_tot
    FROM public.tse_locais_votacao l
    WHERE l.sg_uf = v_uf AND l.latitude IS NOT NULL
    GROUP BY l.nm_municipio
    ORDER BY secoes_tot DESC
    LIMIT 12
  ),
  tot_secoes AS (
    SELECT COALESCE(SUM(secoes_tot), 1)::numeric AS soma_sec FROM pracas_top
  ),
  bench_mun AS (
    SELECT 
      UPPER(TRIM(c.municipio)) AS mun_nome,
      SUM(c.votos_referencia)::integer AS votos_ref
    FROM public.candidato_concorrentes c
    WHERE c.campanha_id = p_campanha_id
    GROUP BY UPPER(TRIM(c.municipio))
  )
  SELECT
    p.mun_nome::text AS municipio,
    p.mun_uf::text AS uf,
    NULL::integer AS seguidores_ig,
    NULL::numeric AS pct_audiencia_ig,
    b.votos_ref::integer AS votos_benchmarks_2022,
    ROUND(40 + ((p.secoes_tot::numeric / ts.soma_sec) * 60), 1)::numeric AS score_prioridade,
    CASE 
      WHEN (p.secoes_tot::numeric / ts.soma_sec) >= 0.20 THEN 'ALTA DENSIDADE ELEITORAL: Tráfego Geo-Localizado Polo Central + Raio TSE'
      WHEN (p.secoes_tot::numeric / ts.soma_sec) >= 0.08 THEN 'EXPANSÃO TÁTICA: Segmentação por Interesses + Drop-Pin 5km'
      ELSE 'PENETRAÇÃO REGIONAL: Reconhecimento de Marca & Vídeos de Proposta'
    END::text AS recomendacao_meta_ads
  FROM pracas_top p
  CROSS JOIN tot_secoes ts
  LEFT JOIN bench_mun b ON b.mun_nome = UPPER(TRIM(p.mun_nome))
  ORDER BY score_prioridade DESC;
END;
$$;


-- -----------------------------------------------------------------------------
-- 2. PLANO DE MÍDIA RECOMENDADO: Proporcional ao Orçamento Real Cadastrado
-- -----------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.fn_radar2_plano_midia_recomendado(uuid);
CREATE OR REPLACE FUNCTION public.fn_radar2_plano_midia_recomendado(p_campanha_id uuid)
RETURNS TABLE(
    municipio text,
    uf text,
    orcamento_recomendado numeric,
    meta_votos_praca integer,
    cpv_alvo numeric,
    publico_meta_ads_estimado integer,
    formato_principal text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO public, pg_temp
AS $$
DECLARE
  v_orcamento numeric;
  v_meta_votos integer;
  v_cpv numeric;
  v_uf text;
BEGIN
  SELECT c.orcamento, c.meta_votos, COALESCE(c.sg_uf, 'SP')
  INTO v_orcamento, v_meta_votos, v_uf
  FROM public.campanhas c WHERE c.id = p_campanha_id;

  -- Se orcamento ou meta nao foram definidos, nao inventar R$ 100.000 ou 50.000 votos
  IF v_orcamento IS NOT NULL AND v_meta_votos IS NOT NULL AND v_meta_votos > 0 THEN
    v_cpv := ROUND(v_orcamento / v_meta_votos, 2);
  ELSE
    v_cpv := NULL;
  END IF;

  RETURN QUERY
  WITH matriz AS (
    SELECT * FROM public.fn_radar2_matriz_trafego(p_campanha_id)
  ),
  tot AS (
    SELECT COALESCE(SUM(matriz.score_prioridade), 1) AS soma_score FROM matriz WHERE matriz.uf = v_uf
  )
  SELECT
    m.municipio::text,
    m.uf::text,
    CASE 
      WHEN v_orcamento IS NOT NULL AND v_orcamento > 0 
      THEN ROUND((v_orcamento * (m.score_prioridade / GREATEST(t.soma_score, 1))), 2)::numeric 
      ELSE NULL::numeric 
    END AS orcamento_recomendado,
    CASE 
      WHEN v_meta_votos IS NOT NULL AND v_meta_votos > 0 
      THEN ROUND((v_meta_votos * (m.score_prioridade / GREATEST(t.soma_score, 1))))::integer 
      ELSE NULL::integer 
    END AS meta_votos_praca,
    v_cpv::numeric AS cpv_alvo,
    -- Elimina formula ficticia seguidores * 4.5. Retorna NULL se nao ha mensuracao auditada da Meta
    NULL::integer AS publico_meta_ads_estimado,
    CASE 
      WHEN COALESCE(m.seguidores_ig, 0) >= 50000 THEN 'Reels Curtos + Carrossel de Propostas (Retargeting)'
      WHEN COALESCE(m.seguidores_ig, 0) >= 8000  THEN 'Vídeo Vertical 15s (Engajamento Local)'
      ELSE 'Carrossel de Apresentação (Alcance Geográfico)'
    END::text AS formato_principal
  FROM matriz m
  CROSS JOIN tot t
  WHERE m.uf = v_uf
  ORDER BY m.score_prioridade DESC;
END;
$$;


-- -----------------------------------------------------------------------------
-- 3. CRUZAMENTO AVANÇADO DE TRÁFEGO PAGO: Demografia Estrita e Sem Fabricação
-- -----------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.fn_radar2_cruzamento_trafego_avancado(uuid);
CREATE OR REPLACE FUNCTION public.fn_radar2_cruzamento_trafego_avancado(p_campanha_id uuid)
RETURNS TABLE (
    municipio text,
    uf text,
    seguidores_ig integer,
    pct_audiencia_ig numeric,
    eleitoras_tse_alvo bigint,
    taxa_penetracao_pct numeric,
    votos_concorrentes_nicho integer,
    principal_concorrente text,
    lat_centroide numeric,
    lon_centroide numeric,
    raio_meta_ads_km numeric,
    orcamento_recomendado numeric,
    meta_votos integer,
    cpv_alvo numeric,
    acao_trafego_recomendada text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO public, pg_temp
AS $$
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
$$;


-- -----------------------------------------------------------------------------
-- 4. PINOS E POLOS ELEITORAIS PARA DROP-PIN NO META ADS
-- -----------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.fn_radar2_pinos_meta_ads(uuid, text);
CREATE OR REPLACE FUNCTION public.fn_radar2_pinos_meta_ads(
    p_campanha_id uuid,
    p_municipio text DEFAULT NULL
)
RETURNS TABLE (
    municipio text,
    nr_zona smallint,
    colegio_polo text,
    endereco text,
    latitude numeric,
    longitude numeric,
    raio_km numeric,
    secoes_polo integer,
    meta_ads_drop_pin text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO public, pg_temp
AS $$
DECLARE
    v_uf text;
    v_nome_cand text;
BEGIN
    SELECT COALESCE(c.sg_uf, 'SP'), COALESCE(c.nome_urna, c.nome_candidato) 
    INTO v_uf, v_nome_cand 
    FROM public.campanhas c 
    WHERE c.id = p_campanha_id;

    RETURN QUERY
    WITH polos AS (
        SELECT 
            l.nm_municipio::text AS mun,
            l.nr_zona::smallint AS zona,
            l.nm_local::text AS local_nome,
            l.ds_endereco::text AS end_desc,
            ROUND(l.latitude, 6)::numeric AS lat,
            ROUND(l.longitude, 6)::numeric AS lon,
            SUM(l.qtd_secoes)::integer AS qtd_sec,
            ROW_NUMBER() OVER(PARTITION BY l.nm_municipio, l.nr_zona ORDER BY SUM(l.qtd_secoes) DESC) AS rnk
        FROM public.tse_locais_votacao l
        WHERE l.sg_uf = v_uf
          AND l.latitude IS NOT NULL
          AND (
              p_municipio IS NULL 
              OR UPPER(TRIM(l.nm_municipio)) = UPPER(TRIM(p_municipio))
          )
        GROUP BY l.nm_municipio, l.nr_zona, l.nm_local, l.ds_endereco, l.latitude, l.longitude
    )
    SELECT 
        p.mun::text AS municipio,
        p.zona::smallint AS nr_zona,
        p.local_nome::text AS colegio_polo,
        p.end_desc::text AS endereco,
        p.lat::numeric AS latitude,
        p.lon::numeric AS longitude,
        CASE WHEN p.mun IN ('SÃO PAULO', 'RIO DE JANEIRO') THEN 3.0 ELSE 4.0 END::numeric AS raio_km,
        p.qtd_sec::integer AS secoes_polo,
        (p.lat::text || ', ' || p.lon::text || ' (' || CASE WHEN p.mun IN ('SÃO PAULO', 'RIO DE JANEIRO') THEN '3' ELSE '4' END || 'km)')::text AS meta_ads_drop_pin
    FROM polos p
    WHERE p.rnk = 1
    ORDER BY p.mun, p.qtd_sec DESC;
END;
$$;


-- -----------------------------------------------------------------------------
-- 5. ESTRATÉGIA E BENCHMARKS DE CONCORRENTES: Sem Fabricação de Terceiros
-- -----------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.fn_radar2_estrategia_concorrentes_trafego(uuid);
CREATE OR REPLACE FUNCTION public.fn_radar2_estrategia_concorrentes_trafego(p_campanha_id uuid)
RETURNS TABLE (
    concorrente text,
    nicho text,
    votos_sp_2022 integer,
    top_pracas_concorrente text,
    interesses_meta_ads text,
    estrategia_absorcao text,
    script_gancho_3s text,
    chamada_acao_cta text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO public, pg_temp
AS $$
DECLARE
    v_uf text;
    v_nome text;
    v_tem_concorrentes boolean := false;
BEGIN
    SELECT COALESCE(c.sg_uf, 'SP'), COALESCE(c.nome_urna, c.nome_candidato) 
    INTO v_uf, v_nome 
    FROM public.campanhas c 
    WHERE c.id = p_campanha_id;

    SELECT EXISTS (
        SELECT 1 FROM public.candidato_concorrentes WHERE campanha_id = p_campanha_id
    ) INTO v_tem_concorrentes;

    -- Se existirem concorrentes cadastrados para a campanha, gera estratégia real
    IF v_tem_concorrentes THEN
        RETURN QUERY
        SELECT 
            COALESCE(c.nome_urna, c.nome)::text AS concorrente,
            COALESCE(c.tipo, 'Benchmark Direto')::text AS nicho,
            COALESCE(c.votos_referencia, 0)::integer AS votos_sp_2022,
            COALESCE(c.municipio, v_uf)::text AS top_pracas_concorrente,
            CASE 
                WHEN c.sg_partido = 'PL' THEN 'Conservadorismo, Família, Segurança Pública, Liberdade Econômica, Agro'
                WHEN c.sg_partido = 'PT' THEN 'Políticas Sociais, Direitos dos Trabalhadores, Educação Pública, Saúde Coletiva'
                WHEN c.sg_partido IN ('PODE', 'AGIR', 'SOLIDARIEDADE') THEN 'Renovação Política, Gestão Pública, Segurança, Ação Comunitária'
                ELSE 'Cidadania, Serviços Públicos, Desenvolvimento Regional'
            END::text AS interesses_meta_ads,
            COALESCE(c.observacao, 'Tráfego geo-localizado no reduto eleitoral deste concorrente com propostas de valor superior e forte apelo de renovação.')::text AS estrategia_absorcao,
            ('Você quer resultados de verdade para ' || COALESCE(c.municipio, v_uf) || '? Pare tudo por 15 segundos...')::text AS script_gancho_3s,
            ('Vote na renovação com coragem e compromisso real. Conheça as propostas de ' || v_nome || '!')::text AS chamada_acao_cta
        FROM public.candidato_concorrentes c
        WHERE c.campanha_id = p_campanha_id
        ORDER BY c.votos_referencia DESC NULLS LAST
        LIMIT 6;
        RETURN;
    END IF;

    -- Sem concorrentes cadastrados: RETORNA VAZIO!
    -- NUNCA retornar concorrentes ficticios (ex: Delegado Bruno Lima / Sargento Portugal)
    RETURN;
END;
$$;


-- -----------------------------------------------------------------------------
-- 6. REGISTRO SEGURO DE GASTO DE TRÁFEGO
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.fn_radar2_add_gasto_trafego(
    p_campanha_id uuid,
    p_plataforma text,
    p_valor numeric,
    p_periodo_inicio date DEFAULT NULL::date,
    p_periodo_fim date DEFAULT NULL::date,
    p_observacao text DEFAULT NULL::text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE 
  v_id uuid;
  v_plat text;
BEGIN
  IF p_valor IS NULL OR p_valor <= 0 THEN
    RAISE EXCEPTION 'Valor gasto deve ser positivo (informado: %)', p_valor;
  END IF;

  IF p_periodo_inicio IS NOT NULL AND p_periodo_fim IS NOT NULL AND p_periodo_fim < p_periodo_inicio THEN
    RAISE EXCEPTION 'Periodo invalido: data final (%) anterior a data inicial (%)', p_periodo_fim, p_periodo_inicio;
  END IF;

  -- Normaliza plataforma para atender check constraint midia_gastos_plataforma_check
  v_plat := CASE 
    WHEN p_plataforma ILIKE '%meta%' OR p_plataforma ILIKE '%instagram%' OR p_plataforma ILIKE '%facebook%' THEN 'meta_ads'
    WHEN p_plataforma ILIKE '%google%' OR p_plataforma ILIKE '%youtube%' THEN 'google_ads'
    WHEN p_plataforma ILIKE '%tiktok%' THEN 'tiktok_ads'
    WHEN p_plataforma IN ('meta_ads', 'google_ads', 'tiktok_ads', 'outro') THEN p_plataforma
    ELSE 'outro'
  END;

  INSERT INTO public.midia_gastos(campanha_id, plataforma, valor_gasto, periodo_inicio, periodo_fim, observacao)
  VALUES (p_campanha_id, v_plat, p_valor, p_periodo_inicio, p_periodo_fim, p_observacao)
  RETURNING id INTO v_id;
  
  RETURN v_id;
END;
$function$;

-- -----------------------------------------------------------------------------
-- 7. PERMISSÕES E ATUALIZAÇÃO NO POSTGREST
-- -----------------------------------------------------------------------------
GRANT EXECUTE ON FUNCTION public.fn_radar2_matriz_trafego(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fn_radar2_plano_midia_recomendado(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fn_radar2_cruzamento_trafego_avancado(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fn_radar2_pinos_meta_ads(uuid, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fn_radar2_estrategia_concorrentes_trafego(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fn_radar2_add_gasto_trafego(uuid, text, numeric, date, date, text) TO anon, authenticated;

COMMIT;

NOTIFY pgrst, 'reload schema';
