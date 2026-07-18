-- 061: pre-agrega eleitores por zona pra fn_zonas_com_votacao
-- Motivo: apos M-058 (pre-agregacao de votos), fn_zonas_com_votacao AINDA
-- estourava tempo -- a segunda CTE (eleitores_zona) faz SELECT direto em
-- tse_perfil_eleitorado (5,2M linhas, nao particionada). Testado com EXPLAIN
-- ANALYZE: o planner ignora o indice idx_perfil_zona (sg_uf, nr_zona,
-- ano_eleicao) que existe e faz Seq Scan completo (327.707 buffers lidos
-- do disco) mesmo filtrando sg_uf='RJ' -- 19,6s so nessa CTE, pra um
-- resultado final de 183 linhas. Mesma solucao das migrations 053/054/058:
-- pre-agregar por UF numa tabela pequena, reprocessar so apos nova carga TSE.
-- Preserva EXATAMENTE a semantica original (soma qt_eleitores sem filtrar
-- ano_eleicao -- ja era assim antes, nao mudei o calculo, so a fonte).

create table if not exists public.tse_eleitores_zona (
  sg_uf text not null,
  cd_municipio int not null,
  nr_zona smallint not null,
  total_eleitores bigint not null,
  primary key (sg_uf, cd_municipio, nr_zona)
);

comment on table public.tse_eleitores_zona is
  'Pre-agregacao de tse_perfil_eleitorado (soma qt_eleitores por zona, todos os anos presentes -- mesma semantica da fn_zonas_com_votacao original). Carregada UF por UF via fn_refresh_eleitores_zona(uf). Recarregar apos importar novo perfil de eleitorado.';

create or replace function public.fn_refresh_eleitores_zona(p_sg_uf text)
returns void language sql security definer set search_path = public as $$
  delete from public.tse_eleitores_zona where sg_uf = p_sg_uf;
  insert into public.tse_eleitores_zona (sg_uf, cd_municipio, nr_zona, total_eleitores)
  select pe.sg_uf, pe.cd_municipio, pe.nr_zona, sum(pe.qt_eleitores)::bigint
  from tse_perfil_eleitorado pe
  where pe.sg_uf = p_sg_uf
  group by 1, 2, 3;
$$;
revoke all on function public.fn_refresh_eleitores_zona(text) from public;
grant execute on function public.fn_refresh_eleitores_zona(text) to service_role;

-- carga inicial: mesmas UFs em producao (RJ, PR -- SP em pausa, regra 1 CLAUDE.md)
select public.fn_refresh_eleitores_zona('RJ');
select public.fn_refresh_eleitores_zona('PR');

alter table public.tse_eleitores_zona enable row level security;
drop policy if exists "leitura autenticada" on public.tse_eleitores_zona;
create policy "leitura autenticada" on public.tse_eleitores_zona
  for select to authenticated using (true);

-- reescreve fn_zonas_com_votacao: so troca a fonte da CTE eleitores_zona
-- (tse_perfil_eleitorado -> tse_eleitores_zona), resto identico ao M-058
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
begin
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
