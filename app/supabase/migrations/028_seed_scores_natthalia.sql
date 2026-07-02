-- ==========================================================
-- MIGRATION 028: Seed scores_territoriais para Natthalia
-- Usa dados reais de receptividade proxy SP 2024
-- Execute no Supabase Dashboard > SQL Editor
-- ==========================================================

DO $$
DECLARE
  v_campanha_id UUID;
BEGIN

  -- Pegar campanha da Natthalia (SOLIDARIEDADE / SP)
  SELECT id INTO v_campanha_id
  FROM campanhas
  WHERE sg_uf = 'SP'
    AND sg_partido = 'SOLIDARIEDADE'
    AND UPPER(nome_candidato) LIKE '%NATTHALIA%'
  ORDER BY created_at DESC
  LIMIT 1;

  IF v_campanha_id IS NULL THEN
    RAISE NOTICE 'Campanha da Natthalia não encontrada. Verifique o campo nome_candidato.';
    RETURN;
  END IF;

  RAISE NOTICE 'Campanha encontrada: %', v_campanha_id;

  -- Deletar scores antigos (se existirem)
  DELETE FROM scores_territoriais WHERE campanha_id = v_campanha_id;

  -- Inserir scores baseados na view de receptividade proxy SP
  -- IOC = score_medio (receptividade via candidatos proxy)
  -- IAT = 0.8 * score_medio (afinidade territorial estimada)
  -- Risco = 100 - score_medio (inverso da receptividade)
  -- Concorrência = 30 (estimativa base — SP é disputado)
  -- Prioridade = IOC * 0.40 + IAT * 0.30 + (100-risco) * 0.15 + (100-30) * 0.15
  INSERT INTO scores_territoriais (
    campanha_id,
    cd_municipio,
    sg_uf,
    nr_zona,
    ioc,
    iat,
    cvp,
    risco,
    concorrencia,
    score_prioridade,
    classificacao,
    explicacao,
    calculado_em
  )
  SELECT
    v_campanha_id,
    r.cd_municipio,
    'SP',
    NULL,
    -- IOC: diretamente do score de receptividade proxy
    ROUND(r.score_medio::NUMERIC, 2),
    -- IAT: 80% do score (afinidade territorial estimada)
    ROUND((r.score_medio * 0.80)::NUMERIC, 2),
    -- CVP: custo/voto estimado inversamente proporcional ao volume de votos
    ROUND(CASE
      WHEN r.total_votos_proxy > 100000 THEN 1.5
      WHEN r.total_votos_proxy > 50000  THEN 2.5
      WHEN r.total_votos_proxy > 10000  THEN 3.5
      ELSE 5.0
    END::NUMERIC, 2),
    -- Risco: inverso da receptividade, com piso de 5
    ROUND(GREATEST(5, 100 - r.score_medio)::NUMERIC, 2),
    -- Concorrência: base 30 para SP (eleitorado disputado)
    30.0,
    -- Score prioridade ponderado
    ROUND((
      r.score_medio             * 0.40 +
      (r.score_medio * 0.80)    * 0.25 +
      r.score_medio             * 0.15 +
      (100 - GREATEST(5, 100 - r.score_medio)) * 0.10 +
      70                        * 0.10
    )::NUMERIC, 2),
    -- Classificação
    CASE
      WHEN r.score_medio >= 70 THEN 'alta'
      WHEN r.score_medio >= 40 THEN 'media'
      WHEN r.score_medio >= 15 THEN 'observar'
      ELSE 'baixa'
    END,
    -- Explicação detalhada
    jsonb_build_object(
      'fonte',               'receptividade_proxy_sp_2024',
      'score_proxy',          ROUND(r.score_medio::NUMERIC, 2),
      'score_max_zona',       ROUND(r.score_max::NUMERIC, 2),
      'total_votos_proxy',    r.total_votos_proxy,
      'total_zonas',          r.total_zonas,
      'nm_municipio',         r.nm_municipio,
      'metodologia',          'Proxy via candidatos SOLIDARIEDADE + partidos similares SP 2024',
      'modelo',               'receptividade_proxy_v1',
      'taxaPartido',           ROUND(r.score_medio::NUMERIC, 2)
    ),
    NOW()
  FROM vw_receptividade_ranking_sp r
  WHERE r.score_medio > 0
  ON CONFLICT (campanha_id, cd_municipio, nr_zona)
  DO UPDATE SET
    ioc              = EXCLUDED.ioc,
    iat              = EXCLUDED.iat,
    cvp              = EXCLUDED.cvp,
    risco            = EXCLUDED.risco,
    concorrencia     = EXCLUDED.concorrencia,
    score_prioridade = EXCLUDED.score_prioridade,
    classificacao    = EXCLUDED.classificacao,
    explicacao       = EXCLUDED.explicacao,
    calculado_em     = NOW();

  RAISE NOTICE 'Scores inseridos com sucesso para campanha_id: %', v_campanha_id;
  RAISE NOTICE 'Total de municípios com score: %', (
    SELECT COUNT(*) FROM scores_territoriais WHERE campanha_id = v_campanha_id
  );

END;
$$;

-- Verificação rápida
SELECT
  COUNT(*) AS total_municipios,
  ROUND(AVG(score_prioridade), 1) AS score_medio,
  ROUND(MAX(score_prioridade), 1) AS score_max,
  COUNT(*) FILTER (WHERE classificacao = 'alta')    AS alta,
  COUNT(*) FILTER (WHERE classificacao = 'media')   AS media,
  COUNT(*) FILTER (WHERE classificacao = 'observar') AS observar,
  COUNT(*) FILTER (WHERE classificacao = 'baixa')   AS baixa
FROM scores_territoriais st
JOIN campanhas c ON c.id = st.campanha_id
WHERE c.sg_uf = 'SP' AND c.sg_partido = 'SOLIDARIEDADE';
