-- Snapshot of tse_votacao_secao BEFORE Migration 035

CREATE TABLE IF NOT EXISTS tse_votacao_secao (
    id uuid NOT NULL DEFAULT gen_random_uuid(),
    ano_eleicao smallint NOT NULL,
    nr_turno smallint DEFAULT 1,
    sg_uf character(2) NOT NULL,
    cd_municipio integer NOT NULL,
    nr_zona smallint NOT NULL,
    nr_secao smallint,
    nr_candidato character varying(10),
    nm_candidato character varying(200),
    sg_partido character varying(20),
    qt_votos integer NOT NULL DEFAULT 0
);

-- Index: tse_votacao_secao_pkey
CREATE UNIQUE INDEX tse_votacao_secao_pkey ON ONLY public.tse_votacao_secao USING btree (id, ano_eleicao);
-- Index: idx_vot_uf_zona
CREATE INDEX idx_vot_uf_zona ON ONLY public.tse_votacao_secao USING btree (sg_uf, nr_zona, ano_eleicao);
-- Index: idx_vot_municipio
CREATE INDEX idx_vot_municipio ON ONLY public.tse_votacao_secao USING btree (cd_municipio, ano_eleicao);
-- Index: idx_vot_candidato
CREATE INDEX idx_vot_candidato ON ONLY public.tse_votacao_secao USING btree (nr_candidato, sg_uf, ano_eleicao);
-- Index: idx_vw_resultado_zona
CREATE INDEX idx_vw_resultado_zona ON ONLY public.tse_votacao_secao USING btree (sg_uf, nr_zona, ano_eleicao) WHERE (qt_votos > 0);
