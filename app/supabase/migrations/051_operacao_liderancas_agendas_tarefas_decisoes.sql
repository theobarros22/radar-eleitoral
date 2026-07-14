-- 049 — Operacao (Central de Comando, S2): liderancas, agendas, tarefas, decisoes + views
-- Autorizado: PLANO_CENTRAL_DE_COMANDO_2026-07-13.md §S2.1 + AJUSTE 13/07 (trilha de auditoria).
-- Requisito de arquitetura (AJUSTE 13/07): toda linha tem criado_por; decisoes e imutavel
-- (sem update/delete, nem para admin — mesmo padrao ja usado em dossie_snapshots/046).

-- ============================================================
-- LIDERANCAS
-- ============================================================
create table if not exists public.liderancas (
  id uuid primary key default gen_random_uuid(),
  campanha_id uuid not null references public.campanhas(id) on delete cascade,
  nome text not null,
  cd_municipio text not null,
  nr_zona int,
  alcance_estimado int,
  telefone text,                         -- opcional; mascarar na UI p/ roles nao-admin
  status text not null default 'potencial' check (status in ('ativa','inativa','potencial')),
  responsavel text,
  consentimento_registrado boolean not null default false,  -- LGPD: sem contato ativo sem isso
  criado_por uuid not null default auth.uid(),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index if not exists idx_liderancas_campanha on public.liderancas(campanha_id, status);
create index if not exists idx_liderancas_municipio on public.liderancas(campanha_id, cd_municipio);

-- ============================================================
-- AGENDAS
-- ============================================================
create table if not exists public.agendas (
  id uuid primary key default gen_random_uuid(),
  campanha_id uuid not null references public.campanhas(id) on delete cascade,
  tipo text not null check (tipo in ('evento','visita','reuniao','carreata','outro')),
  titulo text not null,
  cd_municipio text not null,
  data_hora timestamptz not null,
  custo_estimado numeric,                -- cruzar depois com tse_prestacao_contas (F2)
  status text not null default 'planejada' check (status in ('planejada','realizada','cancelada')),
  resultado_percebido int check (resultado_percebido between 1 and 5),
  publico_estimado int,
  criado_por uuid not null default auth.uid(),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index if not exists idx_agendas_campanha on public.agendas(campanha_id, data_hora desc);
create index if not exists idx_agendas_municipio on public.agendas(campanha_id, cd_municipio, data_hora desc);

-- ============================================================
-- TAREFAS
-- ============================================================
create table if not exists public.tarefas (
  id uuid primary key default gen_random_uuid(),
  campanha_id uuid not null references public.campanhas(id) on delete cascade,
  titulo text not null,
  descricao text,
  origem text not null default 'manual' check (origem in ('manual','ia_recomendacao','situacao_diaria')),
  origem_ref uuid,                       -- id da recomendacao/situacao que gerou a tarefa
  dossie_hash text,                      -- rastreio: qual dossie da IS sustentou a tarefa
  dono text,
  prazo date,
  status text not null default 'aberta' check (status in ('aberta','em_andamento','concluida','cancelada')),
  prioridade text not null default 'media' check (prioridade in ('alta','media','baixa')),
  criado_por uuid not null default auth.uid(),
  criado_em timestamptz not null default now(),
  concluido_em timestamptz
);
create index if not exists idx_tarefas_campanha on public.tarefas(campanha_id, status, prazo);

-- ============================================================
-- DECISOES (trilha de auditoria — AJUSTE 13/07, requisito P0)
-- Toda decisao de campanha (aceite/rejeicao de recomendacao da IA, ajuste de meta, etc.)
-- fica registrada aqui com dossie_hash + decisor + justificativa. IMUTAVEL por design:
-- sem policy de update/delete (nem para admin) — auditoria nao pode ser reescrita depois.
-- ============================================================
create table if not exists public.decisoes (
  id uuid primary key default gen_random_uuid(),
  campanha_id uuid not null references public.campanhas(id) on delete cascade,
  tipo text not null check (tipo in ('recomendacao_ia','meta','tarefa','agenda','lideranca','outro')),
  referencia_tabela text,                -- ex.: 'recomendacoes', 'metas_campanha', 'tarefas'
  referencia_id uuid,
  decisao text not null check (decisao in ('aceita','rejeitada','ajustada')),
  justificativa text not null,
  dossie_hash text,                      -- hash do dossie/snapshot que fundamentou a decisao
  decisor uuid not null default auth.uid(),
  decidido_em timestamptz not null default now()
);
create index if not exists idx_decisoes_campanha on public.decisoes(campanha_id, decidido_em desc);

-- ============================================================
-- RLS — liderancas/agendas/tarefas: CRUD para membros da campanha (mesmo padrao de 048)
-- ============================================================
do $$ declare t text; begin
  foreach t in array array['liderancas','agendas','tarefas'] loop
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

-- RLS — decisoes: SELECT + INSERT apenas (nunca update/delete, nem admin). Forced.
alter table public.decisoes enable row level security;
alter table public.decisoes force row level security;

drop policy if exists decisoes_read_own on public.decisoes;
create policy decisoes_read_own on public.decisoes for select to authenticated
  using (exists (select 1 from public.campanhas c where c.id = campanha_id and c.user_id = auth.uid())
      or exists (select 1 from public.campaign_members cm where cm.campanha_id = decisoes.campanha_id and cm.user_id = auth.uid() and cm.ativo)
      or is_platform_admin());

drop policy if exists decisoes_insert_own on public.decisoes;
create policy decisoes_insert_own on public.decisoes for insert to authenticated
  with check (exists (select 1 from public.campanhas c where c.id = campanha_id and c.user_id = auth.uid())
      or exists (select 1 from public.campaign_members cm where cm.campanha_id = decisoes.campanha_id and cm.user_id = auth.uid() and cm.ativo));

grant select, insert on public.decisoes to authenticated;
-- Sem policy de update/delete = negado por padrao (RLS). Nao criar grant de update/delete aqui.

-- ============================================================
-- VIEWS DE INTELIGENCIA
-- ============================================================

-- Territorios com score alto e sem presenca de campanha ha 21+ dias.
create or replace view public.vw_territorio_abandonado as
select
  s.campanha_id,
  s.cd_municipio,
  s.sg_uf,
  s.score_prioridade,
  s.classificacao,
  max(a.data_hora) filter (where a.status in ('planejada','realizada')) as ultima_agenda,
  case when max(a.data_hora) filter (where a.status in ('planejada','realizada')) is null
       then null
       else extract(day from now() - max(a.data_hora) filter (where a.status in ('planejada','realizada')))::int
  end as dias_sem_presenca
from public.scores_territoriais s
left join public.agendas a
  on a.campanha_id = s.campanha_id and a.cd_municipio = s.cd_municipio::text
group by s.campanha_id, s.cd_municipio, s.sg_uf, s.score_prioridade, s.classificacao
having s.score_prioridade >= 70
  and (max(a.data_hora) filter (where a.status in ('planejada','realizada')) is null
       or max(a.data_hora) filter (where a.status in ('planejada','realizada')) < now() - interval '21 days');

-- Eficiencia de agenda: % em territorio de score alto vs. custo desperdicado em score baixo (30d).
create or replace view public.vw_eficiencia_agenda as
select
  a.campanha_id,
  count(*) filter (where a.data_hora >= now() - interval '30 days') as total_agendas_30d,
  count(*) filter (where a.data_hora >= now() - interval '30 days' and coalesce(s.score_prioridade, 0) >= 60) as agendas_score_alto_30d,
  round(
    100.0 * count(*) filter (where a.data_hora >= now() - interval '30 days' and coalesce(s.score_prioridade, 0) >= 60)
    / nullif(count(*) filter (where a.data_hora >= now() - interval '30 days'), 0), 1
  ) as pct_agendas_score_alto_30d,
  coalesce(sum(a.custo_estimado) filter (where a.data_hora >= now() - interval '30 days' and coalesce(s.score_prioridade, 0) < 40), 0) as custo_desperdicio_30d
from public.agendas a
left join public.scores_territoriais s
  on s.campanha_id = a.campanha_id and s.cd_municipio::text = a.cd_municipio
group by a.campanha_id;

-- Municipios prioritarios sem lideranca ativa.
create or replace view public.vw_cobertura_lideranca as
select
  s.campanha_id,
  s.cd_municipio,
  s.sg_uf,
  s.score_prioridade,
  s.classificacao,
  count(l.id) filter (where l.status = 'ativa') as liderancas_ativas
from public.scores_territoriais s
left join public.liderancas l
  on l.campanha_id = s.campanha_id and l.cd_municipio = s.cd_municipio::text
where s.score_prioridade >= 70
group by s.campanha_id, s.cd_municipio, s.sg_uf, s.score_prioridade, s.classificacao
having count(l.id) filter (where l.status = 'ativa') = 0;

grant select on public.vw_territorio_abandonado, public.vw_eficiencia_agenda, public.vw_cobertura_lideranca to authenticated;
