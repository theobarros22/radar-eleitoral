-- ============================================
-- MIGRATION 026: Views de Cruzamento de Dados
-- Radar Eleitoral | Volare Intelligence
-- Gerado em: 2026-06-26
-- ============================================
-- Prereq: tse_candidatos, tse_votacao_secao, tse_locais_votacao, tse_perfil_eleitorado

-- ─── VIEW 1: Resultado por Zona ──────────────────────────────────────────────
-- Agrega votos por candidato + zona para mapas de calor
CREATE OR REPLACE VIEW vw_resultado_zona AS
SELECT
    v.ano_eleicao,
    v.nr_turno,
    v.sg_uf,
    v.cd_municipio,
    v.nr_zona,
    v.nr_candidato,
    v.nm_candidato,
    v.sg_partido,
    SUM(v.qt_votos) AS total_votos,
    COUNT(DISTINCT v.nr_secao) AS total_secoes
FROM tse_votacao_secao v
WHERE v.qt_votos > 0
GROUP BY
    v.ano_eleicao, v.nr_turno, v.sg_uf, v.cd_municipio,
    v.nr_zona, v.nr_candidato, v.nm_candidato, v.sg_partido;

CREATE INDEX IF NOT EXISTS idx_vw_resultado_zona
    ON tse_votacao_secao(sg_uf, nr_zona, ano_eleicao)
    WHERE qt_votos > 0;

-- ─── VIEW 2: Ranking Territorial ─────────────────────────────────────────────
-- Top candidatos por municipio + % de votos
CREATE OR REPLACE VIEW vw_ranking_territorial AS
WITH votos_por_mun AS (
    SELECT
        ano_eleicao, nr_turno, sg_uf, cd_municipio,
        nr_candidato, nm_candidato, sg_partido,
        SUM(qt_votos) AS total_votos
    FROM tse_votacao_secao
    WHERE qt_votos > 0
    GROUP BY ano_eleicao, nr_turno, sg_uf, cd_municipio, nr_candidato, nm_candidato, sg_partido
),
total_mun AS (
    SELECT ano_eleicao, nr_turno, sg_uf, cd_municipio,
           SUM(total_votos) AS votos_validos
    FROM votos_por_mun
    GROUP BY ano_eleicao, nr_turno, sg_uf, cd_municipio
)
SELECT
    v.ano_eleicao,
    v.nr_turno,
    v.sg_uf,
    v.cd_municipio,
    v.nr_candidato,
    v.nm_candidato,
    v.sg_partido,
    v.total_votos,
    t.votos_validos AS total_municipio,
    ROUND((v.total_votos::NUMERIC / NULLIF(t.votos_validos, 0)) * 100, 2) AS pct_votos,
    RANK() OVER (
        PARTITION BY v.ano_eleicao, v.nr_turno, v.sg_uf, v.cd_municipio
        ORDER BY v.total_votos DESC
    ) AS posicao
FROM votos_por_mun v
JOIN total_mun t USING (ano_eleicao, nr_turno, sg_uf, cd_municipio);

-- ─── VIEW 3: Potencial Eleitoral por Zona ────────────────────────────────────
-- Cruza locais de votacao + perfil + votos para calcular potencial de crescimento
CREATE OR REPLACE VIEW vw_potencial_eleitoral AS
WITH eleitores_zona AS (
    SELECT
        ano_eleicao, sg_uf, cd_municipio, nr_zona,
        SUM(qt_eleitores) AS total_eleitores
    FROM tse_perfil_eleitorado
    GROUP BY ano_eleicao, sg_uf, cd_municipio, nr_zona
),
votos_zona AS (
    SELECT
        ano_eleicao, nr_turno, sg_uf, cd_municipio, nr_zona,
        nr_candidato, nm_candidato, sg_partido,
        SUM(qt_votos) AS total_votos
    FROM tse_votacao_secao
    WHERE qt_votos > 0
    GROUP BY ano_eleicao, nr_turno, sg_uf, cd_municipio, nr_zona, nr_candidato, nm_candidato, sg_partido
),
locais_zona AS (
    SELECT
        ano_eleicao, sg_uf, cd_municipio, nr_zona,
        COUNT(*) AS total_locais,
        AVG(latitude) AS lat_centro,
        AVG(longitude) AS lon_centro
    FROM tse_locais_votacao
    WHERE latitude IS NOT NULL
    GROUP BY ano_eleicao, sg_uf, cd_municipio, nr_zona
)
SELECT
    vz.ano_eleicao,
    vz.nr_turno,
    vz.sg_uf,
    vz.cd_municipio,
    vz.nr_zona,
    vz.nr_candidato,
    vz.nm_candidato,
    vz.sg_partido,
    vz.total_votos,
    ez.total_eleitores,
    lz.total_locais,
    lz.lat_centro,
    lz.lon_centro,
    -- Taxa de penetracao: votos / eleitores
    ROUND((vz.total_votos::NUMERIC / NULLIF(ez.total_eleitores, 0)) * 100, 2) AS taxa_penetracao_pct,
    -- Votos potenciais restantes (eleitores que nao votaram no candidato)
    GREATEST(ez.total_eleitores - vz.total_votos, 0) AS votos_potenciais,
    -- Score de potencial: zonas com baixa penetracao + muitos eleitores = alta oportunidade
    CASE
        WHEN ez.total_eleitores = 0 THEN 0
        WHEN (vz.total_votos::NUMERIC / ez.total_eleitores) < 0.10 THEN 3  -- Alto potencial
        WHEN (vz.total_votos::NUMERIC / ez.total_eleitores) < 0.25 THEN 2  -- Medio potencial
        ELSE 1                                                               -- Zona forte
    END AS score_potencial
FROM votos_zona vz
LEFT JOIN eleitores_zona ez USING (ano_eleicao, sg_uf, cd_municipio, nr_zona)
LEFT JOIN locais_zona lz USING (ano_eleicao, sg_uf, cd_municipio, nr_zona);

-- ─── VIEW 4: Perfil Demografico por Zona ─────────────────────────────────────
-- Agrega perfil do eleitor por zona para segmentacao
CREATE OR REPLACE VIEW vw_perfil_demografico_zona AS
SELECT
    p.ano_eleicao,
    p.sg_uf,
    p.cd_municipio,
    p.nr_zona,
    p.ds_faixa_etaria,
    p.ds_genero,
    p.ds_grau_escolaridade,
    SUM(p.qt_eleitores) AS qt_eleitores,
    -- Percentual dentro da zona
    ROUND(
        SUM(p.qt_eleitores)::NUMERIC / NULLIF(
            SUM(SUM(p.qt_eleitores)) OVER (
                PARTITION BY p.ano_eleicao, p.sg_uf, p.cd_municipio, p.nr_zona
            ), 0
        ) * 100, 2
    ) AS pct_zona
FROM tse_perfil_eleitorado p
GROUP BY p.ano_eleicao, p.sg_uf, p.cd_municipio, p.nr_zona,
         p.ds_faixa_etaria, p.ds_genero, p.ds_grau_escolaridade;

-- ─── VIEW 5: Resumo Municipal (para Dashboard) ───────────────────────────────
CREATE OR REPLACE VIEW vw_resumo_municipal AS
WITH v AS (
    SELECT sg_uf, cd_municipio, ano_eleicao,
           COUNT(DISTINCT nr_zona) AS zonas,
           COUNT(DISTINCT nr_secao) AS secoes,
           SUM(qt_votos) AS total_votos_validos
    FROM tse_votacao_secao WHERE qt_votos > 0
    GROUP BY sg_uf, cd_municipio, ano_eleicao
),
e AS (
    SELECT sg_uf, cd_municipio, ano_eleicao,
           SUM(qt_eleitores) AS total_eleitores
    FROM tse_perfil_eleitorado
    GROUP BY sg_uf, cd_municipio, ano_eleicao
),
l AS (
    SELECT sg_uf, cd_municipio, ano_eleicao,
           COUNT(*) AS locais,
           COUNT(*) FILTER (WHERE latitude IS NOT NULL) AS locais_georreferenciados,
           nm_municipio
    FROM tse_locais_votacao
    GROUP BY sg_uf, cd_municipio, ano_eleicao, nm_municipio
)
SELECT
    v.sg_uf,
    v.cd_municipio,
    l.nm_municipio,
    v.ano_eleicao,
    v.zonas,
    v.secoes,
    l.locais,
    l.locais_georreferenciados,
    e.total_eleitores,
    v.total_votos_validos,
    ROUND((v.total_votos_validos::NUMERIC / NULLIF(e.total_eleitores, 0)) * 100, 1) AS comparecimento_pct
FROM v
LEFT JOIN e USING (sg_uf, cd_municipio, ano_eleicao)
LEFT JOIN l USING (sg_uf, cd_municipio, ano_eleicao);

-- ─── GRANTS (RLS compativel) ─────────────────────────────────────────────────
GRANT SELECT ON vw_resultado_zona TO authenticated, anon;
GRANT SELECT ON vw_ranking_territorial TO authenticated, anon;
GRANT SELECT ON vw_potencial_eleitoral TO authenticated, anon;
GRANT SELECT ON vw_perfil_demografico_zona TO authenticated, anon;
GRANT SELECT ON vw_resumo_municipal TO authenticated, anon;
