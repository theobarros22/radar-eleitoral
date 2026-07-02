-- ============================================
-- MIGRATION 003: IBGE + DataSUS (Bloco 2)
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
