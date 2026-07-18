-- 064: escopa a pre-agregacao e fn_zonas_com_votacao por cargo (FIX DEFINITIVO
-- do "100% bronze", autorizado pelo Theo em 18/07: "elimine todos esses bugs,
-- 100% operacional custe o que custar").
--
-- PROBLEMA: tse_votos_zona_candidato (M-058/063) agregava sem cd_cargo. Em RJ
-- isso soma Governador+Senador+DepFederal+DepEstadual (2022) + Prefeito+
-- Vereador (2024) no mesmo votos_total. O denominador de todas as taxas do
-- motor de scores ficou ~6x inflado -> taxaVotoCandidato/taxaPartido/
-- taxaEspectro achatadas -> 183 zonas do Beny 100% "bronze", score medio
-- 43,84 sem variancia (confirmado ao vivo 18/07: query em scores_territoriais).
--
-- FIX: reconstruir a pre-agregacao com cd_cargo + ano_eleicao na chave e
-- filtrar na fn pelo cargo da campanha (p_cargo ja era recebido e ignorado
-- nos votos). Aproveita e limpa os 91 scores v0_det_rj_2022 obsoletos do
-- Beny (nr_zona=55 hardcoded, modelo 13/07 substituido) que o ranking ainda
-- exibia por engano.

-- 1. Rebuild da pre-agregacao com dimensao de cargo
drop table if exists public.tse_votos_zona_candidato;
create table public.tse_votos_zona_candidato (
  sg_uf text not null,
  cd_cargo smallint not null,
  ano_eleicao smallint not null,
  cd_municipio int not null,
  nr_zona smallint not null,
  nr_candidato text not null,
  sg_partido text,
  tot_votos bigint not null,
  primary key (sg_uf, cd_cargo, ano_eleicao, cd_municipio, nr_zona, nr_candidato)
);

comment on table public.tse_votos_zona_candidato is
  'Pre-agregacao de tse_votacao_secao por cargo/ano/zona/candidato (M-064). Fonte da fn_zonas_com_votacao. Recarregar via fn_refresh_votos_zona_candidato(uf) apos importar novos dados TSE daquela UF.';

create index idx_tvzc_uf_cargo_municipio_zona
  on public.tse_votos_zona_candidato (sg_uf, cd_cargo, cd_municipio, nr_zona);

alter table public.tse_votos_zona_candidato enable row level security;
create policy "leitura autenticada" on public.tse_votos_zona_candidato
  for select to authenticated using (true);

-- 2. Refresh agora carrega cargo/ano
create or replace function public.fn_refresh_votos_zona_candidato(p_sg_uf text)
returns void language sql security definer set search_path = public as $$
  delete from public.tse_votos_zona_candidato where sg_uf = p_sg_uf;
  insert into public.tse_votos_zona_candidato
    (sg_uf, cd_cargo, ano_eleicao, cd_municipio, nr_zona, nr_candidato, sg_partido, tot_votos)
  select v.sg_uf, v.cd_cargo, v.ano_eleicao, v.cd_municipio, v.nr_zona, v.nr_candidato,
         max(v.sg_partido) as sg_partido,
         sum(v.qt_votos)::bigint
  from tse_votacao_secao v
  where v.sg_uf = p_sg_uf
    and v.cd_cargo is not null
    and v.cd_municipio is not null
    and v.nr_zona is not null and v.nr_candidato is not null
  group by 1, 2, 3, 4, 5, 6;
$$;
revoke all on function public.fn_refresh_votos_zona_candidato(text) from public;
grant execute on function public.fn_refresh_votos_zona_candidato(text) to service_role;

-- 3. fn_zonas_com_votacao passa a filtrar pelo cargo da campanha
create or replace function public.fn_zonas_com_votacao(p_sg_uf character, p_cargo character varying, p_nr_candidato character varying)
returns table (
  cd_municipio integer,
  nr_zona smallint,
  votos_candidato bigint,
  votos_total bigint,
  votos_partido bigint,
  votos_espectro bigint,
  total_eleitores bigint,
  comparecimento bigint,
  abstencao bigint,
  votos_concorrente_principal bigint
)
language plpgsql security definer set search_path to 'public' as $function$
declare
    v_partido varchar;
    v_espectro varchar;
    v_cd_cargo smallint;
begin
    -- mapeia o cargo textual da campanha pro codigo TSE
    v_cd_cargo := case upper(trim(p_cargo))
        when 'PRESIDENTE' then 1
        when 'GOVERNADOR' then 3
        when 'SENADOR' then 5
        when 'DEPUTADO FEDERAL' then 6
        when 'DEPUTADO ESTADUAL' then 7
        when 'DEPUTADO DISTRITAL' then 8
        when 'PREFEITO' then 11
        when 'VEREADOR' then 13
        else 6  -- default coerente com o default da edge function
    end;

    select sg_partido into v_partido
    from tse_candidatos
    where nr_candidato = p_nr_candidato
      and sg_uf = p_sg_uf
      and ds_cargo = p_cargo
    limit 1;

    if v_partido is null then
        select sg_partido into v_partido
        from tse_candidatos
        where nr_partido = substring(p_nr_candidato, 1, 2)::int
          and sg_uf = p_sg_uf
        limit 1;
    end if;

    if v_partido is null then
        v_partido := 'SOLIDARIEDADE';
    end if;

    v_espectro := case
        when v_partido in ('PL','PP','REPUBLICANOS','UNIÃO','NOVO','PSC','PATRIOTA','PTB','DC','PRTB','PMB') then 'DIREITA'
        when v_partido in ('PT','PSOL','PCdoB','PDT','PSB','PV','REDE','PSTU','PCB','PCO','UP') then 'ESQUERDA'
        when v_partido in ('MDB','PSDB','PSD','CIDADANIA','SOLIDARIEDADE','PODE','AVANTE','PROS') then 'CENTRO'
        else 'OUTRO'
    end;

    return query
    with votos_zona as (
        select
            z.cd_municipio,
            z.nr_zona,
            sum(z.tot_votos) filter (where z.nr_candidato = p_nr_candidato)::bigint as votos_cand,
            sum(z.tot_votos)::bigint as votos_tot,
            sum(z.tot_votos) filter (where z.sg_partido = v_partido)::bigint as votos_part,
            sum(z.tot_votos) filter (where (
                case
                    when z.sg_partido in ('PL','PP','REPUBLICANOS','UNIÃO','NOVO','PSC','PATRIOTA','PTB','DC','PRTB','PMB') then 'DIREITA'
                    when z.sg_partido in ('PT','PSOL','PCdoB','PDT','PSB','PV','REDE','PSTU','PCB','PCO','UP') then 'ESQUERDA'
                    when z.sg_partido in ('MDB','PSDB','PSD','CIDADANIA','SOLIDARIEDADE','PODE','AVANTE','PROS') then 'CENTRO'
                    else 'OUTRO'
                end) = v_espectro)::bigint as votos_esp,
            coalesce(max(z.tot_votos) filter (where z.nr_candidato <> p_nr_candidato), 0)::bigint as votos_concorrente
        from tse_votos_zona_candidato z
        where z.sg_uf = p_sg_uf
          and z.cd_cargo = v_cd_cargo
        group by z.cd_municipio, z.nr_zona
    ),
    eleitores_zona as (
        select
            pe.cd_municipio,
            pe.nr_zona,
            sum(pe.qt_eleitores)::bigint as total_el
        from tse_perfil_eleitorado pe
        where pe.sg_uf = p_sg_uf
        group by pe.cd_municipio, pe.nr_zona
    )
    select
        vz.cd_municipio,
        vz.nr_zona,
        coalesce(vz.votos_cand, 0)::bigint,
        coalesce(vz.votos_tot, 0)::bigint,
        coalesce(vz.votos_part, 0)::bigint,
        coalesce(vz.votos_esp, 0)::bigint,
        coalesce(ez.total_el, 10000::bigint) as total_eleitores,
        (coalesce(ez.total_el, 10000::bigint) * 0.80)::bigint as comparecimento,
        (coalesce(ez.total_el, 10000::bigint) * 0.20)::bigint as abstencao,
        vz.votos_concorrente
    from votos_zona vz
    left join eleitores_zona ez on ez.cd_municipio = vz.cd_municipio and ez.nr_zona = vz.nr_zona;
end;
$function$;

revoke all on function public.fn_zonas_com_votacao(character, character varying, character varying) from public;
grant execute on function public.fn_zonas_com_votacao(character, character varying, character varying) to authenticated, service_role;

-- 4. Recarrega as UFs em producao (regra 1: so RJ e PR)
select public.fn_refresh_votos_zona_candidato('RJ');
select public.fn_refresh_votos_zona_candidato('PR');

-- 5. Remove scores obsoletos do modelo antigo do Beny (nr_zona=55 hardcoded,
-- exibidos por engano no ranking; autorizado pelo Theo "apague todos os dados
-- errados" + "custe o que custar")
delete from public.scores_territoriais
where campanha_id = '520f0a6e-98e2-4f15-bcd2-f474736bd9eb'
  and modelo_versao = 'v0_det_rj_2022';
