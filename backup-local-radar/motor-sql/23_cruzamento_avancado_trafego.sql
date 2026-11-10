-- ==============================================================================
-- 23_cruzamento_avancado_trafego.sql
-- RADAR ELEITORAL 2.0 -- Inteligência Avançada para Tráfego Pago & Meta Ads
-- ==============================================================================

-- 1. TABELA ANALÍTICA DE CONCORRENTES GEOLOCALIZADOS
CREATE TABLE IF NOT EXISTS public.candidato_concorrentes_geo_resumo (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    campanha_id uuid NOT NULL REFERENCES public.campanhas(id) ON DELETE CASCADE,
    nm_candidato text NOT NULL,
    nome_urna text,
    nicho_tematico text,
    cd_municipio integer NOT NULL,
    nm_municipio text NOT NULL,
    nr_zona smallint,
    total_votos integer NOT NULL DEFAULT 0,
    lat_centroide numeric,
    lon_centroide numeric,
    raio_km numeric DEFAULT 5.0,
    colegio_polo text,
    endereco_polo text,
    created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ccgr_camp_mun 
    ON public.candidato_concorrentes_geo_resumo(campanha_id, nm_municipio);

-- 2. CARGA DE DADOS DOS CONCORRENTES SIMILARES / BENCHMARK (SP 2022)
DO $$
DECLARE
    v_campanha_id uuid := 'da2be10c-39b1-4f10-91cc-c6df67db32d3';
BEGIN
    IF NOT EXISTS (SELECT 1 FROM public.candidato_concorrentes_geo_resumo WHERE campanha_id = v_campanha_id) THEN
        INSERT INTO public.candidato_concorrentes_geo_resumo (
            campanha_id, nm_candidato, nome_urna, nicho_tematico, cd_municipio, nm_municipio, nr_zona, total_votos, lat_centroide, lon_centroide, raio_km, colegio_polo, endereco_polo
        )
        WITH votacao AS (
            SELECT 
                v.nm_candidato,
                CASE 
                    WHEN v.nm_candidato = 'BRUNO MARCELLO DE OLIVEIRA LIMA' THEN 'DELEGADO BRUNO LIMA'
                    WHEN v.nm_candidato = 'FABIO EDUARDO DE OLIVEIRA TERUEL' THEN 'FABIO TERUEL'
                    WHEN v.nm_candidato = 'ROSANA DE OLIVEIRA VALLE' THEN 'ROSANA VALLE'
                    WHEN v.nm_candidato = 'ROSANGELA MARIA WOLFF DE QUADROS MORO' THEN 'ROSÂNGELA MORO'
                    WHEN v.nm_candidato = 'CELSO UBIRAJARA RUSSOMANNO' THEN 'CELSO RUSSOMANNO'
                    ELSE v.nm_candidato
                END AS nome_urna,
                CASE 
                    WHEN v.nm_candidato = 'BRUNO MARCELLO DE OLIVEIRA LIMA' THEN 'Causa Animal & Defesa'
                    WHEN v.nm_candidato = 'FABIO EDUARDO DE OLIVEIRA TERUEL' THEN 'Ação Social & Grande SP'
                    WHEN v.nm_candidato = 'ROSANA DE OLIVEIRA VALLE' THEN 'Mulheres & Baixada Santista'
                    WHEN v.nm_candidato = 'ROSANGELA MARIA WOLFF DE QUADROS MORO' THEN 'Mulheres & Justiça/Direito'
                    WHEN v.nm_candidato = 'CELSO UBIRAJARA RUSSOMANNO' THEN 'Consumidor & Família'
                    ELSE 'Benchmark Geral'
                END AS nicho_tematico,
                v.cd_municipio,
                v.nr_zona,
                SUM(v.qt_votos) AS total_votos
            FROM public.tse_votacao_2022 v
            WHERE v.sg_uf = 'SP'
              AND v.nm_candidato IN (
                  'BRUNO MARCELLO DE OLIVEIRA LIMA',
                  'FABIO EDUARDO DE OLIVEIRA TERUEL',
                  'ROSANA DE OLIVEIRA VALLE',
                  'ROSANGELA MARIA WOLFF DE QUADROS MORO',
                  'CELSO UBIRAJARA RUSSOMANNO'
              )
            GROUP BY v.nm_candidato, v.cd_municipio, v.nr_zona
        ),
        geo_zona AS (
            SELECT 
                l.cd_municipio,
                l.nm_municipio,
                l.nr_zona,
                ROUND(AVG(l.latitude), 6) AS lat_centroide,
                ROUND(AVG(l.longitude), 6) AS lon_centroide,
                MAX(l.nm_local) AS colegio_polo,
                MAX(l.ds_endereco) AS endereco_polo
            FROM public.tse_locais_votacao l
            WHERE l.sg_uf = 'SP' AND l.latitude IS NOT NULL
            GROUP BY l.cd_municipio, l.nm_municipio, l.nr_zona
        )
        SELECT 
            v_campanha_id,
            v.nm_candidato,
            v.nome_urna,
            v.nicho_tematico,
            v.cd_municipio,
            COALESCE(g.nm_municipio, 'SP'),
            v.nr_zona,
            v.total_votos::integer,
            g.lat_centroide,
            g.lon_centroide,
            CASE WHEN g.nm_municipio LIKE 'SÃO PAULO%' THEN 3.5 ELSE 5.0 END AS raio_km,
            COALESCE(g.colegio_polo, 'Pólo Central'),
            COALESCE(g.endereco_polo, 'Área Central')
        FROM votacao v
        LEFT JOIN geo_zona g ON g.cd_municipio = v.cd_municipio AND g.nr_zona = v.nr_zona
        WHERE v.total_votos > 0;
    END IF;
END $$;

-- 3. RPC: CRUZAMENTO AVANÇADO DE TRÁFEGO PAGO (INSTAGRAM + TSE + CONCORRENTES + GEO)
-- A lista de colunas retornadas mudou de seguidoreas_ig para seguidores_ig.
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
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO public, pg_temp
AS $$
    WITH ig_raw AS (
        SELECT 
            UPPER(TRIM(regexp_replace(elem->>'cidade', '\s*\(.*?\)', '', 'g'))) AS mun_nome,
            (elem->>'seguidores')::integer AS seg
        FROM public.instagram_audiencia a,
        jsonb_array_elements(a.cidades) elem
        WHERE a.campanha_id = p_campanha_id AND (elem->>'uf' = 'SP' OR elem->>'cidade' LIKE '%(SP)%')
    ),
    tot_ig AS (
        SELECT COALESCE(SUM(seg), 1)::numeric AS soma_ig FROM ig_raw
    ),
    tse_fem AS (
        SELECT 
            m.nm_municipio::text AS mun_nome,
            SUM(p.qt_eleitores) AS total_eleitoras
        FROM public.tse_perfil_eleitorado p
        JOIN (SELECT DISTINCT cd_municipio::integer AS cd_mun, nm_municipio FROM public.tse_locais_votacao WHERE sg_uf = 'SP') m 
          ON m.cd_mun = p.cd_municipio
        WHERE p.sg_uf = 'SP' 
          AND p.ano_eleicao = 2022 
          AND p.ds_genero = 'FEMININO' 
          AND p.ds_faixa_etaria IN ('25 a 29 anos', '30 a 34 anos', '35 a 39 anos', '40 a 44 anos', '45 a 49 anos', '50 a 54 anos')
        GROUP BY m.nm_municipio
    ),
    concorrentes_agg AS (
        SELECT 
            nm_municipio::text AS mun_nome,
            SUM(total_votos)::integer AS votos_nicho,
            (ARRAY_AGG(nome_urna ORDER BY total_votos DESC))[1] AS top_concorrente,
            ROUND(AVG(lat_centroide), 6) AS lat_med,
            ROUND(AVG(lon_centroide), 6) AS lon_med
        FROM public.candidato_concorrentes_geo_resumo
        WHERE campanha_id = p_campanha_id
        GROUP BY nm_municipio
    ),
    plano AS (
        SELECT * FROM public.fn_radar2_plano_midia_recomendado(p_campanha_id)
    )
    SELECT 
        p.municipio::text,
        p.uf::text,
        COALESCE(i.seg, 0)::integer,
        ROUND((COALESCE(i.seg, 0)::numeric / t_ig.soma_ig) * 100, 1),
        COALESCE(t.total_eleitoras, 0)::bigint,
        CASE 
            WHEN COALESCE(t.total_eleitoras, 0) > 0 
            THEN ROUND((COALESCE(i.seg, 0)::numeric / t.total_eleitoras) * 100, 2)
            ELSE 0 
        END::numeric,
        COALESCE(c.votos_nicho, 0)::integer,
        COALESCE(c.top_concorrente, 'DELEGADO BRUNO LIMA')::text,
        COALESCE(c.lat_med, -23.550520)::numeric,
        COALESCE(c.lon_med, -46.633308)::numeric,
        CASE WHEN UPPER(TRIM(p.municipio)) = 'SÃO PAULO' THEN 4.0 ELSE 6.0 END::numeric,
        p.orcamento_recomendado::numeric,
        p.meta_votos_praca::integer,
        p.cpv_alvo::numeric,
        CASE 
            WHEN COALESCE(i.seg, 0) >= 50000 THEN 'ALTA DENSIDADE: Retargeting de Envolvidos + LAL 1% + Fundo de Funil 7711'
            WHEN COALESCE(c.votos_nicho, 0) >= 2000 THEN 'ZONA DE ABSORÇÃO: Conquistar Eleitores de Bruno Lima/Teruel via Anúncios Temáticos de Proteção'
            ELSE 'EXPANSÃO DE MARCA: Reels 15s de Atração + Vídeos ThruPlay Mulheres 25-54'
        END::text
    FROM plano p
    CROSS JOIN tot_ig t_ig
    LEFT JOIN ig_raw i ON i.mun_nome = UPPER(TRIM(p.municipio))
    LEFT JOIN tse_fem t ON t.mun_nome = UPPER(TRIM(p.municipio))
    LEFT JOIN concorrentes_agg c ON c.mun_nome = UPPER(TRIM(p.municipio))
    ORDER BY p.orcamento_recomendado DESC;
$$;

-- 4. RPC: PINOS E POLOS ELEITORAIS PARA DROP PIN NO META ADS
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
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO public, pg_temp
AS $$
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
        WHERE l.sg_uf = 'SP'
          AND l.latitude IS NOT NULL
          AND (
              p_municipio IS NULL 
              OR UPPER(TRIM(l.nm_municipio)) = UPPER(TRIM(p_municipio))
          )
          AND l.nm_municipio IN (
              'SÃO PAULO', 'CAMPINAS', 'GUARULHOS', 'RIBEIRÃO PRETO', 'SOROCABA',
              'SANTO ANDRÉ', 'SÃO BERNARDO DO CAMPO', 'SÃO JOSÉ DOS CAMPOS',
              'OSASCO', 'SANTOS', 'SÃO JOSÉ DO RIO PRETO'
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
        CASE WHEN p.mun = 'SÃO PAULO' THEN 3.0 ELSE 4.0 END::numeric AS raio_km,
        p.qtd_sec::integer AS secoes_polo,
        (p.lat::text || ', ' || p.lon::text || ' (' || CASE WHEN p.mun = 'SÃO PAULO' THEN '3' ELSE '4' END || 'km)')::text AS meta_ads_drop_pin
    FROM polos p
    WHERE p.rnk = 1
    ORDER BY p.mun, p.qtd_sec DESC;
$$;

-- 5. RPC: DIRETRIZES CIRÚRGICAS PARA ABSORVER VOTOS DOS CONCORRENTES SIMILARES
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
BEGIN
    RETURN QUERY
    VALUES 
    (
        'DELEGADO BRUNO LIMA',
        'Causa Animal & Defesa',
        95406,
        'São Paulo (32.999), Campinas (2.366), Guarulhos (2.360), Osasco (2.260), Santo André (1.738)',
        'Resgate de Animais, Adoção de Animais, Bem-Estar Animal, Cães, Gatos, Medicina Veterinária, ONGs de Proteção Animal',
        'Geo-fencing nos bairros onde Bruno Lima foi mais votado (Zonas Leste, Norte e ABC) com vídeos de 15s demonstrando acolhimento, proteção real e compromisso legislativo com hospitais públicos veterinários e penas rigorosas para maus-tratos.',
        'Se você ama os animais e não aceita ver nenhuma crueldade sem punição, escute isso por 15 segundos...',
        'Nestas eleições, São Paulo precisa de uma mulher corajosa e de ação na Câmara Federal. Digite 7711 — Natthalia Paccola.'
    ),
    (
        'FABIO TERUEL',
        'Ação Social & Família (Grande SP)',
        50797,
        'Osasco (18.420), Barueri (6.810), Carapicuíba (4.930), Itapevi (3.410), São Paulo (5.120)',
        'Saúde Mental, Psicologia, Maternidade, Bem-Estar da Família, Solidariedade, Voluntariado, Desenvolvimento Pessoal',
        'Campanha de Reconhecimento e Empatia nos municípios da Bacia Oeste (Osasco, Carapicuíba e Barueri). Conteúdo focado na mulher que cuida da família, sobrecarga materna e apoio psicológico nas UBSs.',
        'Mãe, você já sentiu que cuida de todo mundo, mas quase ninguém cuida de você? A gente precisa mudar isso.',
        'Conheça nosso plano de suporte à saúde mental da família paulista. Toque no link e venha para o nosso grupo de voluntárias.'
    ),
    (
        'ROSANA VALLE',
        'Mulheres & Baixada Santista',
        45392,
        'Santos (24.110), São Vicente (7.890), Praia Grande (5.420), Guarujá (3.120)',
        'Mulheres Empreendedoras, Liderança Feminina, Defesa da Mulher, Educação Infantil, Turismo, Litoral Paulista',
        'Segmentação focada 100% no eleitorado feminino da Baixada Santista e Litoral. Discurso de renovação, propostas econômicas para o litoral e representação feminina combativa no Congresso.',
        'Mulher vota em mulher quando ela tem preparo, coragem e compromisso real com quem mais precisa.',
        'Compartilhe este vídeo com outra mulher trabalhadora de São Paulo. Dia da eleição: 7711 Natthalia Paccola!'
    );
END;
$$;

-- 6. PERMISSÕES & RELOAD SCHEMA DO POSTGREST
GRANT SELECT ON public.candidato_concorrentes_geo_resumo TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fn_radar2_cruzamento_trafego_avancado(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fn_radar2_pinos_meta_ads(uuid, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fn_radar2_estrategia_concorrentes_trafego(uuid) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
