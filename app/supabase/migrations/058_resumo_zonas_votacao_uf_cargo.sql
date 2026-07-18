-- 058: pre-agrega votos por zona/candidato para fn_zonas_com_votacao
-- Motivo: fn_zonas_com_votacao escaneava tse_votacao_secao inteiro (WHERE sg_uf=$1,
-- ~10,2M linhas pra RJ pos-reimport) + rodava uma subquery correlacionada por
-- grupo (MAX de SUM por candidato, por zona) pra achar o concorrente principal.
-- Nunca terminava (timeout >25s testado via psql direto em 17/07). calcular-scores
-- silenciosamente "tinha sucesso" com zonas_calculadas:0 porque a edge function
-- nao checava o error da RPC. Mesmo padrao de fix das migrations 053/054:
-- pre-agregar uma vez (dado TSE e estatico), reprocessar so apos nova carga.
--
-- CORRECAO 17/07 (2a tentativa): a 1a versao desta migration fazia a carga
-- inicial SEM filtro de UF (truncate + insert com GROUP BY em tse_votacao_secao
-- inteiro, todas as UFs, ~7,8GB entre as particoes 2022+2024). work_mem do
-- servidor e so 3500kB -- o hash aggregate sem filtro estourou o disco de temp
-- files ("no space left on device", pid 727787, rollback automatico, nada
-- persistiu). Existe indice (sg_uf, nr_zona, ano_eleicao) que permite filtrar
-- por UF de forma barata -- reescrito pra carregar por UF, uma de cada vez,
-- comecando so pelas UFs em producao (RJ, PR -- SP em pausa, regra 1 do
-- CLAUDE.md). Novas UFs entram rodando fn_refresh_votos_zona_candidato('XX')
-- depois de importar o dado, nao precisa recarregar tudo.

create table if not exists public.tse_votos_zona_candidato (
  sg_uf text not null,
  cd_municipio int not null,
  nr_zona smallint not null,
  nr_candidato text not null,
  sg_partido text,
  tot_votos bigint not null,
  primary key (sg_uf, cd_municipio, nr_zona, nr_candidato)
);

comment on table public.tse_votos_zona_candidato is
  'Pre-agregacao de tse_votacao_secao por zona/candidato, carregada UF por UF via fn_refresh_votos_zona_candidato(uf). Fonte da fn_zonas_com_votacao. Recarregar apos importar novos dados TSE daquela UF.';

create index if not exists idx_tvzc_uf_municipio_zona
  on public.tse_votos_zona_candidato (sg_uf, cd_municipio, nr_zona);

create or replace function public.fn_refresh_votos_zona_candidato(p_sg_uf text)
returns void language sql security definer set search_path = public as $$
  delete from public.tse_votos_zona_candidato where sg_uf = p_sg_uf;
  insert into public.tse_votos_zona_candidato (sg_uf, cd_municipio, nr_zona, nr_candidato, sg_partido, tot_votos)
  select v.sg_uf, v.cd_municipio, v.nr_zona, v.nr_candidato,
         max(c.sg_partido) as sg_partido,
         sum(v.qt_votos)::bigint
  from tse_votacao_secao v
  left join tse_candidatos c
    on c.nr_candidato = v.nr_candidato
   and c.sg_uf = v.sg_uf
   and c.ano_eleicao = v.ano_eleicao
  where v.sg_uf = p_sg_uf
    and v.cd_municipio is not null
    and v.nr_zona is not null and v.nr_candidato is not null
  group by 1, 2, 3, 4;
$$;
revoke all on function public.fn_refresh_votos_zona_candidato(text) from public;
grant execute on function public.fn_refresh_votos_zona_candidato(text) to service_role;

-- carga inicial: so as UFs em producao hoje (regra 1 CLAUDE.md — SP em pausa)
select public.fn_refresh_votos_zona_candidato('RJ');
select public.fn_refresh_votos_zona_candidato('PR');

-- rls: leitura para autenticados (dado publico do TSE, mesmo padrao 053/054)
alter table public.tse_votos_zona_candidato enable row level security;
drop policy if exists "leitura autenticada" on public.tse_votos_zona_candidato;
create policy "leitura autenticada" on public.tse_votos_zona_candidato
  for select to authenticated using (true);

-- reescreve fn_zonas_com_votacao sobre a pre-agregacao (MESMA logica/fallback
-- de resolucao de partido do candidato, so troca a fonte lenta pela rapida;
-- inclui o fallback por prefixo nr_partido e default SOLIDARIEDADE ja existentes)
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
