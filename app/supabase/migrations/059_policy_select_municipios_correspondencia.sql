-- 059: abre leitura autenticada em municipios_correspondencia
-- Motivo: tabela tem RLS ativo (relrowsecurity=true) com ZERO policies desde
-- sempre -- bloqueava QUALQUER select via client autenticado (userClient),
-- pra qualquer usuario, nao so admin. Efeito pratico: varrer-noticias nunca
-- conseguia resolver nm_municipio a partir de cd_municipio_tse e caia sempre
-- no fallback hardcoded "Marica", pra qualquer campanha/territorio cadastrado.
-- Tabela e so correspondencia de codigo IBGE/TSE -> nome de municipio, sem
-- dado sensivel nenhum -- segura de abrir pra authenticated (mesmo padrao
-- ja usado em tse_votos_candidato_uf_cargo e tse_eleitores_municipio).

drop policy if exists "leitura autenticada" on public.municipios_correspondencia;
create policy "leitura autenticada" on public.municipios_correspondencia
  for select to authenticated using (true);
