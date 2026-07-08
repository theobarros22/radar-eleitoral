-- ============================================================
-- MIGRATION 046: Motor Territorial v1 — base determinística
-- Implementa MODEL_V1_SPEC.md (IOC + insumos do IAT + confiança)
-- ============================================================
-- Princípios (spec):
--  * Cálculo determinístico em SQL; LLM nunca produz número.
--  * IOC = pool endereçável não convertido, ajustado por concorrência,
--    normalizado por PERCENTIL dentro de UF+cargo (não por máximo).
--  * Suavização empirical Bayes do share do bloco (zonas pequenas
--    encolhem para o prior da UF).
--  * Confiança 0-100 composta e gravada junto do score.
--  * Bloco partidário é CONFIG por campanha (hipótese versionada),
--    não verdade hardcoded.
-- ============================================================

-- ── 1. Bloco partidário como configuração por campanha ─────────
ALTER TABLE campanhas
    ADD COLUMN IF NOT EXISTS bloco_partidos TEXT[] DEFAULT NULL;
COMMENT ON COLUMN campanhas.bloco_partidos IS
 'Partidos considerados "bloco acessível" para o cálculo de IOC. NULL = usar hipótese default do modelo (pesos_json de modelos_score).';

-- Perfil demográfico ALVO estruturado (evita parsear texto livre com IA)
ALTER TABLE candidato_perfil
    ADD COLUMN IF NOT EXISTS perfil_alvo_demografico JSONB DEFAULT NULL;
COMMENT ON COLUMN candidato_perfil.perfil_alvo_demografico IS
 'Config estruturada do público-alvo. Ex.: {"generos":["FEMININO"],"faixas_etarias":["25 a 34 anos","35 a 44 anos","45 a 54 anos"]}. NULL = aderência demográfica não calculável (fica null, nunca inventada).';

-- ── 2. MV base por zona e cargo (votos válidos, bloco-agnóstica) ─
DROP MATERIALIZED VIEW IF EXISTS mv_base_zona_cargo;
CREATE MATERIALIZED VIEW mv_base_zona_cargo AS
SELECT
    v.sg_uf,
    v.cd_municipio,
    v.nr_zona,
    v.ano_eleicao,
    v.cd_cargo,
    MAX(v.ds_cargo)                    AS ds_cargo,
    SUM(v.qt_votos)                    AS votos_validos,
    COUNT(DISTINCT v.nr_secao)         AS secoes
FROM tse_votacao_secao v
WHERE v.qt_votos > 0
  AND v.cd_cargo IS NOT NULL
  AND v.status_cargo = 'validado'
GROUP BY v.sg_uf, v.cd_municipio, v.nr_zona, v.ano_eleicao, v.cd_cargo;

CREATE UNIQUE INDEX IF NOT EXISTS uq_mv_base_zona_cargo
    ON mv_base_zona_cargo (sg_uf, cd_municipio, nr_zona, ano_eleicao, cd_cargo);

-- ── 3. MV votos por partido, zona e cargo (share + concorrência) ─
DROP MATERIALIZED VIEW IF EXISTS mv_votos_partido_zona_cargo;
CREATE MATERIALIZED VIEW mv_votos_partido_zona_cargo AS
SELECT
    v.sg_uf,
    v.cd_municipio,
    v.nr_zona,
    v.ano_eleicao,
    v.cd_cargo,
    v.sg_partido,
    SUM(v.qt_votos) AS votos
FROM tse_votacao_secao v
WHERE v.qt_votos > 0
  AND v.cd_cargo IS NOT NULL
  AND v.status_cargo = 'validado'
  AND v.sg_partido IS NOT NULL
  AND v.sg_partido <> ''
GROUP BY v.sg_uf, v.cd_municipio, v.nr_zona, v.ano_eleicao, v.cd_cargo, v.sg_partido;

CREATE UNIQUE INDEX IF NOT EXISTS uq_mv_votos_partido_zona_cargo
    ON mv_votos_partido_zona_cargo (sg_uf, cd_municipio, nr_zona, ano_eleicao, cd_cargo, sg_partido);
CREATE INDEX IF NOT EXISTS idx_mv_votos_partido_lookup
    ON mv_votos_partido_zona_cargo (sg_uf, ano_eleicao, cd_cargo, sg_partido);

-- ── 4. MV infra por zona (eleitorado, locais, centroide) ────────
DROP MATERIALIZED VIEW IF EXISTS mv_infra_zona;
CREATE MATERIALIZED VIEW mv_infra_zona AS
WITH eleitores AS (
    SELECT sg_uf, cd_municipio, nr_zona, ano_eleicao,
           SUM(qt_eleitores) AS eleitorado
    FROM tse_perfil_eleitorado
    GROUP BY sg_uf, cd_municipio, nr_zona, ano_eleicao
),
locais AS (
    SELECT sg_uf, cd_municipio, nr_zona, ano_eleicao,
           COUNT(*)                                        AS total_locais,
           COUNT(*) FILTER (WHERE latitude IS NOT NULL)    AS locais_georef,
           AVG(latitude)  FILTER (WHERE latitude IS NOT NULL) AS lat_centro,
           AVG(longitude) FILTER (WHERE longitude IS NOT NULL) AS lon_centro,
           MAX(nm_municipio)                               AS nm_municipio
    FROM tse_locais_votacao
    GROUP BY sg_uf, cd_municipio, nr_zona, ano_eleicao
)
SELECT
    COALESCE(e.sg_uf, l.sg_uf)                 AS sg_uf,
    COALESCE(e.cd_municipio, l.cd_municipio)   AS cd_municipio,
    COALESCE(e.nr_zona, l.nr_zona)             AS nr_zona,
    COALESCE(e.ano_eleicao, l.ano_eleicao)     AS ano_eleicao,
    e.eleitorado,
    l.nm_municipio,
    l.total_locais,
    l.locais_georef,
    l.lat_centro,
    l.lon_centro
FROM eleitores e
FULL OUTER JOIN locais l USING (sg_uf, cd_municipio, nr_zona, ano_eleicao);

CREATE UNIQUE INDEX IF NOT EXISTS uq_mv_infra_zona
    ON mv_infra_zona (sg_uf, cd_municipio, nr_zona, ano_eleicao);

-- ── 5. Função determinística: territórios v1 por zona ───────────
-- Retorna, por zona, todos os insumos + IOC normalizado por percentil.
-- Campanha-agnóstica dado o bloco: o mesmo resultado para os mesmos
-- parâmetros (auditável e testável no backtest).
CREATE OR REPLACE FUNCTION fn_territorio_v1_zonas(
    p_uf     CHAR(2),
    p_ano    SMALLINT,
    p_cargo  SMALLINT,
    p_bloco  TEXT[],
    p_prior_m NUMERIC DEFAULT 1000  -- força do prior (suavização bayesiana)
)
RETURNS TABLE (
    cd_municipio     INT,
    nm_municipio     VARCHAR,
    nr_zona          SMALLINT,
    eleitorado       BIGINT,
    votos_validos    BIGINT,
    volume_bloco     BIGINT,
    share_bloco_bruto      NUMERIC,
    share_bloco_suavizado  NUMERIC,
    comparecimento_valido  NUMERIC,   -- votos válidos do cargo / eleitorado
    hhi_concorrencia       NUMERIC,   -- 0..1 (1 = dominado por um partido)
    pool_enderecavel       NUMERIC,
    oportunidade           NUMERIC,   -- pool ajustado pela concorrência
    ioc                    NUMERIC,   -- 0..100, percentil na UF+cargo
    lat_centro             NUMERIC,
    lon_centro             NUMERIC,
    cobertura_geo          NUMERIC,   -- 0..1 locais georreferenciados
    confianca              NUMERIC    -- 0..100 composta
)
LANGUAGE sql STABLE
AS $$
WITH base AS (
    SELECT b.cd_municipio, b.nr_zona, b.votos_validos
    FROM mv_base_zona_cargo b
    WHERE b.sg_uf = p_uf AND b.ano_eleicao = p_ano AND b.cd_cargo = p_cargo
),
bloco AS (
    SELECT p.cd_municipio, p.nr_zona, SUM(p.votos) AS volume_bloco
    FROM mv_votos_partido_zona_cargo p
    WHERE p.sg_uf = p_uf AND p.ano_eleicao = p_ano AND p.cd_cargo = p_cargo
      AND p.sg_partido = ANY (p_bloco)
    GROUP BY p.cd_municipio, p.nr_zona
),
hhi AS (
    SELECT p.cd_municipio, p.nr_zona,
           SUM(POWER(p.votos::NUMERIC / NULLIF(t.votos_validos, 0), 2)) AS hhi
    FROM mv_votos_partido_zona_cargo p
    JOIN base t USING (cd_municipio, nr_zona)
    WHERE p.sg_uf = p_uf AND p.ano_eleicao = p_ano AND p.cd_cargo = p_cargo
    GROUP BY p.cd_municipio, p.nr_zona
),
prior AS (
    -- share do bloco na UF inteira = prior para suavização
    SELECT COALESCE(SUM(bl.volume_bloco), 0)::NUMERIC
           / NULLIF(SUM(b.votos_validos), 0) AS share_uf
    FROM base b
    LEFT JOIN bloco bl USING (cd_municipio, nr_zona)
),
joined AS (
    SELECT
        b.cd_municipio,
        i.nm_municipio,
        b.nr_zona,
        i.eleitorado,
        b.votos_validos,
        COALESCE(bl.volume_bloco, 0) AS volume_bloco,
        COALESCE(bl.volume_bloco, 0)::NUMERIC / NULLIF(b.votos_validos, 0) AS share_bruto,
        -- empirical Bayes: encolhe zonas pequenas para o prior da UF
        (COALESCE(bl.volume_bloco, 0) + p_prior_m * pr.share_uf)
            / NULLIF(b.votos_validos + p_prior_m, 0) AS share_suav,
        b.votos_validos::NUMERIC / NULLIF(i.eleitorado, 0) AS comparecimento,
        COALESCE(h.hhi, 0) AS hhi,
        i.lat_centro,
        i.lon_centro,
        CASE WHEN COALESCE(i.total_locais, 0) > 0
             THEN i.locais_georef::NUMERIC / i.total_locais
             ELSE 0 END AS cobertura_geo,
        (i.eleitorado IS NOT NULL) AS tem_perfil
    FROM base b
    LEFT JOIN bloco bl USING (cd_municipio, nr_zona)
    LEFT JOIN hhi   h  USING (cd_municipio, nr_zona)
    LEFT JOIN mv_infra_zona i
           ON i.sg_uf = p_uf AND i.ano_eleicao = p_ano
          AND i.cd_municipio = b.cd_municipio AND i.nr_zona = b.nr_zona
    CROSS JOIN prior pr
),
calc AS (
    SELECT
        j.*,
        -- pool endereçável: eleitores que comparecem, votam válido e no bloco
        COALESCE(j.eleitorado, 0) * COALESCE(j.comparecimento, 0) * COALESCE(j.share_suav, 0)
            AS pool,
        -- oportunidade = pool ajustado pela concorrência (HHI alto = mercado fechado)
        COALESCE(j.eleitorado, 0) * COALESCE(j.comparecimento, 0) * COALESCE(j.share_suav, 0)
            * (1 - COALESCE(j.hhi, 0)) AS oport
    FROM joined j
)
SELECT
    c.cd_municipio,
    c.nm_municipio,
    c.nr_zona,
    c.eleitorado,
    c.votos_validos,
    c.volume_bloco,
    ROUND(c.share_bruto, 4)      AS share_bloco_bruto,
    ROUND(c.share_suav, 4)       AS share_bloco_suavizado,
    ROUND(c.comparecimento, 4)   AS comparecimento_valido,
    ROUND(c.hhi, 4)              AS hhi_concorrencia,
    ROUND(c.pool, 1)             AS pool_enderecavel,
    ROUND(c.oport, 1)            AS oportunidade,
    -- normalização por percentil (spec: nunca por máximo)
    ROUND((PERCENT_RANK() OVER (ORDER BY c.oport))::NUMERIC * 100, 2) AS ioc,
    ROUND(c.lat_centro::NUMERIC, 6),
    ROUND(c.lon_centro::NUMERIC, 6),
    ROUND(c.cobertura_geo, 3)    AS cobertura_geo,
    -- confiança composta (spec §3): amostra, cobertura geo, perfil, atualidade
    ROUND(100 * (
        0.35 * LEAST(1, LN(1 + c.votos_validos) / LN(1 + 50000)) +
        0.25 * c.cobertura_geo +
        0.25 * (CASE WHEN c.tem_perfil THEN 1 ELSE 0 END) +
        0.15 * (CASE WHEN p_ano >= 2024 THEN 1.0 ELSE 0.85 END)
    ), 1) AS confianca
FROM calc c;
$$;

COMMENT ON FUNCTION fn_territorio_v1_zonas IS
 'Motor Territorial v1 (MODEL_V1_SPEC): insumos determinísticos + IOC por zona. '
 'Mesmos parâmetros = mesmo resultado (auditável). Consumida por calcular-scores-v1 e backtest.';

-- ── 5b. Aderência demográfica por zona (insumo do IAT) ──────────
-- Share do eleitorado da zona que pertence ao público-alvo, normalizado
-- por percentil na UF. Público-alvo vem de config estruturada
-- (candidato_perfil.perfil_alvo_demografico), nunca de inferência.
CREATE OR REPLACE FUNCTION fn_aderencia_demografica_zonas(
    p_uf      CHAR(2),
    p_ano     SMALLINT,
    p_generos TEXT[],
    p_faixas  TEXT[]
)
RETURNS TABLE (
    cd_municipio INT,
    nr_zona      SMALLINT,
    share_alvo   NUMERIC,   -- 0..1 fração do eleitorado no público-alvo
    aderencia    NUMERIC    -- 0..100 percentil na UF
)
LANGUAGE sql STABLE
AS $$
SELECT
    s.cd_municipio,
    s.nr_zona,
    ROUND(s.share_alvo, 4),
    ROUND((PERCENT_RANK() OVER (ORDER BY s.share_alvo))::NUMERIC * 100, 2)
FROM (
    SELECT
        p.cd_municipio,
        p.nr_zona,
        SUM(p.qt_eleitores) FILTER (
            WHERE (p_generos IS NULL OR p.ds_genero = ANY (p_generos))
              AND (p_faixas  IS NULL OR p.ds_faixa_etaria = ANY (p_faixas))
        )::NUMERIC / NULLIF(SUM(p.qt_eleitores), 0) AS share_alvo
    FROM tse_perfil_eleitorado p
    WHERE p.sg_uf = p_uf AND p.ano_eleicao = p_ano
    GROUP BY p.cd_municipio, p.nr_zona
) s
WHERE s.share_alvo IS NOT NULL;
$$;

-- ── 6. Registrar o modelo v1 no catálogo (status: testing) ──────
INSERT INTO modelos_score (codigo, nome, versao, descricao, status, formula_json, pesos_json)
VALUES (
    'territorial_v1',
    'Motor Territorial v1',
    '1.0.0',
    'IOC por pool endereçável ajustado por concorrência (HHI), suavização empirical Bayes, normalização por percentil, confiança composta. IAT calculado na edge function calcular-scores-v1 (demográfica + histórica; temática/digital null até fontes conectadas).',
    'testing',
    '{
      "ioc": "percentil(eleitorado × comparecimento × share_bloco_suavizado × (1 − hhi))",
      "iat": "renormaliza({demografica:0.35, tematica:0.30, digital:0.20, historica:0.15}) sobre dimensões disponíveis",
      "confianca": "0.35·amostra + 0.25·cobertura_geo + 0.25·perfil + 0.15·atualidade"
    }'::jsonb,
    '{
      "prior_m": 1000,
      "iat_pesos_hipotese": {"demografica": 0.35, "tematica": 0.30, "digital": 0.20, "historica": 0.15},
      "prioridade_pesos_hipotese": {"ioc": 0.6, "iat": 0.4},
      "bloco_default_hipotese": ["SOLIDARIEDADE","PODE","PODEMOS","REPUBLICANOS","MDB","PSD","PP","PSDB","PATRIOTA","CIDADANIA","AVANTE","PRD","PSC","PTB","PROS","AGIR","PMB","PMN"],
      "nota": "Pesos são HIPÓTESE até validação no backtest (BACKTEST_PLAN.md §7)."
    }'::jsonb
)
ON CONFLICT (codigo) DO UPDATE SET
    versao = EXCLUDED.versao,
    descricao = EXCLUDED.descricao,
    formula_json = EXCLUDED.formula_json,
    pesos_json = EXCLUDED.pesos_json;

-- ── 7. Incluir as novas MVs no refresh global ────────────────────
CREATE OR REPLACE FUNCTION refresh_motor_territorial_v1()
RETURNS void LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
    REFRESH MATERIALIZED VIEW mv_base_zona_cargo;
    REFRESH MATERIALIZED VIEW mv_votos_partido_zona_cargo;
    REFRESH MATERIALIZED VIEW mv_infra_zona;
END $$;

-- ── 8. Grants (MVs são dados públicos agregados do TSE) ─────────
GRANT SELECT ON mv_base_zona_cargo, mv_votos_partido_zona_cargo, mv_infra_zona
    TO authenticated, anon;
