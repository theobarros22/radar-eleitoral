-- 054: pre-agrega eleitores por municipio para fn_decompor_meta
-- Motivo: fn_decompor_meta fazia lateral sum(qt_eleitores) em tse_perfil_eleitorado
-- por municipio (>60s) e estourava o statement_timeout. Mesmo padrao da 053.

create table if not exists public.tse_eleitores_municipio (
  cd_municipio text primary key,
  sg_uf text,
  eleitores bigint not null
);

comment on table public.tse_eleitores_municipio is
  'Pre-agregacao de tse_perfil_eleitorado por municipio. Fonte da fn_decompor_meta. Recarregar via fn_refresh_eleitores_municipio apos nova carga TSE.';

create or replace function public.fn_refresh_eleitores_municipio()
returns void language sql security definer set search_path = public as $$
  truncate public.tse_eleitores_municipio;
  insert into public.tse_eleitores_municipio (cd_municipio, sg_uf, eleitores)
  select cd_municipio::text, max(sg_uf), sum(qt_eleitores)
  from tse_perfil_eleitorado
  where cd_municipio is not null
  group by cd_municipio::text;
$$;
revoke all on function public.fn_refresh_eleitores_municipio() from public;
grant execute on function public.fn_refresh_eleitores_municipio() to service_role;

select public.fn_refresh_eleitores_municipio();

alter table public.tse_eleitores_municipio enable row level security;
drop policy if exists "leitura autenticada" on public.tse_eleitores_municipio;
create policy "leitura autenticada" on public.tse_eleitores_municipio
  for select to authenticated using (true);

-- reescreve fn_decompor_meta sobre a pre-agregacao
create or replace function public.fn_decompor_meta(p_campanha_id uuid, p_votos_total integer)
returns table (cd_municipio text, nome_municipio text, peso numeric, votos_meta integer)
language sql security definer set search_path = public as $$
  with base as (
    select s.cd_municipio,
           coalesce(mc.nm_municipio, s.cd_municipio::text) nome,
           greatest(coalesce(s.ioc, 0), 1) * greatest(coalesce(e.eleitores, 1), 1) peso_bruto
    from scores_territoriais s
    left join municipios_correspondencia mc on mc.cd_municipio_tse::text = s.cd_municipio::text
    left join tse_eleitores_municipio e on e.cd_municipio = s.cd_municipio::text
    where s.campanha_id = p_campanha_id
  ), norm as (
    select *, peso_bruto / nullif(sum(peso_bruto) over (), 0) peso from base
  )
  select cd_municipio::text, nome, round(peso, 4),
         round(p_votos_total * peso)::integer
  from norm order by peso desc;
$$;
revoke all on function public.fn_decompor_meta(uuid, integer) from public;
grant execute on function public.fn_decompor_meta(uuid, integer) to authenticated, service_role;
