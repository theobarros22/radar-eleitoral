-- 075: G1 — QUARENTENA / SUPERSEDED pela 080 (G1b)
--
-- NÃO APLICAR como fonte final de comparecimento.
-- A 075 removeu o 80/20 e filtrou por ano (parte válida de tse_eleitores_zona),
-- mas AINDA derivava comparecimento de votos_total e abstenção por subtração
-- perfil−votos — isso NÃO é o oficial TSE (C2: detalhe_votacao_munzona).
--
-- Fonte final de presença: migration 079 (tabela) + 080 (fn + RLS + scores v2)
-- + import scripts/import_tse_comparecimento_rj_2022.py.
--
-- Se 075 já foi aplicada: a 080 sobrescreve fn_zonas_com_votacao; a rebuild de
-- tse_eleitores_zona com ano_eleicao permanece útil como checagem auxiliar.
--
-- --- histórico original abaixo (não usar como contrato de presença) ---
-- PROBLEMA (auditoria 19/07 R-P1-5): 80/20 sintético + soma de anos.
-- DECISÃO 075 (obsoleta p/ presença): votos_total como comparecimento.

-- ------------------------------------------------------------
-- 1. Pré-agregação de eleitores COM ano_eleicao
-- ------------------------------------------------------------
drop table if exists public.tse_eleitores_zona cascade;

create table public.tse_eleitores_zona (
  sg_uf text not null,
  ano_eleicao smallint not null,
  cd_municipio int not null,
  nr_zona smallint not null,
  total_eleitores bigint not null,
  primary key (sg_uf, ano_eleicao, cd_municipio, nr_zona)
);

comment on table public.tse_eleitores_zona is
  'Pré-agregação de tse_perfil_eleitorado por UF/ano/município/zona (M-075). Um ano por linha — não somar anos. Refresh: fn_refresh_eleitores_zona(uf).';

create index idx_tez_uf_ano_mun_zona
  on public.tse_eleitores_zona (sg_uf, ano_eleicao, cd_municipio, nr_zona);

alter table public.tse_eleitores_zona enable row level security;
drop policy if exists "leitura autenticada" on public.tse_eleitores_zona;
create policy "leitura autenticada" on public.tse_eleitores_zona
  for select to authenticated using (true);

create or replace function public.fn_refresh_eleitores_zona(p_sg_uf text)
returns void
language sql
security definer
set search_path = public
as $$
  delete from public.tse_eleitores_zona where sg_uf = p_sg_uf;
  insert into public.tse_eleitores_zona (sg_uf, ano_eleicao, cd_municipio, nr_zona, total_eleitores)
  select pe.sg_uf, pe.ano_eleicao, pe.cd_municipio, pe.nr_zona, sum(pe.qt_eleitores)::bigint
  from public.tse_perfil_eleitorado pe
  where pe.sg_uf = p_sg_uf
    and pe.ano_eleicao is not null
    and pe.cd_municipio is not null
    and pe.nr_zona is not null
  group by 1, 2, 3, 4;
$$;
revoke all on function public.fn_refresh_eleitores_zona(text) from public;
grant execute on function public.fn_refresh_eleitores_zona(text) to service_role;

-- Carga inicial das UFs em produção (regra 1: SP em pausa)
select public.fn_refresh_eleitores_zona('RJ');
select public.fn_refresh_eleitores_zona('PR');

-- ------------------------------------------------------------
-- 2. fn_zonas_com_votacao: ano explícito + comparecimento derivado TSE
-- ------------------------------------------------------------
-- Remove overload de 3 args; recria com 4º opcional (default null = inferido).
drop function if exists public.fn_zonas_com_votacao(character, character varying, character varying);
drop function if exists public.fn_zonas_com_votacao(character, character varying, character varying, smallint);
drop function if exists public.fn_zonas_com_votacao(text, character varying, character varying, smallint);

create or replace function public.fn_zonas_com_votacao(
  p_sg_uf text,
  p_cargo character varying,
  p_nr_candidato character varying,
  p_ano_eleicao smallint default null
)
returns table (
  cd_municipio integer,
  nr_zona smallint,
  votos_candidato bigint,
  votos_total bigint,
  votos_partido bigint,
  votos_espectro bigint,
  total_eleitores bigint,
  comparecimento bigint,
  abstencao bigint,
  votos_concorrente_principal bigint,
  ano_eleicao smallint,
  eleitorado_presente boolean
)
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_partido varchar;
  v_espectro varchar;
  v_cd_cargo smallint;
  v_ano smallint;
begin
  v_cd_cargo := case upper(trim(p_cargo))
    when 'PRESIDENTE' then 1
    when 'GOVERNADOR' then 3
    when 'SENADOR' then 5
    when 'DEPUTADO FEDERAL' then 6
    when 'DEPUTADO ESTADUAL' then 7
    when 'DEPUTADO DISTRITAL' then 8
    when 'PREFEITO' then 11
    when 'VEREADOR' then 13
    else 6
  end;

  -- Ano-base: override explícito > municipal 2024 > federal/estadual 2022
  v_ano := coalesce(
    p_ano_eleicao,
    case when v_cd_cargo in (11, 13) then 2024 else 2022 end
  );

  select c.sg_partido into v_partido
  from public.tse_candidatos c
  where c.nr_candidato = p_nr_candidato
    and c.sg_uf = p_sg_uf
    and c.ds_cargo = p_cargo
    and c.ano_eleicao = v_ano
  limit 1;

  if v_partido is null then
    select c.sg_partido into v_partido
    from public.tse_candidatos c
    where c.nr_candidato = p_nr_candidato
      and c.sg_uf = p_sg_uf
      and c.ds_cargo = p_cargo
    limit 1;
  end if;

  if v_partido is null then
    select c.sg_partido into v_partido
    from public.tse_candidatos c
    where c.nr_partido = substring(p_nr_candidato, 1, 2)::int
      and c.sg_uf = p_sg_uf
      and c.ano_eleicao = v_ano
    limit 1;
  end if;

  if v_partido is null then
    v_partido := 'SOLIDARIEDADE';
  end if;

  v_espectro := case
    when v_partido in ('PL','PP','REPUBLICANOS','UNIÃO','NOVO','PSC','PATRIOTA','PTB','DC','PRTB','PMB') then 'DIREITA'
    when v_partido in ('PT','PSOL','PCdoB','PDT','PSB','PV','REDE','PSTU','PCB','PCO','UP') then 'ESQUERDA'
    when v_partido in ('MDB','PSDB','PSD','CIDADANIA','SOLIDARIEDADE','PODE','AVANTE','PROS') then 'CENTRO'
    else 'OUTRO'
  end;

  return query
  with votos_zona as (
    select
      z.cd_municipio,
      z.nr_zona,
      sum(z.tot_votos) filter (where z.nr_candidato = p_nr_candidato)::bigint as votos_cand,
      sum(z.tot_votos)::bigint as votos_tot,
      sum(z.tot_votos) filter (where z.sg_partido = v_partido)::bigint as votos_part,
      sum(z.tot_votos) filter (where (
        case
          when z.sg_partido in ('PL','PP','REPUBLICANOS','UNIÃO','NOVO','PSC','PATRIOTA','PTB','DC','PRTB','PMB') then 'DIREITA'
          when z.sg_partido in ('PT','PSOL','PCdoB','PDT','PSB','PV','REDE','PSTU','PCB','PCO','UP') then 'ESQUERDA'
          when z.sg_partido in ('MDB','PSDB','PSD','CIDADANIA','SOLIDARIEDADE','PODE','AVANTE','PROS') then 'CENTRO'
          else 'OUTRO'
        end
      ) = v_espectro)::bigint as votos_esp,
      coalesce(max(z.tot_votos) filter (where z.nr_candidato <> p_nr_candidato), 0)::bigint as votos_concorrente
    from public.tse_votos_zona_candidato z
    where z.sg_uf = p_sg_uf
      and z.cd_cargo = v_cd_cargo
      and z.ano_eleicao = v_ano
    group by z.cd_municipio, z.nr_zona
  ),
  eleitores_zona as (
    select
      ez.cd_municipio,
      ez.nr_zona,
      ez.total_eleitores as total_el
    from public.tse_eleitores_zona ez
    where ez.sg_uf = p_sg_uf
      and ez.ano_eleicao = v_ano
  )
  select
    vz.cd_municipio,
    vz.nr_zona,
    coalesce(vz.votos_cand, 0)::bigint,
    coalesce(vz.votos_tot, 0)::bigint,
    coalesce(vz.votos_part, 0)::bigint,
    coalesce(vz.votos_esp, 0)::bigint,
    -- SEM fallback 10000: ausência = 0 + flag
    coalesce(ez.total_el, 0)::bigint as total_eleitores,
    -- Comparecimento REAL derivado de TSE (votos do cargo no ano = urnas preenchidas)
    coalesce(vz.votos_tot, 0)::bigint as comparecimento,
    -- Abstenção real quando há eleitorado; senão 0 (motor redistribui peso)
    case
      when ez.total_el is null or ez.total_el = 0 then 0::bigint
      else greatest(ez.total_el - coalesce(vz.votos_tot, 0), 0)::bigint
    end as abstencao,
    vz.votos_concorrente,
    v_ano as ano_eleicao,
    (ez.total_el is not null and ez.total_el > 0) as eleitorado_presente
  from votos_zona vz
  left join eleitores_zona ez
    on ez.cd_municipio = vz.cd_municipio
   and ez.nr_zona = vz.nr_zona;
end;
$function$;

revoke all on function public.fn_zonas_com_votacao(text, character varying, character varying, smallint) from public;
grant execute on function public.fn_zonas_com_votacao(text, character varying, character varying, smallint)
  to authenticated, service_role;

comment on function public.fn_zonas_com_votacao(text, character varying, character varying, smallint) is
  'Zonas com votação por UF/cargo/candidato/ano. Comparecimento = soma votos do cargo (TSE derivado); abstenção = eleitorado_ano - comparecimento. Sem sintético 80/20. M-075.';

analyze public.tse_eleitores_zona;

-- Supabase pode conceder EXECUTE a anon/PUBLIC ao recriar funções. Fecha a
-- superfície explicitamente após a criação e restaura apenas os papéis previstos.
revoke all on function public.fn_refresh_eleitores_zona(text) from anon, public, authenticated;
grant execute on function public.fn_refresh_eleitores_zona(text) to service_role;

revoke all on function public.fn_zonas_com_votacao(text, character varying, character varying, smallint)
  from anon, public;
grant execute on function public.fn_zonas_com_votacao(text, character varying, character varying, smallint)
  to authenticated, service_role;
