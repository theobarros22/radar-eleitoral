-- Camada factual compacta para consultas territoriais por cargo e partido.
-- Mantem apenas agregados oficiais necessarios ao Radar e evita usar scores/proxies como votos.

CREATE TABLE IF NOT EXISTS public.tse_resultado_municipio_partido (
  ano_eleicao SMALLINT NOT NULL,
  sg_uf CHAR(2) NOT NULL,
  cd_municipio INTEGER NOT NULL,
  nm_municipio TEXT NOT NULL,
  cd_cargo INTEGER NOT NULL REFERENCES public.dim_cargo_eleitoral(cd_cargo),
  ds_cargo TEXT NOT NULL,
  sg_partido TEXT NOT NULL,
  qt_votos BIGINT NOT NULL CHECK (qt_votos >= 0),
  fonte TEXT NOT NULL DEFAULT 'TSE - Repositorio de Dados Eleitorais',
  fonte_arquivo TEXT NOT NULL,
  checksum_recorte TEXT NOT NULL,
  status_dados TEXT NOT NULL DEFAULT 'validado' CHECK (status_dados = 'validado'),
  etl_run_id UUID REFERENCES public.etl_runs(id),
  importado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (ano_eleicao, sg_uf, cd_municipio, cd_cargo, sg_partido)
);

CREATE INDEX IF NOT EXISTS trmp_cargo_uf_ano_idx
  ON public.tse_resultado_municipio_partido (sg_uf, ano_eleicao, cd_cargo);

CREATE INDEX IF NOT EXISTS trmp_partido_idx
  ON public.tse_resultado_municipio_partido (sg_partido);

ALTER TABLE public.tse_resultado_municipio_partido ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "tse_resultado_municipio_partido_public_read"
  ON public.tse_resultado_municipio_partido;
CREATE POLICY "tse_resultado_municipio_partido_public_read"
  ON public.tse_resultado_municipio_partido
  FOR SELECT USING (TRUE);

GRANT SELECT ON public.tse_resultado_municipio_partido TO anon, authenticated;

COMMENT ON TABLE public.tse_resultado_municipio_partido IS
  'Resultados eleitorais historicos agregados por municipio, cargo e partido. Fonte factual; nao e previsao.';

NOTIFY pgrst, 'reload schema';
