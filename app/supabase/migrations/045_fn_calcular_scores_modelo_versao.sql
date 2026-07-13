-- Corrige fn_calcular_scores para o schema atual de scores_territoriais.
-- A coluna modelo_versao e obrigatoria e precisa ser preenchida no upsert.

CREATE OR REPLACE FUNCTION public.fn_calcular_scores(p_campanha_id uuid, p_cd_municipio integer)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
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
    SELECT sg_uf INTO v_sg_uf FROM campanhas WHERE id = p_campanha_id;

    v_ioc := 50 + (random() * 40)::DECIMAL(5,2);
    v_iat := 40 + (random() * 50)::DECIMAL(5,2);
    v_cvp := 1.5 + (random() * 4)::DECIMAL(10,2);
    v_risco := 10 + (random() * 60)::DECIMAL(5,2);
    v_concorrencia := 20 + (random() * 60)::DECIMAL(5,2);

    v_prioridade := (
        v_ioc * 0.30 +
        v_iat * 0.25 +
        (100 - LEAST(v_cvp * 10, 100)) * 0.20 +
        (100 - v_risco) * 0.15 +
        (100 - v_concorrencia) * 0.10
    )::DECIMAL(5,2);

    v_classificacao := CASE
        WHEN v_prioridade >= 80 THEN 'ouro'
        WHEN v_prioridade >= 60 THEN 'prata'
        WHEN v_prioridade >= 40 THEN 'bronze'
        ELSE 'observar'
    END;

    INSERT INTO scores_territoriais (
        campanha_id, cd_municipio, sg_uf, nr_zona,
        ioc, iat, cvp, risco, concorrencia,
        score_prioridade, classificacao,
        explicacao, modelo_versao, calculado_em
    ) VALUES (
        p_campanha_id, p_cd_municipio, v_sg_uf, 55,
        v_ioc, v_iat, v_cvp, v_risco, v_concorrencia,
        v_prioridade, v_classificacao,
        jsonb_build_object(
            'ioc_peso', 0.30, 'iat_peso', 0.25,
            'cvp_peso', 0.20, 'risco_peso', 0.15,
            'concorrencia_peso', 0.10,
            'modelo', 'territorial_v0'
        ),
        'territorial_v0',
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
        modelo_versao = EXCLUDED.modelo_versao,
        calculado_em = NOW();
END;
$function$;
