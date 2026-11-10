SET maintenance_work_mem = '2GB';
SET max_parallel_maintenance_workers = 4;
CREATE INDEX IF NOT EXISTS idx_tse_votacao_nat_key ON public.tse_votacao_secao (ano_eleicao, sg_uf, cd_municipio, nr_zona, sq_candidato, cd_cargo);
CREATE INDEX IF NOT EXISTS idx_vot_municipio ON public.tse_votacao_secao (cd_municipio, ano_eleicao);
CREATE INDEX IF NOT EXISTS idx_vot_candidato ON public.tse_votacao_secao (nr_candidato, sg_uf, ano_eleicao);
CREATE INDEX IF NOT EXISTS idx_vot_cargo ON public.tse_votacao_secao (sg_uf, ano_eleicao, cd_cargo, status_cargo);
CREATE INDEX IF NOT EXISTS idx_vot_uf_zona ON public.tse_votacao_secao (sg_uf, nr_zona, ano_eleicao);
CREATE INDEX IF NOT EXISTS idx_vw_resultado_zona ON public.tse_votacao_secao (sg_uf, nr_zona, ano_eleicao) WHERE (qt_votos > 0);
ANALYZE public.tse_votacao_secao;