-- 065: HOTFIX da M-064 — a fn_zonas_com_votacao da 064 regrediu a CTE
-- eleitores_zona pra fonte lenta (tse_perfil_eleitorado, seq scan 19,6s
-- documentado na M-061) em vez da pre-agregacao tse_eleitores_zona.
-- Resultado: statement timeout (57014) via PostgREST -> calcular-scores 422.
-- Erro de composicao do proprio agente (base errada: M-058 em vez de M-061).
-- Esta migration reaplica a fn da 064 (com filtro cd_cargo) trocando SO a
-- fonte de eleitores pra tse_eleitores_zona (M-061), que continua valida.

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
    v_cd_cargo := case upper(trim(p_cargo))
        when 'PRESIDENTE' then 1
        when 'GOVERNADOR' then 3
        when 'SENADOR' then 5
        when 'DEPUTADO FEDERAL' then 6
        when 'DEPUTADO ESTADUAL' then 7
        when 'DEPUTADO DISTRITAL' then 8
        when 'PREFEITO' then 11
        when 'VEREADOR' then 13
        else 6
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
            ez.cd_municipio,
            ez.nr_zona,
            ez.total_eleitores as total_el
        from tse_eleitores_zona ez
        where ez.sg_uf = p_sg_uf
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

-- garante stats frescas na tabela recem-reconstruida (plano do postgres)
analyze public.tse_votos_zona_candidato;
