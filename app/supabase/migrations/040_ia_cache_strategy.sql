create extension if not exists pgcrypto;

create table if not exists public.ia_cache (
  id uuid primary key default gen_random_uuid(),
  cache_key text not null unique,
  prompt text not null,
  result jsonb not null,
  campaign_id uuid not null references public.campanhas(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '24 hours')
);

create index if not exists idx_ia_cache_expires_at on public.ia_cache (expires_at);
create index if not exists idx_ia_cache_campaign_id on public.ia_cache (campaign_id);

alter table public.ia_cache enable row level security;

drop policy if exists "Users can read own cache" on public.ia_cache;
drop policy if exists "Users can create cache" on public.ia_cache;

create policy "Users can read own cache"
on public.ia_cache
for select
using (auth.uid() = user_id);

create policy "Users can create cache"
on public.ia_cache
for insert
with check (auth.uid() = user_id);

