-- 050 — Situacao diaria (Central de Comando, S3): memoria historica imutavel do "farol".
-- Autorizado: PLANO_CENTRAL_DE_COMANDO_2026-07-13.md §S3.1 (chamado "Migration 051" no
-- doc mestre; renumerado para 050 pela sequencia real de arquivos, ver CHECKPOINT_33 §3).
--
-- Escopo desta migration: SOMENTE a tabela + RLS imutavel. A edge function
-- `situacao-diaria` (delta deterministico + chamada IS + farol por regra) e o pg_cron
-- 06h sao entrega do CODEX (handoff em EXECUCAO_COMPRIMIDA_CENTRAL_COMANDO.md), nao
-- deste arquivo.
create table if not exists public.situacao_diaria (
  id uuid primary key default gen_random_uuid(),
  campanha_id uuid not null references public.campanhas(id) on delete cascade,
  data date not null,
  status_geral text not null check (status_geral in ('verde','ambar','vermelho')),
  mudancas jsonb not null default '[]',
  riscos jsonb not null default '[]',
  oportunidades jsonb not null default '[]',
  acoes_recomendadas jsonb not null default '[]',
  dossie_hash text,
  gerado_em timestamptz not null default now(),
  unique (campanha_id, data)
);
create index if not exists idx_situacao_diaria_campanha on public.situacao_diaria(campanha_id, data desc);

-- Imutavel: mesmo padrao de dossie_snapshots (046) — RLS enabled+forced, so SELECT/INSERT.
-- NUNCA update/delete, nem para admin (nao criar policy nem grant para essas operacoes).
alter table public.situacao_diaria enable row level security;
alter table public.situacao_diaria force row level security;

drop policy if exists situacao_diaria_read_own on public.situacao_diaria;
create policy situacao_diaria_read_own on public.situacao_diaria for select to authenticated
  using (exists (select 1 from public.campanhas c where c.id = campanha_id and c.user_id = auth.uid())
      or exists (select 1 from public.campaign_members cm where cm.campanha_id = situacao_diaria.campanha_id and cm.user_id = auth.uid() and cm.ativo)
      or is_platform_admin());

-- Insert normalmente feito pela edge function via service_role (bypassa RLS); a policy
-- authenticated abaixo cobre o caso de insercao manual/teste pelo dono da campanha.
drop policy if exists situacao_diaria_insert_own on public.situacao_diaria;
create policy situacao_diaria_insert_own on public.situacao_diaria for insert to authenticated
  with check (exists (select 1 from public.campanhas c where c.id = campanha_id and c.user_id = auth.uid()));

grant select, insert on public.situacao_diaria to authenticated, service_role;
-- Sem grant/policy de update ou delete = negado por padrao. "Nunca regenera dia passado."
