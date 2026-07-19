-- 081: registra o modelo territorial_v2_real no catalogo modelos_score.
-- Omissao da 080 encontrada no gate: fk_scores_modelo_versao exige a versao
-- catalogada antes do calcular-scores gravar (erro visto ao vivo em 19/07).
-- Idempotente (on conflict do nothing por codigo).

insert into public.modelos_score
  (codigo, nome, versao, descricao, status, formula_json, features_json, pesos_json, criado_por, ativado_em)
values (
  'territorial_v2_real',
  'Modelo Territorial v2 (presenca real TSE)',
  '2.0',
  'Scores por zona com comparecimento/abstencao REAIS do TSE (detalhe_votacao_munzona 2022, cd_eleicao 546, turno 1, sem voto em transito) via tse_comparecimento_zona (M-079/080). Substitui o sintetico 80/20 da M-067. Denominadores escopados por ano_eleicao e cd_cargo. Nome limitado a 20 chars por scores_territoriais.modelo_versao varchar(20).',
  'active',
  jsonb_build_object(
    'fonte_presenca', 'tse_comparecimento_zona',
    'ano_eleicao', 2022,
    'cd_eleicao', 546,
    'turno', 1,
    'ioc', 'taxaVotoCandidato*25 + taxaPartido*20 + taxaEspectro*20 + taxaAbstencaoReal*15 + (1-taxaVotoCandidato)*20',
    'iat', 'taxaVotoCandidato*35 + taxaPartido*30 + taxaEspectro*25 + taxaComparecimentoReal*10',
    'risco', 'taxaConcorrente*40 + (1-taxaPartido)*30 + taxaAbstencaoReal*15 + (1-taxaEspectro)*15',
    'score_prioridade', 'ioc*0.35 + iat*0.25 + cvp_invertido*0.15 + risco_invertido*0.15 + concorrencia_invertida*0.10'
  ),
  jsonb_build_object('features', array['votos_candidato','votos_partido','votos_espectro','qt_comparecimento_real','qt_abstencoes_real','total_eleitores_ano']),
  jsonb_build_object('ioc', 0.35, 'iat', 0.25, 'cvp_invertido', 0.15, 'risco_invertido', 0.15, 'concorrencia_invertida', 0.10),
  'fable_gate_fila_19_07',
  now()
)
on conflict (codigo) do nothing;
