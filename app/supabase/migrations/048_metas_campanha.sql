-- 048 — Planejador de Meta (Central de Comando, S1)
-- Numeros SEMPRE por SQL. IA nunca grava aqui.

create table if not exists public.metas_campanha (
  id uuid primary key default gen_random_uuid(),
  campanha_id uuid not null references public.campanhas(id) on delete cascade,
  cenario text not null check (cenario in ('conservador','provavel','otimista')),
  votos_meta integer not null check (votos_meta > 0),
  viabilidade text check (viabilidade in ('viavel','apertada','irreal')),
  teto_historico integer,
  piso_historico integer,
  criado_por uuid default auth.uid(),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (campanha_id, cenario)
);

create table if not exists public.metas_territorio (
  id uuid primary key default gen_random_uuid(),
  campanha_id uuid not null references public.campanhas(id) on delete cascade,
  cd_municipio text not null,
  nr_zona integer,
  votos_meta integer not null default 0,
  origem text not null default 'automatica' check (origem in ('automatica','manual')),
  votos_proxy_atual integer,
  criado_por uuid default auth.uid(),
  atualizado_em timestamptz not null default now()
);
create unique index if not exists ux_metas_territorio
  on public.metas_territorio (campanha_id, cd_municipio, coalesce(nr_zona, -1));

do $$ declare t text; begin
  foreach t in array array['metas_campanha','metas_territorio'] loop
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

-- Vagas por cargo/UF (para teto/piso = corte no Nº de eleitos, nao mais fixo em 46).
-- SOMENTE cd_cargo 6 (Deputado Federal) e 7 (Deputado Estadual): sao os 2 cargos hoje
-- em producao (Beny=RJ federal, Natthalia=SP federal) e tem contagem de vagas estavel,
-- publica e por UF inteira (nao depende de municipio). Vereador/Prefeito ficam de fora
-- de proposito (ver comentario da funcao abaixo) — nao inventar numero sem fonte.
create table if not exists public.dim_vagas_eletivas (
  cd_cargo int not null references public.dim_cargo_eleitoral(cd_cargo),
  sg_uf char(2) not null,
  vagas int not null check (vagas > 0),
  fonte text not null default 'TSE Res. 23.670/2021 (apuracao 2022, valida p/ 2024/2026)',
  atualizado_em timestamptz not null default now(),
  primary key (cd_cargo, sg_uf)
);
grant select on public.dim_vagas_eletivas to authenticated, service_role;

-- Seed: apenas as 4 UF em producao/dado carregado (RJ, SP, MG, PR). Deputado Estadual
-- calculado pela formula constitucional (Art. 27 CF: 3x federal ate 12 vagas; acima
-- disso, 36 + (federal-12)) a partir do Nº de federais — nao e um segundo numero
-- inventado, e derivado do mesmo dado. Confirmar contra fonte oficial antes de contar
-- como definitivo; TODO: completar as 23 UF restantes quando houver campanha nelas.
insert into public.dim_vagas_eletivas (cd_cargo, sg_uf, vagas) values
  (6, 'RJ', 46), (7, 'RJ', 70),
  (6, 'SP', 70), (7, 'SP', 94),
  (6, 'MG', 53), (7, 'MG', 77),
  (6, 'PR', 30), (7, 'PR', 54)
on conflict (cd_cargo, sg_uf) do nothing;

-- Viabilidade: teto/piso reais dos ELEITOS do mesmo cargo/UF (2 ultimas eleicoes com dado).
-- Generalizado por cargo via dim_vagas_eletivas (corrige bug: rn<=46 estava hardcoded p/
-- bancada federal do RJ e retornava numero errado p/ qualquer outra UF/cargo).
-- Vereador e Prefeito NAO SAO SUPORTADOS aqui: vereador precisa de vagas por MUNICIPIO
-- (campanhas nao tem coluna cd_municipio hoje — e um cargo municipal, mas a tabela
-- campanhas so guarda sg_uf) e prefeito e cargo majoritario (1 vaga, decidido por
-- maioria/2o turno, a logica de "corte no Nº de eleitos" nao se aplica). Retornar erro
-- explicito em vez de inventar um numero — mesma politica de honestidade das GQ.
create or replace function public.fn_viabilidade_meta(p_campanha_id uuid, p_votos integer)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_uf text; v_cargo text; v_cd_cargo int; v_vagas int;
  v_teto int; v_piso int; v_mediana int; v_class text;
begin
  select sg_uf, cargo into v_uf, v_cargo from campanhas where id = p_campanha_id;
  if v_uf is null then return jsonb_build_object('erro', 'campanha nao encontrada'); end if;
  select cd_cargo into v_cd_cargo from dim_cargo_eleitoral where lower(ds_cargo) = lower(v_cargo) limit 1;

  if v_cd_cargo not in (6, 7) then
    return jsonb_build_object(
      'erro', 'metodologia de viabilidade ainda nao suportada para este cargo',
      'cargo', v_cargo, 'uf', v_uf,
      'motivo', case when v_cd_cargo = 13
          then 'vereador precisa de vagas por municipio; campanhas nao tem cd_municipio cadastrado hoje (backlog)'
        when v_cd_cargo = 11
          then 'prefeito e cargo majoritario (1 vaga, maioria/2o turno) — corte por Nº de eleitos nao se aplica'
        else 'sem parametro de vagas cadastrado para este cargo' end,
      'cargos_suportados', jsonb_build_array('Deputado Federal', 'Deputado Estadual'));
  end if;

  select vagas into v_vagas from dim_vagas_eletivas where cd_cargo = v_cd_cargo and sg_uf = v_uf;
  if v_vagas is null then
    return jsonb_build_object('erro', 'sem parametro de vagas cadastrado para esta UF/cargo',
      'uf', v_uf, 'cargo', v_cargo, 'acao', 'cadastrar em dim_vagas_eletivas antes de usar');
  end if;

  -- votos por candidato eleito nao disponiveis diretamente: usar total por candidato (sq) do cargo/UF
  with votos_cand as (
    select sq_candidato, sum(qt_votos) tot
    from tse_votacao_secao
    where sg_uf = v_uf and cd_cargo = v_cd_cargo and ano_eleicao in (2022, 2024)
      and sq_candidato is not null
    group by sq_candidato
  ), ranked as (
    select tot, row_number() over (order by tot desc) rn, count(*) over () n from votos_cand
  )
  select max(tot) filter (where rn <= v_vagas),      -- teto: melhor votacao entre os eleitos
         min(tot) filter (where rn <= v_vagas),      -- piso aproximado: ultimo eleito (corte real de vagas)
         percentile_cont(0.5) within group (order by tot)::int
    into v_teto, v_piso, v_mediana
  from ranked;

  if v_teto is null then
    return jsonb_build_object('erro', 'sem dados historicos para o cargo/UF', 'uf', v_uf, 'cargo', v_cargo);
  end if;

  v_class := case
    when p_votos <= coalesce(v_piso, v_teto) * 1.1 then 'viavel'
    when p_votos <= v_teto then 'apertada'
    when p_votos > v_teto * 1.3 then 'irreal'
    else 'apertada' end;

  return jsonb_build_object(
    'uf', v_uf, 'cargo', v_cargo, 'vagas', v_vagas, 'votos_solicitados', p_votos,
    'teto_historico', v_teto, 'piso_estimado', v_piso, 'mediana_candidatos', v_mediana,
    'viabilidade', v_class,
    'metodologia', 'Teto/piso por soma de votos por candidato (tse_votacao_secao 2022-2024, mesmo cargo/UF), corte no Nº real de vagas (dim_vagas_eletivas). Estimativa por proxy historico, nao previsao.');
end $$;
revoke all on function public.fn_viabilidade_meta(uuid, integer) from public;
grant execute on function public.fn_viabilidade_meta(uuid, integer) to authenticated, service_role;

-- Decomposicao: proporcional a (score IOC x eleitorado do municipio)
create or replace function public.fn_decompor_meta(p_campanha_id uuid, p_votos_total integer)
returns table (cd_municipio text, nome_municipio text, peso numeric, votos_meta integer)
language sql security definer set search_path = public as $$
  with base as (
    select s.cd_municipio,
           coalesce(mc.nm_municipio, s.cd_municipio) nome,
           greatest(coalesce(s.ioc, 0), 1) * greatest(coalesce(s.total_eleitores, e.eleitores, 1), 1) peso_bruto
    from scores_territoriais s
    left join municipios_correspondencia mc on mc.cd_municipio_tse::text = s.cd_municipio::text
    left join lateral (
      select sum(qt_eleitores)::int eleitores from tse_perfil_eleitorado p
      where p.cd_municipio::text = s.cd_municipio::text
    ) e on true
    where s.campanha_id = p_campanha_id
  ), norm as (
    select *, peso_bruto / nullif(sum(peso_bruto) over (), 0) peso from base
  )
  select cd_municipio, nome, round(peso, 4),
         round(p_votos_total * peso)::integer
  from norm order by peso desc;
$$;
revoke all on function public.fn_decompor_meta(uuid, integer) from public;
grant execute on function public.fn_decompor_meta(uuid, integer) to authenticated, service_role;
