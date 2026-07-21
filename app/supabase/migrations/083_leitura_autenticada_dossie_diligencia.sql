-- 083: Dossiê de Diligência Municipal — leitura agregada para usuários autenticados.
-- Dados TSE e classificação partidária são públicos; nenhum dado individual é exposto.

alter table public.tse_candidatos enable row level security;
alter table public.partidos_espectro enable row level security;

drop policy if exists tse_candidatos_authenticated_read on public.tse_candidatos;
create policy tse_candidatos_authenticated_read on public.tse_candidatos
  for select to authenticated using (true);

drop policy if exists partidos_espectro_authenticated_read on public.partidos_espectro;
create policy partidos_espectro_authenticated_read on public.partidos_espectro
  for select to authenticated using (true);

grant select on public.tse_candidatos, public.partidos_espectro to authenticated;
