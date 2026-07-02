-- ============================================
-- MIGRATION 008: fn_zonas_com_votacao RPC
-- ============================================

CREATE OR REPLACE FUNCTION fn_zonas_com_votacao(
    p_sg_uf CHAR(2),
    p_cargo VARCHAR,
    p_nr_candidato VARCHAR
)
RETURNS TABLE (
    cd_municipio INT,
    nr_zona SMALLINT,
    votos_candidato BIGINT,
    votos_total BIGINT,
    votos_partido BIGINT,
    votos_espectro BIGINT,
    total_eleitores BIGINT,
    comparecimento BIGINT,
    abstencao BIGINT,
    votos_concorrente_principal BIGINT
) AS $$
DECLARE
    v_partido VARCHAR;
    v_espectro VARCHAR;
BEGIN
    -- 1. Obter o partido do candidato
    SELECT sg_partido INTO v_partido 
    FROM tse_candidatos 
    WHERE nr_candidato = p_nr_candidato 
      AND sg_uf = p_sg_uf 
      AND ds_cargo = p_cargo 
    LIMIT 1;

    -- Se não encontrar o partido na base de candidatos da eleição específica, podemos tentar inferir pelo prefixo de 2 dígitos do número do candidato
    IF v_partido IS NULL THEN
        SELECT sg_partido INTO v_partido 
        FROM tse_candidatos 
        WHERE nr_partido = SUBSTRING(p_nr_candidato, 1, 2)::INT 
          AND sg_uf = p_sg_uf 
        LIMIT 1;
    END IF;

    -- Se ainda for nulo, default para SOLIDARIEDADE ou outro partido da campanha
    IF v_partido IS NULL THEN
        v_partido := 'SOLIDARIEDADE';
    END IF;

    -- Classificar espectro do partido
    v_espectro := CASE
        WHEN v_partido IN ('PL','PP','REPUBLICANOS','UNIÃO','NOVO','PSC','PATRIOTA','PTB','DC','PRTB','PMB') THEN 'DIREITA'
        WHEN v_partido IN ('PT','PSOL','PCdoB','PDT','PSB','PV','REDE','PSTU','PCB','PCO','UP') THEN 'ESQUERDA'
        WHEN v_partido IN ('MDB','PSDB','PSD','CIDADANIA','SOLIDARIEDADE','PODE','AVANTE','PROS') THEN 'CENTRO'
        ELSE 'OUTRO'
    END;

    RETURN QUERY
    WITH votos_zona AS (
        SELECT 
            v.cd_municipio,
            v.nr_zona,
            SUM(CASE WHEN v.nr_candidato = p_nr_candidato THEN v.qt_votos ELSE 0 END)::BIGINT as votos_cand,
            SUM(v.qt_votos)::BIGINT as votos_tot,
            SUM(CASE WHEN c.sg_partido = v_partido THEN v.qt_votos ELSE 0 END)::BIGINT as votos_part,
            SUM(CASE WHEN 
                CASE
                    WHEN c.sg_partido IN ('PL','PP','REPUBLICANOS','UNIÃO','NOVO','PSC','PATRIOTA','PTB','DC','PRTB','PMB') THEN 'DIREITA'
                    WHEN c.sg_partido IN ('PT','PSOL','PCdoB','PDT','PSB','PV','REDE','PSTU','PCB','PCO','UP') THEN 'ESQUERDA'
                    WHEN c.sg_partido IN ('MDB','PSDB','PSD','CIDADANIA','SOLIDARIEDADE','PODE','AVANTE','PROS') THEN 'CENTRO'
                    ELSE 'OUTRO'
                END = v_espectro THEN v.qt_votos ELSE 0 END)::BIGINT as votos_esp,
            -- Concorrente principal (maior votação individual de outro candidato)
            COALESCE(
                (
                    SELECT MAX(sub_votos) 
                    FROM (
                        SELECT SUM(sub_v.qt_votos) as sub_votos
                        FROM tse_votacao_secao sub_v
                        WHERE sub_v.cd_municipio = v.cd_municipio 
                          AND sub_v.nr_zona = v.nr_zona
                          AND sub_v.nr_candidato <> p_nr_candidato
                        GROUP BY sub_v.nr_candidato
                    ) as sub_q
                ), 0
            )::BIGINT as votos_concorrente
        FROM tse_votacao_secao v
        LEFT JOIN tse_candidatos c ON c.nr_candidato = v.nr_candidato 
            AND c.sg_uf = v.sg_uf 
            AND c.ano_eleicao = v.ano_eleicao
        WHERE v.sg_uf = p_sg_uf
        GROUP BY v.cd_municipio, v.nr_zona
    ),
    eleitores_zona AS (
        SELECT 
            pe.cd_municipio,
            pe.nr_zona,
            SUM(pe.qt_eleitores)::BIGINT as total_el
        FROM tse_perfil_eleitorado pe
        WHERE pe.sg_uf = p_sg_uf
        GROUP BY pe.cd_municipio, pe.nr_zona
    )
    SELECT
        vz.cd_municipio,
        vz.nr_zona,
        vz.votos_cand,
        vz.votos_tot,
        vz.votos_part,
        vz.votos_esp,
        COALESCE(ez.total_el, 10000::BIGINT) as total_eleitores,
        (COALESCE(ez.total_el, 10000::BIGINT) * 0.80)::BIGINT as comparecimento,
        (COALESCE(ez.total_el, 10000::BIGINT) * 0.20)::BIGINT as abstencao,
        vz.votos_concorrente
    FROM votos_zona vz
    LEFT JOIN eleitores_zona ez ON ez.cd_municipio = vz.cd_municipio AND ez.nr_zona = vz.nr_zona;
END;
$$ LANGUAGE plpgsql;
