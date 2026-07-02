-- ============================================================
-- RADAR ELEITORAL — SETUP COMPLETO DEV
-- Colar no SQL Editor do Supabase em uma única execução
-- Projeto: oshiovjmopuyrxzborli
-- Data: 2026-06-11
-- ============================================================

-- ============================================
-- 1. EXTENSÕES
-- ============================================
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pg_net;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================
-- 2. FUNÇÕES UTILITÁRIAS
-- ============================================

-- Trigger genérico para updated_at
CREATE OR REPLACE FUNCTION update_atualizado_em()
RETURNS TRIGGER AS $$
BEGIN
    NEW.atualizado_em := NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger para auto-calcular geography a partir de lat/lng
CREATE OR REPLACE FUNCTION update_coordenadas()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.latitude IS NOT NULL AND NEW.longitude IS NOT NULL THEN
        NEW.geo := ST_SetSRID(ST_MakePoint(NEW.longitude, NEW.latitude), 4326)::GEOGRAPHY;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- 3. BLOCO 1 — DADOS ELEITORAIS (TSE)
-- Públicos, compartilhados entre campanhas
-- ============================================

CREATE TABLE tse_candidatos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ano_eleicao SMALLINT NOT NULL,
    sg_uf CHAR(2) NOT NULL,
    cd_municipio INT,
    cd_cargo SMALLINT NOT NULL,
    ds_cargo VARCHAR(50),
    nr_candidato VARCHAR(10),
    nm_candidato VARCHAR(200) NOT NULL,
    nm_urna VARCHAR(100),
    sg_partido VARCHAR(20),
    nr_partido SMALLINT,
    ds_situacao_candidatura VARCHAR(50),
    ds_sit_tot_turno VARCHAR(50),
    qt_votos_nominais INT DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_cand_uf_ano ON tse_candidatos(sg_uf, ano_eleicao);
CREATE INDEX idx_cand_partido ON tse_candidatos(sg_partido, ano_eleicao);
CREATE INDEX idx_cand_municipio ON tse_candidatos(cd_municipio, ano_eleicao);

-- Votação por seção (particionada por ano)
CREATE TABLE tse_votacao_secao (
    id UUID DEFAULT gen_random_uuid(),
    ano_eleicao SMALLINT NOT NULL,
    nr_turno SMALLINT DEFAULT 1,
    sg_uf CHAR(2) NOT NULL,
    cd_municipio INT NOT NULL,
    nr_zona SMALLINT NOT NULL,
    nr_secao SMALLINT NOT NULL,
    nr_candidato VARCHAR(10),
    nm_candidato VARCHAR(200),
    sg_partido VARCHAR(20),
    qt_votos INT NOT NULL DEFAULT 0,
    PRIMARY KEY (id, ano_eleicao)
) PARTITION BY LIST (ano_eleicao);

CREATE TABLE tse_votacao_2022 PARTITION OF tse_votacao_secao FOR VALUES IN (2022);
CREATE TABLE tse_votacao_2024 PARTITION OF tse_votacao_secao FOR VALUES IN (2024);
CREATE TABLE tse_votacao_2026 PARTITION OF tse_votacao_secao FOR VALUES IN (2026);

CREATE INDEX idx_vot_uf_zona ON tse_votacao_secao(sg_uf, nr_zona, ano_eleicao);
CREATE INDEX idx_vot_municipio ON tse_votacao_secao(cd_municipio, ano_eleicao);
CREATE INDEX idx_vot_candidato ON tse_votacao_secao(nr_candidato, sg_uf, ano_eleicao);

-- Locais de votação com PostGIS
CREATE TABLE tse_locais_votacao (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ano_eleicao SMALLINT NOT NULL,
    sg_uf CHAR(2) NOT NULL,
    cd_municipio INT NOT NULL,
    nm_municipio VARCHAR(200),
    nr_zona SMALLINT NOT NULL,
    nr_secao SMALLINT,
    nm_local VARCHAR(300),
    ds_endereco TEXT,
    latitude DECIMAL(10,7),
    longitude DECIMAL(10,7),
    geo GEOGRAPHY(POINT, 4326),
    qtd_secoes SMALLINT DEFAULT 1,
    created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_locais_uf ON tse_locais_votacao(sg_uf, cd_municipio);
CREATE INDEX idx_locais_zona ON tse_locais_votacao(nr_zona, sg_uf);
CREATE INDEX idx_locais_geo ON tse_locais_votacao USING GIST(geo);

CREATE TRIGGER trg_locais_geo
    BEFORE INSERT OR UPDATE OF latitude, longitude ON tse_locais_votacao
    FOR EACH ROW EXECUTE FUNCTION update_coordenadas();

-- Perfil do eleitorado
CREATE TABLE tse_perfil_eleitorado (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ano_eleicao SMALLINT NOT NULL,
    sg_uf CHAR(2) NOT NULL,
    cd_municipio INT NOT NULL,
    nr_zona SMALLINT NOT NULL,
    nr_secao SMALLINT,
    ds_faixa_etaria VARCHAR(30),
    ds_genero VARCHAR(20),
    ds_grau_escolaridade VARCHAR(50),
    qt_eleitores INT NOT NULL DEFAULT 0
);
CREATE INDEX idx_perfil_zona ON tse_perfil_eleitorado(sg_uf, nr_zona, ano_eleicao);
CREATE INDEX idx_perfil_municipio ON tse_perfil_eleitorado(cd_municipio, ano_eleicao);

-- Prestação de contas
CREATE TABLE tse_prestacao_contas (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ano_eleicao SMALLINT NOT NULL,
    sg_uf CHAR(2) NOT NULL,
    nr_candidato VARCHAR(10),
    nm_candidato VARCHAR(200),
    sg_partido VARCHAR(20),
    tipo VARCHAR(20),
    valor DECIMAL(12,2),
    ds_origem VARCHAR(200),
    created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_contas_candidato ON tse_prestacao_contas(nr_candidato, sg_uf, ano_eleicao);

-- ============================================
-- 4. BLOCO 2 — IBGE + DATASUS
-- Públicos, compartilhados
-- ============================================

CREATE TABLE ibge_municipios (
    cd_municipio_ibge INT PRIMARY KEY,
    nm_municipio VARCHAR(200) NOT NULL,
    sg_uf CHAR(2) NOT NULL,
    cd_mesorregiao INT,
    nm_mesorregiao VARCHAR(100),
    cd_microrregiao INT,
    nm_microrregiao VARCHAR(100),
    populacao INT,
    area_km2 DECIMAL(10,2),
    latitude DECIMAL(10,7),
    longitude DECIMAL(10,7),
    geo GEOGRAPHY(POINT, 4326)
);

CREATE TABLE municipios_correspondencia (
    cd_municipio_tse INT NOT NULL,
    cd_municipio_ibge INT NOT NULL REFERENCES ibge_municipios(cd_municipio_ibge),
    nm_municipio VARCHAR(200),
    sg_uf CHAR(2) NOT NULL,
    PRIMARY KEY (cd_municipio_tse, sg_uf)
);
CREATE INDEX idx_corresp_ibge ON municipios_correspondencia(cd_municipio_ibge);

CREATE TABLE ibge_indicadores (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    cd_municipio_ibge INT NOT NULL REFERENCES ibge_municipios(cd_municipio_ibge),
    ano SMALLINT NOT NULL,
    idh DECIMAL(5,3),
    pib_per_capita DECIMAL(12,2),
    renda_media DECIMAL(10,2),
    taxa_urbanizacao DECIMAL(5,2),
    densidade_demografica DECIMAL(10,2),
    taxa_alfabetizacao DECIMAL(5,2),
    populacao_estimada INT,
    UNIQUE(cd_municipio_ibge, ano)
);

CREATE TABLE datasus_indicadores (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    cd_municipio_ibge INT NOT NULL REFERENCES ibge_municipios(cd_municipio_ibge),
    ano SMALLINT NOT NULL,
    leitos_sus_por_1000hab DECIMAL(6,3),
    cobertura_esf DECIMAL(5,2),
    taxa_mortalidade_infantil DECIMAL(6,2),
    internacoes_por_1000hab DECIMAL(6,2),
    medicos_por_1000hab DECIMAL(6,3),
    UNIQUE(cd_municipio_ibge, ano)
);

-- ============================================
-- 5. BLOCO 3 — CAMPANHAS E SCORES (Core MVP)
-- Multi-tenant via user_id
-- ============================================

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
    ioc DECIMAL(5,2) NOT NULL DEFAULT 0,
    iat DECIMAL(5,2) NOT NULL DEFAULT 0,
    cvp DECIMAL(10,2) NOT NULL DEFAULT 0,
    risco DECIMAL(5,2) NOT NULL DEFAULT 0,
    concorrencia DECIMAL(5,2) NOT NULL DEFAULT 0,
    score_prioridade DECIMAL(5,2) NOT NULL DEFAULT 0,
    classificacao VARCHAR(20),
    explicacao JSONB DEFAULT '{}',
    componentes JSONB DEFAULT '{}',
    modelo_versao VARCHAR(20) DEFAULT 'v1',
    calculado_em TIMESTAMPTZ DEFAULT NOW()
);
-- Unique sem nr_zona nullable — usar índice parcial
CREATE UNIQUE INDEX idx_scores_unique_com_zona
    ON scores_territoriais(campanha_id, cd_municipio, nr_zona)
    WHERE nr_zona IS NOT NULL;
CREATE UNIQUE INDEX idx_scores_unique_sem_zona
    ON scores_territoriais(campanha_id, cd_municipio)
    WHERE nr_zona IS NULL;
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
-- 6. BLOCO 4 — INTELIGÊNCIA TERRITORIAL
-- Notícias e dores locais classificadas por IA
-- ============================================

CREATE TYPE tema_territorial AS ENUM (
  'educacao', 'saude', 'seguranca', 'saneamento', 'transporte',
  'economia', 'meio_ambiente', 'habitacao', 'cultura_lazer', 'politica'
);

CREATE TYPE sentimento_tipo AS ENUM (
  'positivo', 'negativo', 'neutro'
);

CREATE TABLE inteligencia_territorial (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    campanha_id UUID NOT NULL REFERENCES campanhas(id) ON DELETE CASCADE,
    titulo TEXT NOT NULL,
    resumo TEXT,
    fonte TEXT NOT NULL,
    url_fonte TEXT,
    data_publicacao TIMESTAMPTZ,
    tema tema_territorial NOT NULL,
    sentimento sentimento_tipo NOT NULL DEFAULT 'neutro',
    urgencia SMALLINT NOT NULL DEFAULT 5 CHECK (urgencia BETWEEN 1 AND 10),
    palavras_chave TEXT[],
    bairro TEXT,
    municipio TEXT NOT NULL,
    sg_uf CHAR(2) NOT NULL,
    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    raio_metros INT DEFAULT 500,
    local_votacao_id UUID REFERENCES tse_locais_votacao(id),
    processado_por TEXT DEFAULT 'gemini',
    confianca REAL DEFAULT 0.8 CHECK (confianca BETWEEN 0 AND 1),
    ativo BOOLEAN DEFAULT true,
    criado_em TIMESTAMPTZ DEFAULT NOW(),
    atualizado_em TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_intel_campanha ON inteligencia_territorial(campanha_id);
CREATE INDEX idx_intel_tema ON inteligencia_territorial(tema);
CREATE INDEX idx_intel_municipio ON inteligencia_territorial(municipio, sg_uf);
CREATE INDEX idx_intel_geo ON inteligencia_territorial(latitude, longitude) WHERE latitude IS NOT NULL;
CREATE INDEX idx_intel_urgencia ON inteligencia_territorial(urgencia DESC) WHERE ativo = true;

CREATE TRIGGER trg_intel_updated
    BEFORE UPDATE ON inteligencia_territorial
    FOR EACH ROW EXECUTE FUNCTION update_atualizado_em();

-- ============================================
-- 7. RLS (Row Level Security)
-- ============================================

ALTER TABLE campanhas ENABLE ROW LEVEL SECURITY;
ALTER TABLE candidato_perfil ENABLE ROW LEVEL SECURITY;
ALTER TABLE campanha_territorios ENABLE ROW LEVEL SECURITY;
ALTER TABLE scores_territoriais ENABLE ROW LEVEL SECURITY;
ALTER TABLE recomendacoes ENABLE ROW LEVEL SECURITY;
ALTER TABLE relatorios ENABLE ROW LEVEL SECURITY;
ALTER TABLE inteligencia_territorial ENABLE ROW LEVEL SECURITY;

CREATE POLICY "campanhas_own" ON campanhas
    FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "perfil_via_campanha" ON candidato_perfil
    FOR ALL USING (
        EXISTS (SELECT 1 FROM campanhas c WHERE c.id = campanha_id AND c.user_id = auth.uid())
    );

CREATE POLICY "terr_via_campanha" ON campanha_territorios
    FOR ALL USING (
        EXISTS (SELECT 1 FROM campanhas c WHERE c.id = campanha_id AND c.user_id = auth.uid())
    );

CREATE POLICY "scores_via_campanha" ON scores_territoriais
    FOR ALL USING (
        EXISTS (SELECT 1 FROM campanhas c WHERE c.id = campanha_id AND c.user_id = auth.uid())
    );

CREATE POLICY "recom_via_campanha" ON recomendacoes
    FOR ALL USING (
        EXISTS (SELECT 1 FROM campanhas c WHERE c.id = campanha_id AND c.user_id = auth.uid())
    );

CREATE POLICY "relat_via_campanha" ON relatorios
    FOR ALL USING (
        EXISTS (SELECT 1 FROM campanhas c WHERE c.id = campanha_id AND c.user_id = auth.uid())
    );

CREATE POLICY "intel_read_own" ON inteligencia_territorial
    FOR SELECT USING (
        campanha_id IN (SELECT id FROM campanhas WHERE user_id = auth.uid())
    );

CREATE POLICY "intel_insert_own" ON inteligencia_territorial
    FOR INSERT WITH CHECK (
        campanha_id IN (SELECT id FROM campanhas WHERE user_id = auth.uid())
    );

-- ============================================
-- 8. FUNÇÕES SQL (PostGIS)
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
        l.id, l.nm_local, l.latitude, l.longitude,
        ST_Distance(l.geo, ST_SetSRID(ST_MakePoint(p_lon, p_lat), 4326)::GEOGRAPHY) AS distancia_metros,
        l.nr_zona, l.cd_municipio, l.nm_municipio, l.sg_uf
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
        pe.ds_faixa_etaria, pe.ds_genero, pe.ds_grau_escolaridade,
        SUM(pe.qt_eleitores)::BIGINT AS total_eleitores
    FROM tse_perfil_eleitorado pe
    WHERE pe.nr_zona = ANY(p_zonas)
      AND pe.sg_uf = p_sg_uf
      AND pe.ano_eleicao = p_ano
    GROUP BY pe.ds_faixa_etaria, pe.ds_genero, pe.ds_grau_escolaridade
    ORDER BY total_eleitores DESC;
END;
$$ LANGUAGE plpgsql STABLE;

-- ============================================
-- 9. MATERIALIZED VIEWS
-- ============================================

CREATE MATERIALIZED VIEW mv_espectro_zona AS
SELECT
    v.sg_uf, v.cd_municipio, v.nr_zona, v.ano_eleicao,
    CASE
        WHEN v.sg_partido IN ('PL','PP','REPUBLICANOS','UNIÃO','NOVO','PSC','PATRIOTA','PTB','DC','PRTB','PMB') THEN 'DIREITA'
        WHEN v.sg_partido IN ('PT','PSOL','PCdoB','PDT','PSB','PV','REDE','PSTU','PCB','PCO','UP') THEN 'ESQUERDA'
        WHEN v.sg_partido IN ('MDB','PSDB','PSD','CIDADANIA','SOLIDARIEDADE','PODE','AVANTE','PROS') THEN 'CENTRO'
        ELSE 'OUTRO'
    END AS espectro,
    SUM(v.qt_votos) AS total_votos
FROM tse_votacao_secao v
GROUP BY v.sg_uf, v.cd_municipio, v.nr_zona, v.ano_eleicao, espectro;

CREATE UNIQUE INDEX idx_mv_espectro ON mv_espectro_zona(sg_uf, cd_municipio, nr_zona, ano_eleicao, espectro);

CREATE MATERIALIZED VIEW mv_perfil_zona AS
SELECT
    pe.sg_uf, pe.cd_municipio, pe.nr_zona, pe.ano_eleicao,
    pe.ds_faixa_etaria, pe.ds_genero,
    SUM(pe.qt_eleitores) AS total_eleitores
FROM tse_perfil_eleitorado pe
GROUP BY pe.sg_uf, pe.cd_municipio, pe.nr_zona, pe.ano_eleicao, pe.ds_faixa_etaria, pe.ds_genero;

CREATE UNIQUE INDEX idx_mv_perfil ON mv_perfil_zona(sg_uf, nr_zona, ano_eleicao, ds_faixa_etaria, ds_genero);

CREATE MATERIALIZED VIEW mv_resumo_municipio AS
SELECT
    v.sg_uf, v.cd_municipio, v.ano_eleicao,
    COUNT(DISTINCT v.nr_zona) AS total_zonas,
    COUNT(DISTINCT v.nr_secao) AS total_secoes,
    SUM(v.qt_votos) AS total_votos,
    COUNT(DISTINCT v.nr_candidato) AS total_candidatos
FROM tse_votacao_secao v
GROUP BY v.sg_uf, v.cd_municipio, v.ano_eleicao;

CREATE UNIQUE INDEX idx_mv_resumo ON mv_resumo_municipio(sg_uf, cd_municipio, ano_eleicao);

-- ============================================
-- FIM DO SETUP DEV
-- Total: 15 tabelas, 3 materialized views, 2 funções PostGIS, 7 RLS policies
-- ============================================
