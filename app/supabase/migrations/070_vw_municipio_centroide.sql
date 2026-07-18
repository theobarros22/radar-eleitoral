-- 070: view de centroides municipais pro mapa ideológico (Espectro).
-- Problema: /espectro plotava círculos só com dicionário hardcoded de ~30
-- municípios do PR — pra RJ (campanha Beny) nunca aparecia cor nenhuma.
-- ibge_municipios.latitude/longitude estão NULL; a fonte geocodada real é
-- tse_locais_votacao (39.832/39.832 locais RJ com lat/lon, 92/92 municípios).
-- View com security_invoker: RLS da tabela base (policy authenticated) vale.

create or replace view public.vw_municipio_centroide
with (security_invoker = true) as
select
  lv.sg_uf,
  lv.cd_municipio,
  max(lv.nm_municipio) as nm_municipio,
  avg(lv.latitude)::double precision as latitude,
  avg(lv.longitude)::double precision as longitude,
  count(*) as locais
from public.tse_locais_votacao lv
where lv.latitude is not null and lv.longitude is not null
group by lv.sg_uf, lv.cd_municipio;

comment on view public.vw_municipio_centroide is
  'Centroide (média lat/lon dos locais de votação geocodados) por município. Fonte: tse_locais_votacao. Usada pelo mapa do Espectro Ideológico.';

revoke all on public.vw_municipio_centroide from anon, public;
grant select on public.vw_municipio_centroide to authenticated, service_role;
