-- ============================================
-- MIGRATION 002: Tabelas TSE (Bloco 1)
-- ============================================

-- Candidatos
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

-- Trigger para auto-calcular geography
CREATE OR REPLACE FUNCTION update_coordenadas()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.latitude IS NOT NULL AND NEW.longitude IS NOT NULL THEN
        NEW.geo := ST_SetSRID(ST_MakePoint(NEW.longitude, NEW.latitude), 4326)::GEOGRAPHY;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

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
