-- 077: G3 — dossiê casando IBGE/TSE por código (não por nome regexp)
-- Base: fn_dossie_candidato da 073 (guarda service_role + user_has_campaign_access).
--
-- Mudanças:
-- 1) Join IBGE via municipios_correspondencia (cd_municipio_tse + sg_uf)
-- 2) Nome do município: correspondencia > tse_locais_votacao
-- 3) Lacuna RJ: < 92 municípios (não 90)
-- 4) Lacuna ibge_parcial se top30 incompleto
-- 5) v_ano_eleicao default por cargo (2022 federal / 2024 municipal)
-- 6) cobertura explícita em fontes_usadas
--
-- NÃO APLICA sozinha. Após aplicar: get_advisors + rodar G3_COBERTURA_RJ.sql.

create or replace function public.fn_dossie_candidato(p_campanha_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_campanha public.campanhas%rowtype;
  v_cd_cargo integer;
  v_ano_eleicao smallint;
  v_scores_count integer := 0;
  v_scores_uf_count integer := 0;
  v_scores_rj_count integer := 0;
  v_ibge_count integer := 0;
  v_ibge_total_top integer := 0;
  v_poi_count integer := 0;
  v_poi_municipios integer := 0;
  v_noticias_count integer := 0;
  v_social_count integer := 0;
  v_reputation_count integer := 0;
  v_mun_uf_esperado integer := 0;
  v_lacunas text[] := array[]::text[];
  v_dossie jsonb;
  v_hash text;
begin
  select *
  into v_campanha
  from public.campanhas
  where id = p_campanha_id;

  if not found then
    raise exception 'Campanha nao encontrada';
  end if;

  if coalesce(auth.jwt() ->> 'role', '') <> 'service_role'
     and not public.user_has_campaign_access(p_campanha_id) then
    raise exception 'Campanha nao encontrada ou sem acesso';
  end if;

  select d.cd_cargo
  into v_cd_cargo
  from public.dim_cargo_eleitoral d
  where lower(d.ds_cargo) = lower(v_campanha.cargo)
  limit 1;

  if v_cd_cargo is null then
    v_lacunas := array_append(v_lacunas, 'cargo_eleitoral_nao_mapeado');
  end if;

  -- Ano-base do bloco eleitoral do dossiê (alinha com M-075)
  v_ano_eleicao := case
    when v_cd_cargo in (11, 13) then 2024
    else 2022
  end;

  select count(*)
  into v_scores_count
  from public.scores_territoriais s
  where s.campanha_id = p_campanha_id;

  select count(distinct s.cd_municipio)
  into v_scores_uf_count
  from public.scores_territoriais s
  where s.campanha_id = p_campanha_id
    and s.sg_uf = v_campanha.sg_uf;

  select count(distinct s.cd_municipio)
  into v_scores_rj_count
  from public.scores_territoriais s
  where s.campanha_id = p_campanha_id
    and s.sg_uf = 'RJ';

  -- Municípios esperados na UF (via correspondência TSE↔IBGE)
  select count(*)
  into v_mun_uf_esperado
  from public.municipios_correspondencia mc
  where mc.sg_uf = v_campanha.sg_uf;

  -- IBGE no top30: join por CÓDIGO TSE→IBGE
  with municipios_prioritarios as (
    select s.cd_municipio
    from public.scores_territoriais s
    where s.campanha_id = p_campanha_id
    order by s.score_prioridade desc nulls last, s.cd_municipio
    limit 30
  )
  select
    count(*)::integer,
    count(*) filter (
      where ii.renda_media is not null
         or ii.pib_per_capita is not null
         or ii.populacao_estimada is not null
    )::integer
  into v_ibge_total_top, v_ibge_count
  from municipios_prioritarios mp
  left join public.municipios_correspondencia mc
    on mc.cd_municipio_tse = mp.cd_municipio
   and mc.sg_uf = v_campanha.sg_uf
  left join lateral (
    select ii.*
    from public.ibge_indicadores ii
    where ii.cd_municipio_ibge = mc.cd_municipio_ibge
    order by ii.ano desc
    limit 1
  ) ii on true;

  with municipios_prioritarios as (
    select s.cd_municipio
    from public.scores_territoriais s
    where s.campanha_id = p_campanha_id
    order by s.score_prioridade desc nulls last, s.cd_municipio
    limit 30
  )
  select
    count(*)::integer,
    count(distinct p.cd_municipio)::integer
  into v_poi_count, v_poi_municipios
  from public.poi_osm p
  join municipios_prioritarios mp
    on mp.cd_municipio = p.cd_municipio
  where p.sg_uf = v_campanha.sg_uf;

  select count(*)
  into v_noticias_count
  from public.noticias_monitoramento n
  where n.sg_uf in (v_campanha.sg_uf::text, 'BR');

  if to_regclass('public.social_analytics') is not null then
    execute 'select count(*) from public.social_analytics where campanha_id = $1'
    into v_social_count
    using p_campanha_id;
  end if;

  if to_regclass('public.reputation_mentions') is not null then
    execute 'select count(*) from public.reputation_mentions where campaign_id = $1'
    into v_reputation_count
    using p_campanha_id;
  end if;

  if v_scores_count = 0 then
    v_lacunas := array_append(v_lacunas, 'scores_territoriais');
  elsif v_campanha.sg_uf = 'RJ' and v_scores_rj_count < 92 then
    v_lacunas := array_append(v_lacunas, 'scores_territoriais_parcial');
  elsif v_mun_uf_esperado > 0 and v_scores_uf_count < v_mun_uf_esperado then
    v_lacunas := array_append(v_lacunas, 'scores_territoriais_parcial');
  end if;

  if v_ibge_count = 0 then
    v_lacunas := array_append(v_lacunas, 'ibge_indicadores');
  elsif v_ibge_total_top > 0 and v_ibge_count < v_ibge_total_top then
    v_lacunas := array_append(v_lacunas, 'ibge_indicadores_parcial');
  end if;

  if v_poi_count = 0 then
    v_lacunas := array_append(v_lacunas, 'poi_osm');
  end if;

  if v_noticias_count = 0 then
    v_lacunas := array_append(v_lacunas, 'noticias_monitoramento');
  end if;

  if v_social_count = 0 then
    v_lacunas := array_append(v_lacunas, 'social_analytics');
  end if;

  if v_reputation_count = 0 then
    v_lacunas := array_append(v_lacunas, 'reputation_mentions');
  end if;

  v_lacunas := array_append(v_lacunas, 'pesquisas');
  v_lacunas := array_append(v_lacunas, 'trends');
  v_lacunas := array_append(v_lacunas, 'trafego_pago');

  with municipios_prioritarios as (
    select s.cd_municipio, s.score_prioridade
    from public.scores_territoriais s
    where s.campanha_id = p_campanha_id
    union
    select ct.cd_municipio, null::numeric
    from public.campanha_territorios ct
    where ct.campanha_id = p_campanha_id
      and coalesce(ct.ativo, true) = true
  ),
  top_municipios as (
    select distinct on (mp.cd_municipio) mp.cd_municipio, mp.score_prioridade
    from municipios_prioritarios mp
    order by mp.cd_municipio, mp.score_prioridade desc nulls last
  ),
  top30 as (
    select tm.cd_municipio
    from top_municipios tm
    order by tm.score_prioridade desc nulls last, tm.cd_municipio
    limit 30
  ),
  -- Nome: correspondência TSE (canônico) > locais de votação
  nomes as (
    select
      t.cd_municipio,
      coalesce(
        max(mc.nm_municipio)::text,
        max(lv.nm_municipio)::text
      ) as nm_municipio,
      max(mc.cd_municipio_ibge) as cd_municipio_ibge
    from top30 t
    left join public.municipios_correspondencia mc
      on mc.cd_municipio_tse = t.cd_municipio
     and mc.sg_uf = v_campanha.sg_uf
    left join public.tse_locais_votacao lv
      on lv.sg_uf = v_campanha.sg_uf
     and lv.cd_municipio = t.cd_municipio
    group by t.cd_municipio
  ),
  campanha_json as (
    select jsonb_build_object(
      'id', c.id,
      'nome_candidato', c.nome_candidato,
      'cargo', c.cargo,
      'sg_uf', c.sg_uf,
      'sg_partido', c.sg_partido,
      'nr_candidato', c.nr_candidato,
      'orcamento', c.orcamento,
      'status', c.status,
      'municipio_base', c.nm_municipio,
      'links_redes', coalesce(c.links_redes, '{}'::jsonb),
      'perfil', coalesce(to_jsonb(cp) - 'id' - 'campanha_id', '{}'::jsonb)
    ) as data
    from public.campanhas c
    left join public.candidato_perfil cp
      on cp.campanha_id = c.id
    where c.id = p_campanha_id
  ),
  scores_json as (
    select coalesce(jsonb_agg(jsonb_build_object(
      'cd_municipio', ranked.cd_municipio,
      'nm_municipio', ranked.nm_municipio,
      'sg_uf', ranked.sg_uf,
      'nr_zona', ranked.nr_zona,
      'ioc', ranked.ioc,
      'iat', ranked.iat,
      'cvp', ranked.cvp,
      'risco', ranked.risco,
      'concorrencia', ranked.concorrencia,
      'score_prioridade', ranked.score_prioridade,
      'classificacao', ranked.classificacao,
      'explicacao', coalesce(ranked.explicacao, '{}'::jsonb),
      'componentes', coalesce(ranked.componentes, '{}'::jsonb),
      'modelo_versao', ranked.modelo_versao,
      'calculado_em', ranked.calculado_em
    ) order by ranked.score_prioridade desc nulls last, ranked.cd_municipio), '[]'::jsonb) as data
    from (
      select
        s.*,
        n.nm_municipio as nm_municipio
      from public.scores_territoriais s
      left join nomes n
        on n.cd_municipio = s.cd_municipio
      where s.campanha_id = p_campanha_id
      order by s.score_prioridade desc nulls last, s.cd_municipio
      limit 30
    ) ranked
  ),
  municipios_json as (
    select coalesce(jsonb_agg(jsonb_build_object(
      'cd_municipio', n.cd_municipio,
      'nm_municipio', coalesce(n.nm_municipio, im.nm_municipio),
      'cd_municipio_ibge', coalesce(n.cd_municipio_ibge, im.cd_municipio_ibge),
      'pib_per_capita', ii.pib_per_capita,
      'renda_media_irpf', ii.renda_media,
      'populacao_estimada', coalesce(ii.populacao_estimada, im.populacao),
      'densidade_demografica', ii.densidade_demografica,
      'ano_indicador', ii.ano,
      'latitude', im.latitude,
      'longitude', im.longitude,
      'join_ibge', case
        when n.cd_municipio_ibge is not null then 'municipios_correspondencia'
        when im.cd_municipio_ibge is not null then 'nome_fallback'
        else 'sem_match'
      end
    ) order by coalesce(n.nm_municipio, im.nm_municipio)), '[]'::jsonb) as data
    from nomes n
    left join public.ibge_municipios im
      on im.cd_municipio_ibge = n.cd_municipio_ibge
    left join lateral (
      select ii.*
      from public.ibge_indicadores ii
      where ii.cd_municipio_ibge = coalesce(n.cd_municipio_ibge, im.cd_municipio_ibge)
      order by ii.ano desc
      limit 1
    ) ii on true
  ),
  eleitoral_json as (
    select coalesce(jsonb_agg(jsonb_build_object(
      'cd_municipio', e.municipio_id,
      'nm_municipio', e.municipio_nome,
      'ano_eleicao', e.ano_eleicao,
      'cd_cargo', e.cd_cargo,
      'ds_cargo', e.ds_cargo,
      'eleitorado', e.eleitorado,
      'votos_validos', e.votos_validos,
      'volume_historico_bloco', e.volume_historico_bloco,
      'share_historico_bloco', e.share_historico_bloco,
      'comparecimento_historico', e.comparecimento_historico,
      'ranking_volume_historico', e.ranking_volume_historico,
      'ranking_share_historico', e.ranking_share_historico,
      'fonte', e.fonte,
      'status_dados', e.status_dados
    ) order by e.ranking_volume_historico, e.municipio_nome), '[]'::jsonb) as data
    from public.vw_diretor_territorial_eleitoral e
    join top30 t
      on t.cd_municipio = e.municipio_id
    where e.sg_uf = v_campanha.sg_uf
      and (v_cd_cargo is null or e.cd_cargo = v_cd_cargo)
      and (v_ano_eleicao is null or e.ano_eleicao = v_ano_eleicao)
  ),
  poi_json as (
    select coalesce(jsonb_agg(jsonb_build_object(
      'cd_municipio', p.cd_municipio,
      'nm_municipio', n.nm_municipio,
      'categoria', p.categoria,
      'total', p.total
    ) order by n.nm_municipio, p.categoria), '[]'::jsonb) as data
    from (
      select po.cd_municipio, po.categoria, count(*) as total
      from public.poi_osm po
      join top30 t
        on t.cd_municipio = po.cd_municipio
      where po.sg_uf = v_campanha.sg_uf
      group by po.cd_municipio, po.categoria
    ) p
    left join nomes n
      on n.cd_municipio = p.cd_municipio
  ),
  noticias_json as (
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', n.id,
      'titulo', n.titulo,
      'resumo', n.resumo,
      'resumo_ia', n.resumo_ia,
      'url', n.url,
      'fonte', n.autor,
      'sentimento', n.sentimento,
      'relevancia_score', n.relevancia_score,
      'municipios_mencionados', n.municipios_mencionados,
      'candidatos_mencionados', n.candidatos_mencionados,
      'publicado_at', n.publicado_at,
      'coletado_at', n.coletado_at
    ) order by n.publicado_at desc nulls last, n.coletado_at desc), '[]'::jsonb) as data
    from (
      select *
      from public.noticias_monitoramento
      where sg_uf in (v_campanha.sg_uf::text, 'BR')
      order by publicado_at desc nulls last, coletado_at desc
      limit 15
    ) n
  ),
  fontes_json as (
    select jsonb_build_array(
      jsonb_build_object(
        'fonte', 'campanhas',
        'linhas', 1,
        'atualizado_em', v_campanha.updated_at
      ),
      jsonb_build_object(
        'fonte', 'candidato_perfil',
        'linhas', (select count(*) from public.candidato_perfil where campanha_id = p_campanha_id),
        'atualizado_em', (select max(gerado_em) from public.candidato_perfil where campanha_id = p_campanha_id)
      ),
      jsonb_build_object(
        'fonte', 'scores_territoriais',
        'linhas', v_scores_count,
        'municipios_uf', v_scores_uf_count,
        'municipios_uf_esperados', v_mun_uf_esperado,
        'atualizado_em', (select max(calculado_em) from public.scores_territoriais where campanha_id = p_campanha_id)
      ),
      jsonb_build_object(
        'fonte', 'vw_diretor_territorial_eleitoral',
        'linhas', jsonb_array_length((select data from eleitoral_json)),
        'ano_base', v_ano_eleicao,
        'atualizado_em', (
          select max((item->>'ano_eleicao')::integer)
          from jsonb_array_elements((select data from eleitoral_json)) item
        )
      ),
      jsonb_build_object(
        'fonte', 'ibge_indicadores',
        'linhas', v_ibge_count,
        'top30_com_indicador', v_ibge_count,
        'top30_total', v_ibge_total_top,
        'join', 'municipios_correspondencia.cd_municipio_tse',
        'atualizado_em', (select max(ano) from public.ibge_indicadores)
      ),
      jsonb_build_object(
        'fonte', 'poi_osm',
        'linhas', v_poi_count,
        'municipios_com_poi', v_poi_municipios,
        'atualizado_em', (select max(coletado_em) from public.poi_osm where sg_uf = v_campanha.sg_uf)
      ),
      jsonb_build_object(
        'fonte', 'noticias_monitoramento',
        'linhas', v_noticias_count,
        'atualizado_em', (select max(coletado_at) from public.noticias_monitoramento where sg_uf in (v_campanha.sg_uf::text, 'BR'))
      )
    ) as data
  )
  select jsonb_build_object(
    'versao', 'dossie_v2_codigo',
    'gerado_em', now(),
    'campanha', campanha_json.data,
    'territorio', jsonb_build_object(
      'scores', scores_json.data,
      'municipios', municipios_json.data
    ),
    'eleitoral', jsonb_build_object(
      'ano_eleicao', v_ano_eleicao,
      'cd_cargo', v_cd_cargo,
      'municipios', eleitoral_json.data
    ),
    'poi', poi_json.data,
    'noticias', noticias_json.data,
    'cobertura', jsonb_build_object(
      'scores_municipios_uf', v_scores_uf_count,
      'municipios_uf_esperados', v_mun_uf_esperado,
      'ibge_top30', v_ibge_count,
      'poi_municipios_top30', v_poi_municipios,
      'noticias', v_noticias_count
    ),
    'lacunas', to_jsonb(v_lacunas),
    'fontes_usadas', fontes_json.data
  )
  into v_dossie
  from campanha_json, scores_json, municipios_json, eleitoral_json, poi_json, noticias_json, fontes_json;

  v_hash := encode(extensions.digest(v_dossie::text, 'sha256'::text), 'hex');

  insert into public.dossie_snapshots (campanha_id, dossie, hash)
  values (p_campanha_id, v_dossie, v_hash)
  on conflict (campanha_id, hash) do update
  set criado_em = now(),
      expires_at = now() + interval '6 hours',
      dossie = excluded.dossie;

  return v_dossie;
end;
$$;

revoke all on public.dossie_snapshots from anon, authenticated;
grant select on public.dossie_snapshots to authenticated;
grant execute on function public.fn_dossie_candidato(uuid) to authenticated, service_role;
