-- ============================================
-- MIGRATION 006: Materialized Views
-- Pré-calculadas para performance
-- ============================================

-- Espectro ideológico por zona (classificação de partidos)
CREATE MATERIALIZED VIEW mv_espectro_zona AS
SELECT
    v.sg_uf,
    v.cd_municipio,
    v.nr_zona,
    v.ano_eleicao,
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

-- Perfil agregado por zona
CREATE MATERIALIZED VIEW mv_perfil_zona AS
SELECT
    pe.sg_uf,
    pe.cd_municipio,
    pe.nr_zona,
    pe.ano_eleicao,
    pe.ds_faixa_etaria,
    pe.ds_genero,
    SUM(pe.qt_eleitores) AS total_eleitores
FROM tse_perfil_eleitorado pe
GROUP BY pe.sg_uf, pe.cd_municipio, pe.nr_zona, pe.ano_eleicao, pe.ds_faixa_etaria, pe.ds_genero;

CREATE UNIQUE INDEX idx_mv_perfil ON mv_perfil_zona(sg_uf, nr_zona, ano_eleicao, ds_faixa_etaria, ds_genero);

-- Resumo por município
CREATE MATERIALIZED VIEW mv_resumo_municipio AS
SELECT
    v.sg_uf,
    v.cd_municipio,
    v.ano_eleicao,
    COUNT(DISTINCT v.nr_zona) AS total_zonas,
    COUNT(DISTINCT v.nr_secao) AS total_secoes,
    SUM(v.qt_votos) AS total_votos,
    COUNT(DISTINCT v.nr_candidato) AS total_candidatos
FROM tse_votacao_secao v
GROUP BY v.sg_uf, v.cd_municipio, v.ano_eleicao;

CREATE UNIQUE INDEX idx_mv_resumo ON mv_resumo_municipio(sg_uf, cd_municipio, ano_eleicao);
