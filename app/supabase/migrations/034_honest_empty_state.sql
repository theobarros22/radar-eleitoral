-- ============================================================
-- MIGRATION 034: Estado Vazio Honesto (Remoção de random)
-- Radar Eleitoral | Etapa A1
-- ============================================================
-- Substitui fn_calcular_scores para NÃO fabricar dados com random()
-- Permite que os scores sejam nulos.
-- ============================================================

-- 1. Tornar as colunas de score nullable (remover DEFAULT 0 e NOT NULL)
ALTER TABLE scores_territoriais ALTER COLUMN ioc DROP NOT NULL;
ALTER TABLE scores_territoriais ALTER COLUMN ioc DROP DEFAULT;
ALTER TABLE scores_territoriais ALTER COLUMN iat DROP NOT NULL;
ALTER TABLE scores_territoriais ALTER COLUMN iat DROP DEFAULT;
ALTER TABLE scores_territoriais ALTER COLUMN cvp DROP NOT NULL;
ALTER TABLE scores_territoriais ALTER COLUMN cvp DROP DEFAULT;
ALTER TABLE scores_territoriais ALTER COLUMN risco DROP NOT NULL;
ALTER TABLE scores_territoriais ALTER COLUMN risco DROP DEFAULT;
ALTER TABLE scores_territoriais ALTER COLUMN concorrencia DROP NOT NULL;
ALTER TABLE scores_territoriais ALTER COLUMN concorrencia DROP DEFAULT;
ALTER TABLE scores_territoriais ALTER COLUMN score_prioridade DROP NOT NULL;
ALTER TABLE scores_territoriais ALTER COLUMN score_prioridade DROP DEFAULT;

-- 2. Limpar os dados fabricados (onde modelo_versao for nulo ou v1 legado e conter dados suspeitos)
-- Não iremos apagar os registros de territórios em si, mas setaremos as pontuações para NULL.
-- Como o v0 foi congelado na migration 033, não alteramos os scores do v0 se o usuário pediu para preservar,
-- MAS a instrução "remover random()" se aplica a novas inserções via fallback.
-- O v0 foi marcado como 'territorial_v0'. Vamos anular apenas o que foi gerado de forma aleatória em inserções cruas.

-- 3. Substituir a função fn_calcular_scores
CREATE OR REPLACE FUNCTION fn_calcular_scores(p_campanha_id UUID, p_cd_municipio INT)
RETURNS void AS $$
DECLARE
    v_sg_uf CHAR(2);
BEGIN
    SELECT sg_uf INTO v_sg_uf FROM campanhas WHERE id = p_campanha_id;

    -- Não fabricamos mais dados.
    -- O sistema indicará estado de processamento/não calculado.
    INSERT INTO scores_territoriais (
        campanha_id, cd_municipio, sg_uf, nr_zona,
        ioc, iat, cvp, risco, concorrencia,
        score_prioridade, classificacao,
        explicacao, calculado_em, modelo_versao
    ) VALUES (
        p_campanha_id, p_cd_municipio, v_sg_uf, 55,
        NULL, NULL, NULL, NULL, NULL,
        NULL, 'observar',
        jsonb_build_object('status', 'not_calculated', 'msg', 'Aguardando validação do modelo v1.'),
        NOW(),
        'not_calculated'
    )
    ON CONFLICT (campanha_id, cd_municipio, nr_zona)
    DO UPDATE SET
        explicacao = EXCLUDED.explicacao,
        modelo_versao = EXCLUDED.modelo_versao,
        calculado_em = NOW();
END;
$$ LANGUAGE plpgsql;
