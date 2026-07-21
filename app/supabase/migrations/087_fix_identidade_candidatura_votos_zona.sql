-- 087: corrige colisão de número de urna em eleições municipais.
-- Número de urna não identifica uma candidatura fora do município. A fonte
-- canônica passa a preservar turno, município e SQ_CANDIDATO na pré-agregação.

alter table public.tse_votos_zona_candidato
  add column if not exists nr_turno smallint,
  add column if not exists sq_candidato bigint,
  add column if not exists nm_candidato text,
  add column if not exists nm_municipio text;

delete from public.tse_votos_zona_candidato;

alter table public.tse_votos_zona_candidato
  drop constraint if exists tse_votos_zona_candidato_pkey;

alter table public.tse_votos_zona_candidato
  alter column nr_turno set not null,
  alter column sq_candidato set not null;

alter table public.tse_votos_zona_candidato
  add primary key (
    sg_uf,
    cd_cargo,
    ano_eleicao,
    nr_turno,
    cd_municipio,
    nr_zona,
    sq_candidato,
    nr_candidato
  );

create index if not exists idx_tvzc_candidatura
  on public.tse_votos_zona_candidato (
    sg_uf,
    ano_eleicao,
    cd_cargo,
    cd_municipio,
    sq_candidato
  );

comment on table public.tse_votos_zona_candidato is
  'Pré-agregação TSE por zona e candidatura oficial. Número de urna não é identificador exclusivo; usar turno, município e SQ_CANDIDATO.';

create or replace function public.fn_refresh_votos_zona_candidato(p_sg_uf text)
returns void
language sql
security definer
set search_path = public
as $$
  delete from public.tse_votos_zona_candidato where sg_uf = p_sg_uf;

  insert into public.tse_votos_zona_candidato (
    sg_uf,
    cd_cargo,
    ano_eleicao,
    nr_turno,
    cd_municipio,
    nm_municipio,
    nr_zona,
    sq_candidato,
    nr_candidato,
    nm_candidato,
    sg_partido,
    tot_votos
  )
  select
    v.sg_uf,
    v.cd_cargo,
    v.ano_eleicao,
    coalesce(v.nr_turno, 1),
    v.cd_municipio,
    mc.nm_municipio,
    v.nr_zona,
    coalesce(v.sq_candidato, 0),
    v.nr_candidato,
    max(v.nm_candidato),
    max(v.sg_partido),
    sum(v.qt_votos)::bigint
  from public.tse_votacao_secao v
  left join public.municipios_correspondencia mc
    on mc.sg_uf = v.sg_uf
   and mc.cd_municipio_tse = v.cd_municipio
  where v.sg_uf = p_sg_uf
    and v.cd_cargo is not null
    and v.cd_municipio is not null
    and v.nr_zona is not null
    and v.nr_candidato is not null
  group by 1, 2, 3, 4, 5, 6, 7, 8, 9;
$$;

revoke all on function public.fn_refresh_votos_zona_candidato(text) from public;
grant execute on function public.fn_refresh_votos_zona_candidato(text) to service_role;

select public.fn_refresh_votos_zona_candidato('RJ');
select public.fn_refresh_votos_zona_candidato('PR');

analyze public.tse_votos_zona_candidato;
