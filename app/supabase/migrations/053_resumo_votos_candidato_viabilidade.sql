-- 053: pre-agrega votos por candidato/UF/cargo para fn_viabilidade_meta
-- Motivo: fn_viabilidade_meta escaneava tse_votacao_secao (18s) e estourava o
-- statement_timeout de 8s do role authenticated. Dado historico e estatico:
-- agregar uma vez, ler em ms. Reprocessar apos nova carga TSE (fn_refresh abaixo).

create table if not exists public.tse_votos_candidato_uf_cargo (
  sg_uf text not null,
  cd_cargo int not null,
  sq_candidato bigint not null,
  tot_votos bigint not null,
  primary key (sg_uf, cd_cargo, sq_candidato)
);

comment on table public.tse_votos_candidato_uf_cargo is
  'Pre-agregacao de tse_votacao_secao (anos 2022/2024) por candidato/UF/cargo. Fonte da fn_viabilidade_meta. Recarregar via fn_refresh_votos_candidato apos importar novos dados TSE.';

create or replace function public.fn_refresh_votos_candidato()
returns void language sql security definer set search_path = public as $$
  truncate public.tse_votos_candidato_uf_cargo;
  insert into public.tse_votos_candidato_uf_cargo (sg_uf, cd_cargo, sq_candidato, tot_votos)
  select sg_uf, cd_cargo, sq_candidato, sum(qt_votos)
  from tse_votacao_secao
  where ano_eleicao in (2022, 2024) and sq_candidato is not null
    and sg_uf is not null and cd_cargo is not null
  group by 1, 2, 3;
$$;
revoke all on function public.fn_refresh_votos_candidato() from public;
grant execute on function public.fn_refresh_votos_candidato() to service_role;

-- carga inicial
select public.fn_refresh_votos_candidato();

-- rls: leitura para autenticados (dado publico do TSE)
alter table public.tse_votos_candidato_uf_cargo enable row level security;
drop policy if exists "leitura autenticada" on public.tse_votos_candidato_uf_cargo;
create policy "leitura autenticada" on public.tse_votos_candidato_uf_cargo
  for select to authenticated using (true);

-- reescreve fn_viabilidade_meta sobre a pre-agregacao (mesma logica, fonte rapida)
create or replace function public.fn_viabilidade_meta(p_campanha_id uuid, p_votos integer)
returns jsonb language plpgsql security definer set search_path to 'public' as $function$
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
          then 'prefeito e cargo majoritario (1 vaga, maioria/2o turno) - corte por No de eleitos nao se aplica'
        else 'sem parametro de vagas cadastrado para este cargo' end,
      'cargos_suportados', jsonb_build_array('Deputado Federal', 'Deputado Estadual'));
  end if;

  select vagas into v_vagas from dim_vagas_eletivas where cd_cargo = v_cd_cargo and sg_uf = v_uf;
  if v_vagas is null then
    return jsonb_build_object('erro', 'sem parametro de vagas cadastrado para esta UF/cargo',
      'uf', v_uf, 'cargo', v_cargo, 'acao', 'cadastrar em dim_vagas_eletivas antes de usar');
  end if;

  with ranked as (
    select tot_votos tot, row_number() over (order by tot_votos desc) rn
    from tse_votos_candidato_uf_cargo
    where sg_uf = v_uf and cd_cargo = v_cd_cargo
  )
  select max(tot) filter (where rn <= v_vagas),
         min(tot) filter (where rn <= v_vagas),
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
    'metodologia', 'Teto/piso por soma de votos por candidato (pre-agregacao tse_votos_candidato_uf_cargo, base tse_votacao_secao 2022-2024), corte no No real de vagas (dim_vagas_eletivas). Estimativa por proxy historico, nao previsao.');
end $function$;
