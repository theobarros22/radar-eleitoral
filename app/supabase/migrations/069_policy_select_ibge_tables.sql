-- 069: causa raiz REAL do "PIB R$ 0,00 / IRPF NAO CONECTADO" no dashboard.
-- ibge_indicadores e ibge_municipios tem RLS habilitado e NENHUMA policy —
-- todo SELECT (anon ou authenticated) retorna vazio, e useSocioeconomico
-- caia no fallback 0. Confirmado ao vivo 18/07: dado existe (Niteroi
-- pib_per_capita=128397.37, renda_media=112548.63, 92/92 municipios RJ com
-- pib e renda), pg_policies vazio pras duas tabelas.
-- Mesmo padrao da M-059 (municipios_correspondencia): dado publico do IBGE,
-- leitura para authenticated.

drop policy if exists "leitura autenticada" on public.ibge_indicadores;
create policy "leitura autenticada" on public.ibge_indicadores
  for select to authenticated using (true);

drop policy if exists "leitura autenticada" on public.ibge_municipios;
create policy "leitura autenticada" on public.ibge_municipios
  for select to authenticated using (true);
