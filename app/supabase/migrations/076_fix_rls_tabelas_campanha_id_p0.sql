-- 076: G4 — fecha RLS em tabelas com campanha_id ainda abertas
-- Complementa 073/074 (RPCs + views). Não reescreve 073/074.
--
-- Achados:
-- - performance_redes_sociais (010): SEM enable RLS / policy
-- - ia_cache (040): RLS existe mas insert só checa user_id, não vínculo campanha
-- - score_execucoes / score_snapshots (031): policy só dono (user_id), sem members
-- - facebook_observer_sessions (após 023): tem campanha_id; policy original era superadmin
--
-- Também corrige fn_decompor_meta da 073: faltava bypass de service_role
-- (user_has_campaign_access usa auth.uid() → service_role sempre falhava).
--
-- Padrão *_member = dono OU campaign_members.ativo OU is_platform_admin().
-- NÃO APLICA sozinha. Theo aplica + get_advisors.

-- ------------------------------------------------------------
-- 0. Patch service_role em fn_decompor_meta (pós-073)
-- ------------------------------------------------------------
create or replace function public.fn_decompor_meta(p_campanha_id uuid, p_votos_total integer)
returns table (cd_municipio text, nome_municipio text, peso numeric, votos_meta integer)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
begin
  -- Igual à guarda da fn_dossie_candidato (073): service_role passa; authenticated precisa de acesso.
  if coalesce(auth.jwt() ->> 'role', '') <> 'service_role'
     and not public.user_has_campaign_access(p_campanha_id) then
    raise exception 'Campanha nao encontrada ou sem acesso';
  end if;

  return query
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
end;
$$;
revoke all on function public.fn_decompor_meta(uuid, integer) from public;
grant execute on function public.fn_decompor_meta(uuid, integer) to authenticated, service_role;

-- ------------------------------------------------------------
-- 1. performance_redes_sociais (R-P1-8)
-- ------------------------------------------------------------
do $$
begin
  if to_regclass('public.performance_redes_sociais') is null then
    raise notice 'performance_redes_sociais ausente; RLS nao aplicado';
    return;
  end if;

  alter table public.performance_redes_sociais enable row level security;
  alter table public.performance_redes_sociais force row level security;
  drop policy if exists performance_redes_sociais_member on public.performance_redes_sociais;
  create policy performance_redes_sociais_member on public.performance_redes_sociais
    for all to authenticated
    using (
      exists (select 1 from public.campanhas c where c.id = campanha_id and c.user_id = auth.uid())
      or exists (
        select 1 from public.campaign_members cm
        where cm.campanha_id = performance_redes_sociais.campanha_id
          and cm.user_id = auth.uid() and cm.ativo
      )
      or public.is_platform_admin()
    )
    with check (
      exists (select 1 from public.campanhas c where c.id = campanha_id and c.user_id = auth.uid())
      or exists (
        select 1 from public.campaign_members cm
        where cm.campanha_id = performance_redes_sociais.campanha_id
          and cm.user_id = auth.uid() and cm.ativo
      )
      or public.is_platform_admin()
    );
  grant select, insert, update, delete on public.performance_redes_sociais to authenticated;
end $$;

-- ------------------------------------------------------------
-- 2. ia_cache — insert exige acesso à campanha
-- ------------------------------------------------------------
drop policy if exists "Users can read own cache" on public.ia_cache;
drop policy if exists "Users can create cache" on public.ia_cache;
drop policy if exists ia_cache_member_read on public.ia_cache;
drop policy if exists ia_cache_member_insert on public.ia_cache;

create policy ia_cache_member_read on public.ia_cache
  for select to authenticated
  using (
    auth.uid() = user_id
    and (
      public.user_has_campaign_access(campaign_id)
      or public.is_platform_admin()
    )
  );

create policy ia_cache_member_insert on public.ia_cache
  for insert to authenticated
  with check (
    auth.uid() = user_id
    and (
      public.user_has_campaign_access(campaign_id)
      or public.is_platform_admin()
    )
  );

-- ------------------------------------------------------------
-- 3. score_execucoes / score_snapshots — members + admin
-- ------------------------------------------------------------
drop policy if exists score_snap_owner on public.score_snapshots;
drop policy if exists score_snapshots_member on public.score_snapshots;
create policy score_snapshots_member on public.score_snapshots
  for select to authenticated
  using (
    exists (select 1 from public.campanhas c where c.id = campanha_id and c.user_id = auth.uid())
    or exists (
      select 1 from public.campaign_members cm
      where cm.campanha_id = score_snapshots.campanha_id
        and cm.user_id = auth.uid() and cm.ativo
    )
    or public.is_platform_admin()
  );

drop policy if exists score_exec_owner on public.score_execucoes;
drop policy if exists score_execucoes_member on public.score_execucoes;
create policy score_execucoes_member on public.score_execucoes
  for select to authenticated
  using (
    campanha_id is null
    or exists (select 1 from public.campanhas c where c.id = campanha_id and c.user_id = auth.uid())
    or exists (
      select 1 from public.campaign_members cm
      where cm.campanha_id = score_execucoes.campanha_id
        and cm.user_id = auth.uid() and cm.ativo
    )
    or public.is_platform_admin()
  );

-- ------------------------------------------------------------
-- 4. facebook_observer_sessions — se tem campanha_id, isola por membership
--    (mantém policy superadmin se existir; adiciona member)
-- ------------------------------------------------------------
do $$
begin
  if to_regclass('public.facebook_observer_sessions') is null then
    return;
  end if;

  alter table public.facebook_observer_sessions enable row level security;

  execute $p$
    drop policy if exists facebook_observer_sessions_member on public.facebook_observer_sessions;
    create policy facebook_observer_sessions_member on public.facebook_observer_sessions
      for all to authenticated
      using (
        campanha_id is null
        or exists (select 1 from public.campanhas c where c.id = campanha_id and c.user_id = auth.uid())
        or exists (
          select 1 from public.campaign_members cm
          where cm.campanha_id = facebook_observer_sessions.campanha_id
            and cm.user_id = auth.uid() and cm.ativo
        )
        or public.is_platform_admin()
      )
      with check (
        campanha_id is null
        or exists (select 1 from public.campanhas c where c.id = campanha_id and c.user_id = auth.uid())
        or exists (
          select 1 from public.campaign_members cm
          where cm.campanha_id = facebook_observer_sessions.campanha_id
            and cm.user_id = auth.uid() and cm.ativo
        )
        or public.is_platform_admin()
      );
  $p$;
end $$;
