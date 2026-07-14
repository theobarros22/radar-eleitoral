-- 047 — Feature flags + cobertura de dados por UF (Central de Comando, S0)
-- Autorizado: EXECUCAO_COMPRIMIDA_CENTRAL_COMANDO.md (Theo, 13/07/2026)

create table if not exists public.feature_flags (
  rota text primary key,
  ativa boolean not null default true,
  plano_minimo text,
  atualizado_em timestamptz not null default now()
);
alter table public.feature_flags enable row level security;
drop policy if exists feature_flags_read on public.feature_flags;
create policy feature_flags_read on public.feature_flags for select to authenticated using (true);
drop policy if exists feature_flags_admin_write on public.feature_flags;
create policy feature_flags_admin_write on public.feature_flags for all to authenticated
  using (is_platform_admin()) with check (is_platform_admin());
grant select on public.feature_flags to authenticated;

insert into public.feature_flags (rota, ativa) values
  ('/simulador', false), ('/performance', false), ('/audiencia', false),
  ('/narrativas', false), ('/biblioteca', false), ('/memoria', false),
  ('/match', false), ('/execucao', false), ('/copilot', false), ('/diretor-midia', false),
  ('/meta', true), ('/operacao', true)
on conflict (rota) do nothing;

create table if not exists public.cobertura_uf (
  sg_uf text not null,
  dimensao text not null,
  cobertura_pct numeric,
  detalhe text,
  atualizado_em timestamptz not null default now(),
  primary key (sg_uf, dimensao)
);
alter table public.cobertura_uf enable row level security;
drop policy if exists cobertura_read on public.cobertura_uf;
create policy cobertura_read on public.cobertura_uf for select to authenticated using (true);
grant select on public.cobertura_uf to authenticated;

-- funcao de recalculo (chamada por cron/edge; SECURITY DEFINER p/ ler tabelas grandes)
create or replace function public.fn_atualizar_cobertura()
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into cobertura_uf (sg_uf, dimensao, cobertura_pct, detalhe, atualizado_em)
  select sg_uf, 'coordenadas',
         round(100.0 * count(latitude) / nullif(count(*), 0), 1),
         count(latitude) || '/' || count(*) || ' locais', now()
  from tse_locais_votacao group by sg_uf
  on conflict (sg_uf, dimensao) do update
    set cobertura_pct = excluded.cobertura_pct, detalhe = excluded.detalhe, atualizado_em = now();

  insert into cobertura_uf (sg_uf, dimensao, cobertura_pct, detalhe, atualizado_em)
  select m.sg_uf, 'ibge',
         round(100.0 * count(i.cd_municipio_ibge) / nullif(count(*), 0), 1),
         count(i.cd_municipio_ibge) || '/' || count(*) || ' municipios', now()
  from ibge_municipios m left join ibge_indicadores i on i.cd_municipio_ibge = m.cd_municipio_ibge
  group by m.sg_uf
  on conflict (sg_uf, dimensao) do update
    set cobertura_pct = excluded.cobertura_pct, detalhe = excluded.detalhe, atualizado_em = now();

  insert into cobertura_uf (sg_uf, dimensao, cobertura_pct, detalhe, atualizado_em)
  select sg_uf, 'poi', case when count(*) > 0 then 100.0 else 0.0 end,
         count(*) || ' POIs', now()
  from poi_osm group by sg_uf
  on conflict (sg_uf, dimensao) do update
    set cobertura_pct = excluded.cobertura_pct, detalhe = excluded.detalhe, atualizado_em = now();

  insert into cobertura_uf (sg_uf, dimensao, cobertura_pct, detalhe, atualizado_em)
  select sg_uf, 'noticias_7d', case when count(*) >= 10 then 100.0 when count(*) > 0 then 50.0 else 0.0 end,
         count(*) || ' noticias em 7 dias', now()
  from noticias_monitoramento where coletado_at > now() - interval '7 days' group by sg_uf
  on conflict (sg_uf, dimensao) do update
    set cobertura_pct = excluded.cobertura_pct, detalhe = excluded.detalhe, atualizado_em = now();

  insert into cobertura_uf (sg_uf, dimensao, cobertura_pct, detalhe, atualizado_em)
  select sg_uf, 'tse_votacao', 100.0,
         string_agg(distinct ano_eleicao::text, ', ' order by ano_eleicao::text), now()
  from tse_votacao_secao group by sg_uf
  on conflict (sg_uf, dimensao) do update
    set cobertura_pct = excluded.cobertura_pct, detalhe = excluded.detalhe, atualizado_em = now();
end $$;
revoke all on function public.fn_atualizar_cobertura() from public;
grant execute on function public.fn_atualizar_cobertura() to service_role;

select public.fn_atualizar_cobertura();
