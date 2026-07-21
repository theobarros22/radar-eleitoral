-- 088: relatório semanal agregado, isolado por campanha.
-- Metas usam as tabelas canônicas metas_campanha e metas_territorio (M-048).

create table if not exists public.funil_campanha_semanal (
  id uuid primary key default gen_random_uuid(),
  campanha_id uuid not null references public.campanhas(id) on delete cascade,
  semana_inicio date not null,
  cd_municipio int,
  nr_zona smallint,
  apoiadores_confirmados int not null default 0 check (apoiadores_confirmados >= 0),
  apoiadores_provaveis int not null default 0 check (apoiadores_provaveis >= 0),
  interessados int not null default 0 check (interessados >= 0),
  alcancados int not null default 0 check (alcancados >= 0),
  investimento_midia numeric not null default 0 check (investimento_midia >= 0),
  observacoes text,
  criado_por uuid not null default auth.uid(),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create unique index if not exists funil_campanha_semanal_escopo
  on public.funil_campanha_semanal (campanha_id, semana_inicio, coalesce(cd_municipio, -1), coalesce(nr_zona, -1));

create table if not exists public.relatorios_semanais_campanha (
  id uuid primary key default gen_random_uuid(),
  campanha_id uuid not null references public.campanhas(id) on delete cascade,
  semana_inicio date not null,
  dados jsonb not null,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (campanha_id, semana_inicio)
);

do $$ declare t text; begin
  foreach t in array array['funil_campanha_semanal'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I_member on public.%I', t, t);
    execute format($p$create policy %I_member on public.%I for all to authenticated
      using (exists (select 1 from public.campanhas c where c.id = campanha_id and c.user_id = auth.uid())
        or exists (select 1 from public.campaign_members cm where cm.campanha_id = %I.campanha_id and cm.user_id = auth.uid() and cm.ativo)
        or is_platform_admin())
      with check (exists (select 1 from public.campanhas c where c.id = campanha_id and c.user_id = auth.uid())
        or exists (select 1 from public.campaign_members cm where cm.campanha_id = %I.campanha_id and cm.user_id = auth.uid() and cm.ativo)
        or is_platform_admin())$p$, t, t, t, t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

alter table public.relatorios_semanais_campanha enable row level security;
drop policy if exists relatorios_semanais_campanha_member on public.relatorios_semanais_campanha;
create policy relatorios_semanais_campanha_member
  on public.relatorios_semanais_campanha for select to authenticated
  using (
    exists (select 1 from public.campanhas c where c.id = campanha_id and c.user_id = auth.uid())
    or exists (select 1 from public.campaign_members cm where cm.campanha_id = relatorios_semanais_campanha.campanha_id and cm.user_id = auth.uid() and cm.ativo)
    or is_platform_admin()
  );
grant select on public.relatorios_semanais_campanha to authenticated;

create or replace function public.fn_gerar_relatorio_semanal(p_campanha_id uuid, p_semana date default date_trunc('week', current_date)::date)
returns void language sql security definer set search_path = public as $$
  insert into public.relatorios_semanais_campanha (campanha_id, semana_inicio, dados)
  select p_campanha_id, p_semana, jsonb_build_object(
    'metas_campanha', coalesce((select jsonb_object_agg(cenario, votos_meta) from metas_campanha where campanha_id = p_campanha_id), '{}'::jsonb),
    'metas_territorio', coalesce((select jsonb_agg(jsonb_build_object('municipio', cd_municipio, 'zona', nr_zona, 'votos_meta', votos_meta, 'origem', origem, 'votos_proxy_atual', votos_proxy_atual)) from metas_territorio where campanha_id = p_campanha_id), '[]'::jsonb),
    'funil', (select jsonb_build_object('confirmados', coalesce(sum(apoiadores_confirmados), 0), 'provaveis', coalesce(sum(apoiadores_provaveis), 0), 'interessados', coalesce(sum(interessados), 0), 'alcancados', coalesce(sum(alcancados), 0), 'investimento_midia', coalesce(sum(investimento_midia), 0)) from funil_campanha_semanal where campanha_id = p_campanha_id and semana_inicio = p_semana),
    'liderancas_ativas', (select count(*) from liderancas where campanha_id = p_campanha_id and status = 'ativa'),
    'agendas_realizadas', (select count(*) from agendas where campanha_id = p_campanha_id and status = 'realizada' and data_hora >= p_semana and data_hora < p_semana + interval '7 days')
  )
  on conflict (campanha_id, semana_inicio) do update set dados = excluded.dados, atualizado_em = now();
$$;
revoke all on function public.fn_gerar_relatorio_semanal(uuid, date) from public;
revoke all on function public.fn_gerar_relatorio_semanal(uuid, date) from anon, authenticated;
grant execute on function public.fn_gerar_relatorio_semanal(uuid, date) to service_role;

create or replace function public.fn_cron_relatorio_semanal()
returns void language plpgsql security definer set search_path = public as $$
declare c record;
begin
  for c in select id from campanhas where status = 'ativa' loop
    perform public.fn_gerar_relatorio_semanal(c.id, date_trunc('week', current_date)::date);
  end loop;
end $$;
revoke all on function public.fn_cron_relatorio_semanal() from public;
revoke all on function public.fn_cron_relatorio_semanal() from anon, authenticated;
grant execute on function public.fn_cron_relatorio_semanal() to service_role;

do $$ begin perform cron.unschedule('relatorio-semanal-campanhas'); exception when others then null; end $$;
select cron.schedule('relatorio-semanal-campanhas', '0 11 * * 1', 'select public.fn_cron_relatorio_semanal()');
