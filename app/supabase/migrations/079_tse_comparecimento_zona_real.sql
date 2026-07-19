-- 079: C2 - comparecimento e abstencao reais por zona (TSE)
--
-- Fonte prevista: detalhe_votacao_munzona_2022.zip.
-- O arquivo repete os mesmos totais de presenca para cada cargo. A tabela
-- guarda uma linha normalizada por eleicao/turno/zona, com os cargos de origem
-- apenas para rastreabilidade.
--
-- Esta migration cria somente a tabela-alvo. Nao carrega dados, nao cria
-- policy/grant/function/view e nao deve ser aplicada sem revisao do Theo.

create table if not exists public.tse_comparecimento_zona (
  ano_eleicao smallint not null,
  cd_tipo_eleicao smallint not null,
  cd_eleicao integer not null,
  nr_turno smallint not null,
  sg_uf char(2) not null,
  cd_municipio integer not null,
  nm_municipio text not null,
  nr_zona smallint not null,
  st_voto_em_transito boolean not null default false,

  qt_aptos bigint not null,
  qt_comparecimento bigint not null,
  qt_abstencoes bigint not null,
  qt_secoes_principais integer not null,
  qt_secoes_agregadas integer not null,
  qt_secoes_nao_instaladas integer not null,
  qt_total_secoes integer not null,
  qt_eleitores_secoes_nao_instaladas integer not null,

  cargos_origem smallint[] not null,
  dt_geracao date,
  dt_ultima_totalizacao date,
  arquivo_origem text not null,
  arquivo_sha256 text not null,
  importado_em timestamptz not null default now(),

  primary key (
    ano_eleicao,
    cd_eleicao,
    nr_turno,
    sg_uf,
    cd_municipio,
    nr_zona,
    st_voto_em_transito
  ),

  constraint tse_comparecimento_zona_ano_check
    check (ano_eleicao between 2000 and 2100),
  constraint tse_comparecimento_zona_turno_check
    check (nr_turno > 0),
  constraint tse_comparecimento_zona_uf_check
    check (sg_uf ~ '^[A-Z]{2}$'),
  constraint tse_comparecimento_zona_quantidades_check
    check (
      qt_aptos >= 0
      and qt_comparecimento >= 0
      and qt_abstencoes >= 0
      and qt_comparecimento <= qt_aptos
      and qt_abstencoes <= qt_aptos
      and qt_aptos = qt_comparecimento + qt_abstencoes
    ),
  constraint tse_comparecimento_zona_secoes_check
    check (
      qt_secoes_principais >= 0
      and qt_secoes_agregadas >= 0
      and qt_secoes_nao_instaladas >= 0
      and qt_total_secoes >= 0
      and qt_eleitores_secoes_nao_instaladas >= 0
    ),
  constraint tse_comparecimento_zona_cargos_check
    check (coalesce(cardinality(cargos_origem), 0) > 0),
  constraint tse_comparecimento_zona_sha256_check
    check (arquivo_sha256 ~ '^[0-9A-Fa-f]{64}$')
);

create index if not exists idx_tse_comparecimento_zona_join
  on public.tse_comparecimento_zona
    (sg_uf, ano_eleicao, nr_turno, cd_municipio, nr_zona)
  include (qt_aptos, qt_comparecimento, qt_abstencoes);

create index if not exists idx_tse_comparecimento_zona_municipio
  on public.tse_comparecimento_zona
    (sg_uf, ano_eleicao, cd_eleicao, nr_turno, cd_municipio);

alter table public.tse_comparecimento_zona enable row level security;

comment on table public.tse_comparecimento_zona is
  'Comparecimento, abstencoes e aptos oficiais do TSE por eleicao/turno/zona. Fonte: detalhe_votacao_munzona; uma linha normalizada por zona.';

comment on column public.tse_comparecimento_zona.cargos_origem is
  'Cargos cujas linhas oficiais repetidas foram validadas como identicas antes da normalizacao.';

