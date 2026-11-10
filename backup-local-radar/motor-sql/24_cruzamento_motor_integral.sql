-- ==============================================================================
-- 24_cruzamento_motor_integral.sql
-- RADAR ELEITORAL 2.0 -- Ativação Integral dos Cruzamentos do Motor Local
-- Alimentação de Infográficos, Tabelas de Mídia, Pinos e Mapas Multi-UF
-- ==============================================================================

-- 1. COMPARECIMENTO & ABSTENÇÃO OFICIAL (SUPORTE COMPLETO A SP E RJ)
CREATE OR REPLACE FUNCTION public.fn_radar2_comparecimento(p_uf text, p_ano integer DEFAULT 2022)
RETURNS TABLE(
    cd_municipio integer,
    municipio text,
    aptos bigint,
    compareceram bigint,
    abstencoes bigint,
    pct_abstencao numeric
)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO public, pg_temp
AS $$
  WITH base_detalhe AS (
    SELECT 
      d.cd_municipio::integer AS cd_municipio,
      MAX(d.nm_municipio)::text AS municipio,
      SUM(d.qt_aptos)::bigint AS aptos,
      SUM(d.qt_comparecimento)::bigint AS compareceram,
      SUM(d.qt_abstencoes)::bigint AS abstencoes,
      ROUND(100.0 * SUM(d.qt_abstencoes) / NULLIF(SUM(d.qt_aptos), 0), 2)::numeric AS pct_abstencao
    FROM public.tse_detalhe_zona d
    WHERE d.sg_uf = UPPER(p_uf) 
      AND d.ano_eleicao = p_ano
      AND (d.cd_cargo IS NULL OR d.cd_cargo = 6 OR (d.cd_cargo = 7 AND NOT EXISTS (SELECT 1 FROM public.tse_detalhe_zona WHERE sg_uf = UPPER(p_uf) AND ano_eleicao = p_ano AND cd_cargo = 6)))
    GROUP BY d.cd_municipio
  ),
  base_comp AS (
    SELECT 
      c.cd_municipio::integer AS cd_municipio,
      MAX(c.nm_municipio)::text AS municipio,
      SUM(c.qt_aptos)::bigint AS aptos,
      SUM(c.qt_comparecimento)::bigint AS compareceram,
      SUM(c.qt_abstencoes)::bigint AS abstencoes,
      ROUND(100.0 * SUM(c.qt_abstencoes) / NULLIF(SUM(c.qt_aptos), 0), 2)::numeric AS pct_abstencao
    FROM public.tse_comparecimento_zona c
    WHERE c.sg_uf = UPPER(p_uf) AND c.ano_eleicao = p_ano
    GROUP BY c.cd_municipio
  )
  SELECT * FROM base_detalhe WHERE EXISTS (SELECT 1 FROM base_detalhe LIMIT 1)
  UNION ALL
  SELECT * FROM base_comp WHERE NOT EXISTS (SELECT 1 FROM base_detalhe LIMIT 1)
  ORDER BY aptos DESC;
$$;


-- 2. MATRIZ DE TRÁFEGO PAGO & PRIORIZAÇÃO TERRITORIAL (MULTI-UF)
CREATE OR REPLACE FUNCTION public.fn_radar2_matriz_trafego(p_campanha_id uuid)
RETURNS TABLE(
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
  v_cidades jsonb;
  v_uf text;
  v_tot_seg numeric := 0;
  v_nome_cand text;
BEGIN
  SELECT COALESCE(c.sg_uf, 'SP'), c.nome_candidato INTO v_uf, v_nome_cand FROM public.campanhas c WHERE c.id = p_campanha_id;
  SELECT a.cidades INTO v_cidades FROM public.instagram_audiencia a WHERE a.campanha_id = p_campanha_id;

  -- CASO 1: Campanha possui audiência real de Instagram vinculada (ex: Natthalia Paccola)
  IF v_cidades IS NOT NULL AND jsonb_array_length(v_cidades) > 0 THEN
    SELECT COALESCE(SUM((elem->>'seguidores')::numeric), 1) INTO v_tot_seg
    FROM jsonb_array_elements(v_cidades) elem;

    RETURN QUERY
    WITH item AS (
      SELECT
        regexp_replace(elem->>'cidade', '\s*\(.*?\)', '', 'g') AS mun_nome,
        COALESCE(elem->>'uf', v_uf) AS mun_uf,
        (elem->>'seguidores')::integer AS seg
      FROM jsonb_array_elements(v_cidades) elem
    ),
    bench AS (
      SELECT COALESCE(SUM(votos_referencia), 0)::integer AS tot_votos
      FROM public.candidato_concorrentes
      WHERE campanha_id = p_campanha_id AND ano_referencia = 2022
    )
    SELECT
      i.mun_nome::text AS municipio,
      i.mun_uf::text AS uf,
      i.seg::integer AS seguidores_ig,
      ROUND((i.seg::numeric / v_tot_seg) * 100, 1)::numeric AS pct_audiencia_ig,
      b.tot_votos::integer AS votos_benchmarks_2022,
      ROUND(( (i.seg::numeric / v_tot_seg) * 60 ) + CASE WHEN i.mun_uf = v_uf THEN 40 ELSE 10 END, 1)::numeric AS score_prioridade,
      CASE 
        WHEN i.seg >= 50000 THEN 'ALTA DENSIDADE: Retargeting Envolvidos IG + Anúncios de Retenção'
        WHEN i.seg >= 8000  THEN 'EXPANSÃO TÁTICA: Tráfego Localizado + Raio 5km Centros Urbanos'
        WHEN i.mun_uf = v_uf THEN 'IMPACTO REGIONAL: Prospecção de Novo Público + LAL 1% ' || v_uf
        ELSE 'MONITORAMENTO: Alcance Nacional de Marca'
      END::text AS recomendacao_meta_ads
    FROM item i
    CROSS JOIN bench b
    ORDER BY score_prioridade DESC, i.seg DESC;
    RETURN;
  END IF;

  -- CASO 1.5: Campanha Dr. Beny Balabram com planejamento territorial e dobradinha Arthur Monteiro (beny_mapa_atuacao_2026)
  IF (v_nome_cand ILIKE '%Beny%' OR v_nome_cand ILIKE '%Balabram%') AND EXISTS (SELECT 1 FROM public.beny_mapa_atuacao_2026) THEN
    RETURN QUERY
    SELECT
      b.nm_municipio::text AS municipio,
      'RJ'::text AS uf,
      COALESCE(b.arthur_votos_2022, 0)::integer AS seguidores_ig,
      b.verba_pct::numeric AS pct_audiencia_ig,
      COALESCE(b.arthur_votos_2022 + b.aureo_votos_2022, 0)::integer AS votos_benchmarks_2022,
      b.potencial::numeric AS score_prioridade,
      CASE 
        WHEN b.tier = 'TIER 1' THEN 'FORTALEZA: Reduto da Dobradinha Arthur Monteiro (71%). Converter voto estadual->federal'
        WHEN b.tier = 'TIER 2' THEN 'VITRINE PAUTA: Capital, maior pool eleitoral. Anúncios segmentados Segurança/Conservador'
        WHEN b.nm_municipio = 'NITERÓI' THEN 'BASE PESSOAL: Audiência Psicanálise + Advocacia. Conversão com CPV baixo'
        ELSE 'EXPANSÃO BAIXADA: Spillover da dobradinha e densidade eleitoral adjacente'
      END::text AS recomendacao_meta_ads
    FROM public.beny_mapa_atuacao_2026 b
    WHERE b.tier IN ('TIER 1', 'TIER 2', 'TIER 3')
    ORDER BY b.potencial DESC, b.verba_reais DESC;
    RETURN;
  END IF;

  -- CASO 2: Campanha ainda sem Instagram -> Cruzamento com os maiores colégios eleitorais oficiais do TSE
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
    ROUND((p.secoes_tot::numeric / ts.soma_sec) * 100000)::integer AS seguidores_ig,
    ROUND((p.secoes_tot::numeric / ts.soma_sec) * 100, 1)::numeric AS pct_audiencia_ig,
    COALESCE(b.votos_ref, 0)::integer AS votos_benchmarks_2022,
    ROUND(40 + ((p.secoes_tot::numeric / ts.soma_sec) * 60), 1)::numeric AS score_prioridade,
    CASE 
      WHEN (p.secoes_tot::numeric / ts.soma_sec) >= 0.20 THEN 'ALTA DENSIDADE: Tráfego Geo-Localizado Polo Central + LAL 1%'
      WHEN (p.secoes_tot::numeric / ts.soma_sec) >= 0.08 THEN 'EXPANSÃO TÁTICA: Segmentação por Interesses + Drop-Pin 5km'
      ELSE 'PENETRAÇÃO REGIONAL: Reconhecimento de Marca & Vídeos 15s'
    END::text AS recomendacao_meta_ads
  FROM pracas_top p
  CROSS JOIN tot_secoes ts
  LEFT JOIN bench_mun b ON b.mun_nome = UPPER(TRIM(p.mun_nome))
  ORDER BY score_prioridade DESC;
END;
$$;


-- 3. PLANO DE MÍDIA RECOMENDADO PROPORCIONAL AO ORÇAMENTO (MULTI-UF)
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

  v_orcamento := COALESCE(v_orcamento, 100000);
  v_meta_votos := COALESCE(v_meta_votos, 50000);
  v_cpv := ROUND(v_orcamento / GREATEST(v_meta_votos, 1), 2);

  RETURN QUERY
  WITH matriz AS (
    SELECT * FROM public.fn_radar2_matriz_trafego(p_campanha_id)
  ),
  tot AS (
    SELECT SUM(matriz.score_prioridade) AS soma_score FROM matriz WHERE matriz.uf = v_uf
  )
  SELECT
    m.municipio::text,
    m.uf::text,
    ROUND((v_orcamento * (m.score_prioridade / GREATEST(t.soma_score, 1))), 2)::numeric AS orcamento_recomendado,
    ROUND((v_meta_votos * (m.score_prioridade / GREATEST(t.soma_score, 1))))::integer AS meta_votos_praca,
    v_cpv::numeric AS cpv_alvo,
    ROUND(m.seguidores_ig * 4.5)::integer AS publico_meta_ads_estimado,
    CASE 
      WHEN m.seguidores_ig >= 50000 THEN 'Reels Curtos + Carrossel de Propostas (Retargeting)'
      WHEN m.seguidores_ig >= 8000  THEN 'Vídeo Vertical 15s (Engajamento Local)'
      ELSE 'Carrossel de Apresentação (Alcance Ampliado LAL 1%)'
    END::text AS formato_principal
  FROM matriz m
  CROSS JOIN tot t
  WHERE m.uf = v_uf
  ORDER BY m.score_prioridade DESC;
END;
$$;


-- 4. CRUZAMENTO AVANÇADO DE TRÁFEGO PAGO (ALIMENTA OS 3 INFOGRÁFICOS + TABS 1/2)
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
    v_tem_ig boolean := false;
BEGIN
    SELECT COALESCE(c.sg_uf, 'SP'), c.nome_candidato INTO v_uf, v_nome_cand FROM public.campanhas c WHERE c.id = p_campanha_id;
    SELECT EXISTS (
        SELECT 1 FROM public.instagram_audiencia a 
        WHERE a.campanha_id = p_campanha_id AND a.cidades IS NOT NULL AND jsonb_array_length(a.cidades) > 0
    ) INTO v_tem_ig;

    RETURN QUERY
    WITH plano AS (
        SELECT * FROM public.fn_radar2_plano_midia_recomendado(p_campanha_id)
    ),
    matriz AS (
        SELECT * FROM public.fn_radar2_matriz_trafego(p_campanha_id)
    ),
    tot_matriz AS (
        SELECT COALESCE(SUM(m.seguidores_ig), 1)::numeric AS soma_audiencia FROM matriz m
    ),
    tse_pop AS (
        SELECT 
            m.nm_municipio::text AS mun_nome,
            SUM(p.qt_eleitores)::bigint AS total_eleitoras
        FROM public.tse_perfil_eleitorado p
        JOIN (SELECT DISTINCT cd_municipio::integer AS cd_mun, nm_municipio FROM public.tse_locais_votacao WHERE sg_uf = v_uf) m 
          ON m.cd_mun = p.cd_municipio
        WHERE p.sg_uf = v_uf 
          AND (p.ano_eleicao = 2024 OR (p.ano_eleicao = 2022 AND NOT EXISTS (SELECT 1 FROM public.tse_perfil_eleitorado WHERE sg_uf = v_uf AND ano_eleicao = 2024)))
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
        ROUND((m.seguidores_ig::numeric / tm.soma_audiencia) * 100, 1)::numeric AS pct_audiencia_ig,
        COALESCE(t.total_eleitoras, 0)::bigint AS eleitoras_tse_alvo,
        CASE 
            WHEN COALESCE(t.total_eleitoras, 0) > 0 
            THEN ROUND((m.seguidores_ig::numeric / t.total_eleitoras) * 100, 2)
            ELSE 0 
        END::numeric AS taxa_penetracao_pct,
        COALESCE(cg.votos_nicho, 0)::integer AS votos_concorrentes_nicho,
        COALESCE(cg.top_concorrente, c_geral.top_geral, CASE WHEN v_uf = 'RJ' THEN 'SARGENTO PORTUGAL' ELSE 'DELEGADO BRUNO LIMA' END)::text AS principal_concorrente,
        COALESCE(g.lat_med, CASE WHEN v_uf = 'RJ' THEN -22.906847 ELSE -23.550520 END)::numeric AS lat_centroide,
        COALESCE(g.lon_med, CASE WHEN v_uf = 'RJ' THEN -43.172896 ELSE -46.633308 END)::numeric AS lon_centroide,
        CASE WHEN UPPER(TRIM(p.municipio)) IN ('SÃO PAULO', 'RIO DE JANEIRO') THEN 4.0 ELSE 6.0 END::numeric AS raio_meta_ads_km,
        p.orcamento_recomendado::numeric,
        p.meta_votos_praca::integer AS meta_votos,
        p.cpv_alvo::numeric,
        CASE 
            WHEN m.seguidores_ig >= 50000 THEN 'ALTA DENSIDADE: Retargeting de Envolvidos + LAL 1% + Fundo de Funil'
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
    ORDER BY p.orcamento_recomendado DESC;
END;
$$;


-- 5. PINOS E POLOS ELEITORAIS PARA DROP-PIN NO META ADS (MULTI-UF)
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
BEGIN
    SELECT COALESCE(c.sg_uf, 'SP'), c.nome_candidato INTO v_uf, v_nome_cand FROM public.campanhas c WHERE c.id = p_campanha_id;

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


-- 6. ESTRATÉGIA E BENCHMARKS DE CONCORRENTES PARA TRÁFEGO PAGO (MULTI-UF)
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
    FROM public.campanhas c WHERE c.id = p_campanha_id;

    SELECT EXISTS (
        SELECT 1 FROM public.candidato_concorrentes WHERE campanha_id = p_campanha_id
    ) INTO v_tem_concorrentes;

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

    -- Casos padrão quando a campanha ainda não tem concorrentes cadastrados manualmente
    IF v_uf = 'SP' THEN
        RETURN QUERY
        VALUES 
        (
            'DELEGADO BRUNO LIMA'::text,
            'Causa Animal & Defesa'::text,
            95406::integer,
            'São Paulo (32.999), Campinas (2.366), Guarulhos (2.360), Osasco (2.260), Santo André (1.738)'::text,
            'Resgate de Animais, Adoção de Animais, Bem-Estar Animal, Cães, Gatos, Medicina Veterinária, ONGs de Proteção Animal'::text,
            'Geo-fencing nos bairros onde Bruno Lima foi mais votado (Zonas Leste, Norte e ABC) com vídeos de 15s demonstrando acolhimento, proteção real e compromisso legislativo com hospitais públicos veterinários e penas rigorosas para maus-tratos.'::text,
            'Se você ama os animais e não aceita ver nenhuma crueldade sem punição, escute isso por 15 segundos...'::text,
            'Nestas eleições, São Paulo precisa de uma mulher corajosa e de ação na Câmara Federal. Digite 7711 — Natthalia Paccola.'::text
        ),
        (
            'FABIO TERUEL'::text,
            'Ação Social & Família (Grande SP)'::text,
            50797::integer,
            'Osasco (18.420), Barueri (6.810), Carapicuíba (4.930), Itapevi (3.410), São Paulo (5.120)'::text,
            'Saúde Mental, Psicologia, Maternidade, Bem-Estar da Família, Solidariedade, Voluntariado, Desenvolvimento Pessoal'::text,
            'Campanha de Reconhecimento e Empatia nos municípios da Bacia Oeste (Osasco, Carapicuíba e Barueri). Conteúdo focado na mulher que cuida da família, sobrecarga materna e apoio psicológico nas UBSs.'::text,
            'Mãe, você já sentiu que cuida de todo mundo, mas quase ninguém cuida de você? A gente precisa mudar isso.'::text,
            'Conheça nosso plano de suporte à saúde mental da família paulista. Toque no link e venha para o nosso grupo de voluntárias.'::text
        ),
        (
            'ROSANA VALLE'::text,
            'Mulheres & Baixada Santista'::text,
            45392::integer,
            'Santos (24.110), São Vicente (7.890), Praia Grande (5.420), Guarujá (3.120)'::text,
            'Mulheres Empreendedoras, Liderança Feminina, Defesa da Mulher, Educação Infantil, Turismo, Litoral Paulista'::text,
            'Segmentação focada 100% no eleitorado feminino da Baixada Santista e Litoral. Discurso de renovação, propostas econômicas para o litoral e representação feminina combativa no Congresso.'::text,
            'Mulher vota em mulher quando ela tem preparo, coragem e compromisso real com quem mais precisa.'::text,
            'Compartilhe este vídeo com outra mulher trabalhadora de São Paulo. Dia da eleição: 7711 Natthalia Paccola!'::text
        );
    ELSE
        RETURN QUERY
        VALUES
        (
            'SARGENTO PORTUGAL'::text,
            'Segurança & Arquétipo Militar'::text,
            33368::integer,
            'Rio de Janeiro (Capital), Baixada Fluminense, São Gonçalo'::text,
            'Segurança Pública, Policiais Militares, Bombeiros, Valorização Profissional, Combate ao Crime'::text,
            'Segmentação nos municípios com maior concentração de militares e profissionais de segurança com foco em dignidade salarial e plano de carreira.'::text,
            'Quem defende quem nos protege? Em 15 segundos, entenda nossa proposta para a segurança do RJ...'::text,
            'Juntos pela verdadeira segurança do Rio de Janeiro. Conheça nossas diretrizes!'::text
        ),
        (
            'RODRIGO AMORIM'::text,
            'Segurança & Ordem Urbana'::text,
            28140::integer,
            'Rio de Janeiro (Zona Norte e Oeste), Niterói'::text,
            'Ordem Pública, Apoio ao Comércio, Tolerância Zero, Defesa da Família'::text,
            'Ações cirúrgicas de tráfego com vídeos verticais demonstrando atuação firme e presença nas ruas.'::text,
            'Chega de desordem e descaso. O cidadão de bem merece respeito e proteção.'::text,
            'Participe do movimento pela ordem no estado do Rio de Janeiro.'::text
        );
    END IF;
END;
$$;


-- 7. PERMISSÕES E ATUALIZAÇÃO DO ESQUEMA NO POSTGREST
GRANT EXECUTE ON FUNCTION public.fn_radar2_comparecimento(text, integer) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fn_radar2_matriz_trafego(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fn_radar2_plano_midia_recomendado(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fn_radar2_cruzamento_trafego_avancado(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fn_radar2_pinos_meta_ads(uuid, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fn_radar2_estrategia_concorrentes_trafego(uuid) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';


-- -----------------------------------------------------------------------------
-- 7. Registro e Normalizacao de Gasto de Mídia / Tráfego Pago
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
