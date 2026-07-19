-- G3: cobertura real das fontes do dossiê — 92 municípios RJ
-- Campanha Beny: 520f0a6e-98e2-4f15-bcd2-f474736bd9eb
-- Rodar ANTES e DEPOIS da migration 077 (join por código).
-- Só SELECT. Não aplica DDL.

\set campanha_id '520f0a6e-98e2-4f15-bcd2-f474736bd9eb'

-- 1) Universo RJ
select count(*) as municipios_rj_correspondencia
from public.municipios_correspondencia
where sg_uf = 'RJ';
-- Esperado: 92

-- 2) Scores por município
select
  count(distinct s.cd_municipio) as municipios_com_score,
  count(*) as linhas_score,
  count(distinct s.cd_municipio) filter (
    where exists (
      select 1 from public.municipios_correspondencia mc
      where mc.sg_uf = 'RJ' and mc.cd_municipio_tse = s.cd_municipio
    )
  ) as scores_com_match_tse_ibge
from public.scores_territoriais s
where s.campanha_id = '520f0a6e-98e2-4f15-bcd2-f474736bd9eb'
  and s.sg_uf = 'RJ';

-- 3) Municípios RJ SEM score
select mc.cd_municipio_tse, mc.nm_municipio
from public.municipios_correspondencia mc
where mc.sg_uf = 'RJ'
  and not exists (
    select 1 from public.scores_territoriais s
    where s.campanha_id = '520f0a6e-98e2-4f15-bcd2-f474736bd9eb'
      and s.cd_municipio = mc.cd_municipio_tse
  )
order by mc.nm_municipio;

-- 4) Match IBGE por CÓDIGO vs por NOME (diagnóstico do bug)
with base as (
  select distinct s.cd_municipio
  from public.scores_territoriais s
  where s.campanha_id = '520f0a6e-98e2-4f15-bcd2-f474736bd9eb'
    and s.sg_uf = 'RJ'
),
nomes as (
  select b.cd_municipio, max(lv.nm_municipio)::text as nm
  from base b
  left join public.tse_locais_votacao lv
    on lv.sg_uf = 'RJ' and lv.cd_municipio = b.cd_municipio
  group by b.cd_municipio
)
select
  count(*) as municipios_score,
  count(*) filter (
    where exists (
      select 1 from public.municipios_correspondencia mc
      where mc.sg_uf = 'RJ' and mc.cd_municipio_tse = n.cd_municipio
    )
  ) as match_por_codigo,
  count(*) filter (
    where exists (
      select 1 from public.ibge_municipios im
      where im.sg_uf = 'RJ'
        and regexp_replace(upper(im.nm_municipio), '\s+', ' ', 'g')
          = regexp_replace(upper(n.nm), '\s+', ' ', 'g')
    )
  ) as match_por_nome,
  count(*) filter (
    where n.nm is null
  ) as sem_nome_local_votacao
from nomes n;

-- 5) IBGE indicadores presentes via código
select
  count(distinct mc.cd_municipio_tse) as mun_com_indicador
from public.municipios_correspondencia mc
join public.ibge_indicadores ii on ii.cd_municipio_ibge = mc.cd_municipio_ibge
where mc.sg_uf = 'RJ'
  and (ii.renda_media is not null or ii.pib_per_capita is not null or ii.populacao_estimada is not null);

-- 6) POI por município (TSE code)
select
  count(distinct p.cd_municipio) as municipios_com_poi,
  count(*) as pois
from public.poi_osm p
where p.sg_uf = 'RJ';

-- 7) Cruzamento score × IBGE × POI (92 linhas esperadas no ideal)
select
  mc.cd_municipio_tse,
  mc.nm_municipio,
  exists (
    select 1 from public.scores_territoriais s
    where s.campanha_id = '520f0a6e-98e2-4f15-bcd2-f474736bd9eb'
      and s.cd_municipio = mc.cd_municipio_tse
  ) as tem_score,
  exists (
    select 1 from public.ibge_indicadores ii
    where ii.cd_municipio_ibge = mc.cd_municipio_ibge
      and (ii.renda_media is not null or ii.pib_per_capita is not null or ii.populacao_estimada is not null)
  ) as tem_ibge,
  exists (
    select 1 from public.poi_osm p
    where p.sg_uf = 'RJ' and p.cd_municipio = mc.cd_municipio_tse
  ) as tem_poi
from public.municipios_correspondencia mc
where mc.sg_uf = 'RJ'
order by mc.nm_municipio;

-- 8) Resumo de cobertura
with base as (
  select
    mc.cd_municipio_tse,
    exists (
      select 1 from public.scores_territoriais s
      where s.campanha_id = '520f0a6e-98e2-4f15-bcd2-f474736bd9eb'
        and s.cd_municipio = mc.cd_municipio_tse
    ) as tem_score,
    exists (
      select 1 from public.ibge_indicadores ii
      where ii.cd_municipio_ibge = mc.cd_municipio_ibge
        and (ii.renda_media is not null or ii.pib_per_capita is not null or ii.populacao_estimada is not null)
    ) as tem_ibge,
    exists (
      select 1 from public.poi_osm p
      where p.sg_uf = 'RJ' and p.cd_municipio = mc.cd_municipio_tse
    ) as tem_poi
  from public.municipios_correspondencia mc
  where mc.sg_uf = 'RJ'
)
select
  count(*) as total_rj,
  count(*) filter (where tem_score) as com_score,
  count(*) filter (where tem_ibge) as com_ibge,
  count(*) filter (where tem_poi) as com_poi,
  count(*) filter (where tem_score and tem_ibge) as score_e_ibge,
  count(*) filter (where tem_score and tem_ibge and tem_poi) as score_ibge_poi
from base;

-- 9) Pós-077: dossiê deve reportar cobertura honesta
-- select dossie->'cobertura', dossie->'lacunas', dossie->'fontes_usadas'
-- from jsonb_each(public.fn_dossie_candidato('520f0a6e-98e2-4f15-bcd2-f474736bd9eb'::uuid));
-- (chamar via service_role / edge function; ou SQL Editor como postgres)
