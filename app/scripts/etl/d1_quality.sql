-- D1 QUALIDADE (rodar APÓS a carga canônica — regra D1 §13). Camada canônica = tse_votacao_secao validada.
-- 1) cobertura por cargo
SELECT ano_eleicao, cd_cargo, ds_cargo, COUNT(*) linhas, SUM(qt_votos) votos,
       COUNT(DISTINCT cd_municipio) municipios
FROM tse_votacao_secao WHERE sg_uf='SP' AND status_cargo='validado'
GROUP BY 1,2,3 ORDER BY 1,2;
-- 2) nulos/invalidos no recorte validado
SELECT
  COUNT(*) FILTER (WHERE ano_eleicao IS NULL)   ano_nulo,
  COUNT(*) FILTER (WHERE sg_uf IS NULL)          uf_nulo,
  COUNT(*) FILTER (WHERE cd_cargo IS NULL)       cargo_nulo,
  COUNT(*) FILTER (WHERE cd_municipio IS NULL)   mun_nulo,
  COUNT(*) FILTER (WHERE qt_votos IS NULL)       votos_nulo,
  COUNT(*) FILTER (WHERE qt_votos < 0)           votos_neg,
  COUNT(*) FILTER (WHERE etl_run_id IS NULL)     sem_run
FROM tse_votacao_secao WHERE status_cargo='validado' AND sg_uf='SP';
-- 3) mistura de cargos: cada recorte deve ter 1 cd_cargo só
SELECT ano_eleicao, COUNT(DISTINCT cd_cargo) cargos_distintos
FROM tse_votacao_secao WHERE sg_uf='SP' AND status_cargo='validado'
GROUP BY 1;
-- 4) duplicidades pela chave natural
SELECT ano_eleicao, cd_municipio, nr_zona, nr_secao, nr_candidato, sg_partido, cd_cargo, COUNT(*)
FROM tse_votacao_secao WHERE sg_uf='SP' AND status_cargo='validado'
GROUP BY 1,2,3,4,5,6,7 HAVING COUNT(*)>1 LIMIT 50;
-- 5) rejeicoes
SELECT motivo, COUNT(*) FROM etl_rejected_rows GROUP BY 1 ORDER BY 2 DESC;
