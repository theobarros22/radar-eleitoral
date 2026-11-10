-- Reconstroi a estrutura REAL do Supabase: tse_votacao_secao e uma tabela
-- PARTICIONADA POR LISTA em ano_eleicao. O backup de 04/09 perdeu isso.
DROP VIEW IF EXISTS public.tse_votacao_secao CASCADE;
DROP TABLE IF EXISTS public.tse_votacao_secao CASCADE;
DROP TABLE IF EXISTS public.tse_votacao_2016 CASCADE;
DROP TABLE IF EXISTS public.tse_votacao_2020 CASCADE;
DROP TABLE IF EXISTS public.tse_votacao_2022 CASCADE;
DROP TABLE IF EXISTS public.tse_votacao_2024 CASCADE;
DROP TABLE IF EXISTS public.tse_votacao_2026 CASCADE;

CREATE TABLE public.tse_votacao_secao (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  ano_eleicao smallint NOT NULL,
  nr_turno smallint DEFAULT 1,
  sg_uf character(2) NOT NULL,
  cd_municipio integer NOT NULL,
  nr_zona smallint NOT NULL,
  nr_secao smallint,
  nr_candidato character varying(10),
  nm_candidato character varying(200),
  sg_partido character varying(20),
  qt_votos integer DEFAULT 0 NOT NULL,
  cd_cargo integer,
  ds_cargo text,
  sq_candidato bigint,
  cd_eleicao integer,
  cd_tipo_eleicao integer,
  arquivo_origem text,
  etl_run_id uuid,
  status_cargo text DEFAULT 'cargo_desconhecido'::text,
  nr_local_votacao integer,
  nm_local_votacao text,
  ds_local_votacao_endereco text,
  CONSTRAINT tse_votacao_secao_pkey PRIMARY KEY (id, ano_eleicao)
) PARTITION BY LIST (ano_eleicao);

CREATE TABLE public.tse_votacao_2016 PARTITION OF public.tse_votacao_secao FOR VALUES IN (2016);
CREATE TABLE public.tse_votacao_2020 PARTITION OF public.tse_votacao_secao FOR VALUES IN (2020);
CREATE TABLE public.tse_votacao_2022 PARTITION OF public.tse_votacao_secao FOR VALUES IN (2022);
CREATE TABLE public.tse_votacao_2024 PARTITION OF public.tse_votacao_secao FOR VALUES IN (2024);
CREATE TABLE public.tse_votacao_2026 PARTITION OF public.tse_votacao_secao FOR VALUES IN (2026);

CREATE INDEX idx_tse_votacao_nat_key ON public.tse_votacao_secao USING btree (ano_eleicao, sg_uf, cd_municipio, nr_zona, sq_candidato, cd_cargo);
CREATE INDEX idx_vot_municipio ON public.tse_votacao_secao USING btree (cd_municipio, ano_eleicao);
CREATE INDEX idx_vot_candidato ON public.tse_votacao_secao USING btree (nr_candidato, sg_uf, ano_eleicao);
CREATE INDEX idx_vot_cargo ON public.tse_votacao_secao USING btree (sg_uf, ano_eleicao, cd_cargo, status_cargo);
CREATE INDEX idx_vot_uf_zona ON public.tse_votacao_secao USING btree (sg_uf, nr_zona, ano_eleicao);
CREATE INDEX idx_vw_resultado_zona ON public.tse_votacao_secao USING btree (sg_uf, nr_zona, ano_eleicao) WHERE (qt_votos > 0);
