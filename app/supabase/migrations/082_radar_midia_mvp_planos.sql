-- 082: Radar de Midia Eleitoral — Fase 1 (planos determinísticos e versionados).
-- NAO APLICAR sem autorizacao explicita do Theo + get_advisors apos DDL.

create table if not exists public.media_strategy_plans (
  id uuid primary key default gen_random_uuid(),
  campanha_id uuid not null references public.campanhas(id) on delete cascade,
  fase text not null check (fase in ('reconhecimento', 'autoridade', 'mobilizacao', 'reta_final')),
  objetivo text not null,
  data_inicio date not null,
  data_fim date not null check (data_fim >= data_inicio),
  orcamento_total numeric(14,2) not null check (orcamento_total > 0),
  territorios_obrigatorios jsonb not null default '[]'::jsonb,
  iqm numeric(5,2) not null check (iqm between 0 and 100),
  fontes jsonb not null default '[]'::jsonb,
  lacunas jsonb not null default '[]'::jsonb,
  compliance jsonb not null default '{}'::jsonb,
  status text not null default 'rascunho' check (status in ('rascunho', 'aguardando_aprovacao', 'aprovado', 'executado', 'arquivado')),
  created_by uuid not null references auth.users(id),
  approved_by uuid references auth.users(id),
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.media_strategy_versions (
  id uuid primary key default gen_random_uuid(),
  campanha_id uuid not null references public.campanhas(id) on delete cascade,
  plan_id uuid not null references public.media_strategy_plans(id) on delete cascade,
  versao integer not null check (versao > 0),
  modelo_versao text not null default 'media_ipm_n1_v1',
  dossie_hash text,
  pesos_ipm jsonb not null,
  input_snapshot jsonb not null,
  output_snapshot jsonb not null,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  unique (plan_id, versao)
);

create table if not exists public.media_territory_allocations (
  id uuid primary key default gen_random_uuid(),
  campanha_id uuid not null references public.campanhas(id) on delete cascade,
  version_id uuid not null references public.media_strategy_versions(id) on delete cascade,
  territorio_tipo text not null check (territorio_tipo in ('municipio', 'zona')),
  cd_municipio text not null,
  nr_zona text,
  ipm numeric(5,2) not null check (ipm between 0 and 100),
  componentes jsonb not null,
  classificacao text not null check (classificacao in ('Defender', 'Expandir', 'Conquistar', 'Disputar', 'Testar', 'Observar', 'Suspender', 'Crise')),
  fct numeric(5,2) check (fct is null or fct between 0 and 100),
  orcamento_sugerido numeric(14,2) not null check (orcamento_sugerido >= 0),
  objetivo text not null,
  justificativa jsonb not null,
  fonte jsonb not null,
  created_at timestamptz not null default now(),
  unique (version_id, territorio_tipo, cd_municipio, nr_zona)
);

create table if not exists public.media_outcomes (
  id uuid primary key default gen_random_uuid(),
  campanha_id uuid not null references public.campanhas(id) on delete cascade,
  plan_id uuid references public.media_strategy_plans(id) on delete set null,
  version_id uuid references public.media_strategy_versions(id) on delete set null,
  origem text not null check (origem in ('manual', 'social_analytics', 'csv', 'xlsx')),
  periodo_inicio date not null,
  periodo_fim date not null check (periodo_fim >= periodo_inicio),
  metricas jsonb not null,
  arquivo_nome text,
  desvio jsonb not null default '{}'::jsonb,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

create index if not exists media_strategy_plans_campaign_idx on public.media_strategy_plans(campanha_id, created_at desc);
create index if not exists media_strategy_versions_plan_idx on public.media_strategy_versions(plan_id, versao desc);
create index if not exists media_territory_allocations_version_idx on public.media_territory_allocations(version_id, ipm desc);
create index if not exists media_outcomes_campaign_period_idx on public.media_outcomes(campanha_id, periodo_inicio, periodo_fim);

do $$
declare t text;
begin
  foreach t in array array['media_strategy_plans', 'media_strategy_versions', 'media_territory_allocations', 'media_outcomes'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
    execute format('drop policy if exists %I_member on public.%I', t, t);
    execute format($p$
      create policy %I_member on public.%I for all to authenticated
      using (public.user_has_campaign_access(campanha_id) or public.is_platform_admin())
      with check (public.user_has_campaign_access(campanha_id) or public.is_platform_admin())
    $p$, t, t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

notify pgrst, 'reload schema';
