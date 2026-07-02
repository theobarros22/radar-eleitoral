-- ============================================
-- MIGRATION 009: Add Unique Constraint & fn_calcular_scores
-- ============================================

-- 1. Garantir constraint UNIQUE em scores_territoriais
ALTER TABLE scores_territoriais DROP CONSTRAINT IF EXISTS scores_territoriais_campanha_id_cd_municipio_nr_zona_key;
ALTER TABLE scores_territoriais ADD CONSTRAINT scores_territoriais_campanha_id_cd_municipio_nr_zona_key UNIQUE (campanha_id, cd_municipio, nr_zona);

-- 2. Criar ou substituir fn_calcular_scores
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

    -- Por enquanto: placeholder com valores baseados em dados existentes ou aleatórios coerentes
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
        WHEN v_prioridade >= 80 THEN 'ouro'
        WHEN v_prioridade >= 60 THEN 'prata'
        WHEN v_prioridade >= 40 THEN 'bronze'
        ELSE 'observar'
    END;

    -- Upsert
    INSERT INTO scores_territoriais (
        campanha_id, cd_municipio, sg_uf, nr_zona,
        ioc, iat, cvp, risco, concorrencia,
        score_prioridade, classificacao,
        explicacao, calculado_em
    ) VALUES (
        p_campanha_id, p_cd_municipio, v_sg_uf, 55, -- Usar zona 55 como padrão se nulo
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
