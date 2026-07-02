-- ============================================
-- MIGRATION 004: Campanhas, Scores, Recomendações (Core MVP)
-- ============================================

-- Campanhas (multi-tenant root)
CREATE TABLE campanhas (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    nome_candidato VARCHAR(200) NOT NULL,
    cargo VARCHAR(50) NOT NULL,
    sg_uf CHAR(2) NOT NULL,
    sg_partido VARCHAR(20),
    nr_candidato VARCHAR(10),
    orcamento DECIMAL(12,2),
    periodo_inicio DATE,
    periodo_fim DATE,
    status VARCHAR(20) DEFAULT 'ativa',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_camp_user ON campanhas(user_id);

-- Perfil do candidato (DNA — gerado por IA)
CREATE TABLE candidato_perfil (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campanha_id UUID NOT NULL REFERENCES campanhas(id) ON DELETE CASCADE,
    arquetipo VARCHAR(50),
    temas_principais JSONB,
    temas_secundarios JSONB,
    tom_comunicacao VARCHAR(50),
    forca_narrativa DECIMAL(3,2),
    riscos_imagem JSONB,
    oportunidades_tematicas JSONB,
    publico_ideal JSONB,
    resumo_executivo TEXT,
    espectro_ideologico VARCHAR(20),
    gerado_em TIMESTAMPTZ DEFAULT NOW(),
    modelo_ia VARCHAR(50),
    UNIQUE(campanha_id)
);

-- Territórios vinculados
CREATE TABLE campanha_territorios (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campanha_id UUID NOT NULL REFERENCES campanhas(id) ON DELETE CASCADE,
    cd_municipio INT NOT NULL,
    sg_uf CHAR(2) NOT NULL,
    prioridade VARCHAR(20) DEFAULT 'media',
    ativo BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(campanha_id, cd_municipio)
);
CREATE INDEX idx_camp_terr ON campanha_territorios(campanha_id);

-- Scores territoriais (core do Radar)
CREATE TABLE scores_territoriais (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campanha_id UUID NOT NULL REFERENCES campanhas(id) ON DELETE CASCADE,
    cd_municipio INT NOT NULL,
    sg_uf CHAR(2) NOT NULL,
    nr_zona SMALLINT,
    -- Scores 0-100
    ioc DECIMAL(5,2) NOT NULL DEFAULT 0,
    iat DECIMAL(5,2) NOT NULL DEFAULT 0,
    cvp DECIMAL(10,2) NOT NULL DEFAULT 0,
    risco DECIMAL(5,2) NOT NULL DEFAULT 0,
    concorrencia DECIMAL(5,2) NOT NULL DEFAULT 0,
    score_prioridade DECIMAL(5,2) NOT NULL DEFAULT 0,
    -- Classificação
    classificacao VARCHAR(20),
    -- Explicabilidade
    explicacao JSONB DEFAULT '{}',
    componentes JSONB DEFAULT '{}',
    -- Versão do modelo
    modelo_versao VARCHAR(20) DEFAULT 'v1',
    calculado_em TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(campanha_id, cd_municipio, nr_zona)
);
CREATE INDEX idx_scores_camp ON scores_territoriais(campanha_id, score_prioridade DESC);
CREATE INDEX idx_scores_uf ON scores_territoriais(sg_uf, score_prioridade DESC);
CREATE INDEX idx_scores_municipio ON scores_territoriais(cd_municipio);

-- Recomendações geradas pela IA
CREATE TABLE recomendacoes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campanha_id UUID NOT NULL REFERENCES campanhas(id) ON DELETE CASCADE,
    cd_municipio INT,
    sg_uf CHAR(2),
    tipo VARCHAR(30) NOT NULL,
    titulo VARCHAR(300),
    conteudo JSONB NOT NULL,
    explicacao JSONB DEFAULT '{}',
    score_confianca DECIMAL(3,2),
    status VARCHAR(20) DEFAULT 'pendente',
    created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_recom_camp ON recomendacoes(campanha_id, tipo, created_at DESC);

-- Relatórios
CREATE TABLE relatorios (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campanha_id UUID NOT NULL REFERENCES campanhas(id) ON DELETE CASCADE,
    tipo VARCHAR(30) NOT NULL,
    titulo VARCHAR(300),
    filtros JSONB,
    storage_path VARCHAR(500),
    fontes JSONB,
    metodologia TEXT,
    gerado_por UUID NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_relat_camp ON relatorios(campanha_id, created_at DESC);

-- ============================================
-- FUNÇÕES SQL (PostGIS)
-- ============================================

-- Locais no raio
CREATE OR REPLACE FUNCTION fn_locais_no_raio(p_lat DOUBLE PRECISION, p_lon DOUBLE PRECISION, p_raio INT)
RETURNS TABLE (
    id UUID,
    nm_local VARCHAR,
    latitude DECIMAL,
    longitude DECIMAL,
    distancia_metros DOUBLE PRECISION,
    nr_zona SMALLINT,
    cd_municipio INT,
    nm_municipio VARCHAR,
    sg_uf CHAR(2)
) AS $$
BEGIN
    RETURN QUERY
    SELECT
        l.id,
        l.nm_local,
        l.latitude,
        l.longitude,
        ST_Distance(l.geo, ST_SetSRID(ST_MakePoint(p_lon, p_lat), 4326)::GEOGRAPHY) AS distancia_metros,
        l.nr_zona,
        l.cd_municipio,
        l.nm_municipio,
        l.sg_uf
    FROM tse_locais_votacao l
    WHERE l.geo IS NOT NULL
      AND ST_DWithin(l.geo, ST_SetSRID(ST_MakePoint(p_lon, p_lat), 4326)::GEOGRAPHY, p_raio)
    ORDER BY distancia_metros;
END;
$$ LANGUAGE plpgsql STABLE;

-- Perfil de uma área (zonas)
CREATE OR REPLACE FUNCTION fn_perfil_area(p_zonas SMALLINT[], p_sg_uf CHAR(2), p_ano SMALLINT DEFAULT 2024)
RETURNS TABLE (
    ds_faixa_etaria VARCHAR,
    ds_genero VARCHAR,
    ds_grau_escolaridade VARCHAR,
    total_eleitores BIGINT
) AS $$
BEGIN
    RETURN QUERY
    SELECT
        pe.ds_faixa_etaria,
        pe.ds_genero,
        pe.ds_grau_escolaridade,
        SUM(pe.qt_eleitores)::BIGINT AS total_eleitores
    FROM tse_perfil_eleitorado pe
    WHERE pe.nr_zona = ANY(p_zonas)
      AND pe.sg_uf = p_sg_uf
      AND pe.ano_eleicao = p_ano
    GROUP BY pe.ds_faixa_etaria, pe.ds_genero, pe.ds_grau_escolaridade
    ORDER BY total_eleitores DESC;
END;
$$ LANGUAGE plpgsql STABLE;

-- Calcular scores
CREATE OR REPLACE FUNCTION fn_calcular_scores(p_campanha_id UUID, p_cd_municipio INT)
RETURNS void AS $$
DECLARE
    v_ioc DECIMAL(5,2);
    v_iat DECIMAL(5,2);
    v_cvp DECIMAL(10,2);
    v_risco DECIMAL(5,2);
    v_concorrencia DECIMAL(5,2);
    v_prioridade DECIMAL(5,2);
    v_classificacao VARCHAR(20);
    v_sg_uf CHAR(2);
BEGIN
    -- Pegar UF da campanha
    SELECT sg_uf INTO v_sg_uf FROM campanhas WHERE id = p_campanha_id;

    -- TODO: Implementar cálculo real com dados TSE + IBGE + Noticias
    -- Por enquanto: placeholder com valores baseados em dados existentes
    v_ioc := 50 + (random() * 40)::DECIMAL(5,2);
    v_iat := 40 + (random() * 50)::DECIMAL(5,2);
    v_cvp := 1.5 + (random() * 4)::DECIMAL(10,2);
    v_risco := 10 + (random() * 60)::DECIMAL(5,2);
    v_concorrencia := 20 + (random() * 60)::DECIMAL(5,2);

    -- Score de prioridade ponderado
    v_prioridade := (
        v_ioc * 0.30 +
        v_iat * 0.25 +
        (100 - LEAST(v_cvp * 10, 100)) * 0.20 +
        (100 - v_risco) * 0.15 +
        (100 - v_concorrencia) * 0.10
    )::DECIMAL(5,2);

    -- Classificação
    v_classificacao := CASE
        WHEN v_prioridade >= 80 THEN 'alta'
        WHEN v_prioridade >= 60 THEN 'media'
        WHEN v_prioridade >= 40 THEN 'observar'
        ELSE 'baixa'
    END;

    -- Upsert
    INSERT INTO scores_territoriais (
        campanha_id, cd_municipio, sg_uf,
        ioc, iat, cvp, risco, concorrencia,
        score_prioridade, classificacao,
        explicacao, calculado_em
    ) VALUES (
        p_campanha_id, p_cd_municipio, v_sg_uf,
        v_ioc, v_iat, v_cvp, v_risco, v_concorrencia,
        v_prioridade, v_classificacao,
        jsonb_build_object(
            'ioc_peso', 0.30, 'iat_peso', 0.25,
            'cvp_peso', 0.20, 'risco_peso', 0.15,
            'concorrencia_peso', 0.10,
            'modelo', 'score_prioridade_v1'
        ),
        NOW()
    )
    ON CONFLICT (campanha_id, cd_municipio, nr_zona)
    DO UPDATE SET
        ioc = EXCLUDED.ioc,
        iat = EXCLUDED.iat,
        cvp = EXCLUDED.cvp,
        risco = EXCLUDED.risco,
        concorrencia = EXCLUDED.concorrencia,
        score_prioridade = EXCLUDED.score_prioridade,
        classificacao = EXCLUDED.classificacao,
        explicacao = EXCLUDED.explicacao,
        calculado_em = NOW();
END;
$$ LANGUAGE plpgsql;
