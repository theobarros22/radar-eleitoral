-- 080: G1b — scores com comparecimento/abstenção OFICIAL do TSE
-- (substitui a lógica de presença da 075, que fica em QUARENTENA)
--
-- PRÉ-REQUISITO (Theo, fora desta migration):
--   1) Aplicar 079 (cria tse_comparecimento_zona)
--   2) Rodar importador C2 com --commit (183 zonas RJ 2022)
--   3) get_advisors após 079 e após 080
--
-- FONTE DE PRESENÇA (proibido inventar / subtrair perfil-votos / 80/20):
--   tse_comparecimento_zona
--   filtros oficiais C2 (Beny / federal 2022):
--     ano_eleicao = 2022
--     cd_eleicao  = 546   (eleição ordinária federal/estadual 2022)
--     nr_turno    = 1
--     st_voto_em_transito = false
--
-- Zona SEM linha em tse_comparecimento_zona:
--   comparecimento/abstenção NULL, total_eleitores=0, flag false
--   → edge calcular-scores RENORMALIZA pesos (nunca inventa taxa).
--
-- total_eleitores factual do evento = qt_aptos (NÃO tse_eleitores_zona/perfil).
-- Votos continuam em tse_votos_zona_candidato filtrados por cargo+ano.
--
-- NÃO APLICA sozinha. Codex-Analista aprova comparativo ANTES do apply.

-- ------------------------------------------------------------
-- 0. RLS/grants da tabela 079 (gate aberto na 079 — fecha aqui)
-- ------------------------------------------------------------
alter table if exists public.tse_comparecimento_zona enable row level security;

drop policy if exists "tse_comparecimento_zona_select_authenticated"
  on public.tse_comparecimento_zona;
create policy "tse_comparecimento_zona_select_authenticated"
  on public.tse_comparecimento_zona
  for select
  to authenticated
  using (true);

-- Dado TSE público agregado: leitura autenticada; escrita só service_role (sem policy de write)
revoke all on table public.tse_comparecimento_zona from anon, public;
grant select on table public.tse_comparecimento_zona to authenticated;
grant all on table public.tse_comparecimento_zona to service_role;

comment on table public.tse_comparecimento_zona is
  'Comparecimento/abstenções/aptos oficiais TSE (detalhe_votacao_munzona). RLS: SELECT authenticated; write service_role. M-079+080.';

-- ------------------------------------------------------------
-- 1. fn_zonas_com_votacao v2 — presença oficial, nunca derivada
-- ------------------------------------------------------------
drop function if exists public.fn_zonas_com_votacao(character, character varying, character varying);
drop function if exists public.fn_zonas_com_votacao(character, character varying, character varying, smallint);
drop function if exists public.fn_zonas_com_votacao(text, character varying, character varying, smallint);

create or replace function public.fn_zonas_com_votacao(
  p_sg_uf text,
  p_cargo character varying,
  p_nr_candidato character varying,
  p_ano_eleicao smallint default null
)
returns table (
  cd_municipio integer,
  nr_zona smallint,
  votos_candidato bigint,
  votos_total bigint,
  votos_partido bigint,
  votos_espectro bigint,
  total_eleitores bigint,           -- qt_aptos oficial quando há linha; 0 se ausente
  comparecimento bigint,            -- qt_comparecimento oficial; NULL se ausente
  abstencao bigint,                 -- qt_abstencoes oficial; NULL se ausente
  votos_concorrente_principal bigint,
  ano_eleicao smallint,
  eleitorado_presente boolean,      -- true = linha em tse_comparecimento_zona (presença oficial)
  cd_eleicao integer,               -- eleição usada no join de presença (null se n/a)
  comparecimento_fonte text         -- 'tse_comparecimento_zona' | 'ausente'
)
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_partido varchar;
  v_espectro varchar;
  v_cd_cargo smallint;
  v_ano smallint;
  v_cd_eleicao integer;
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

  -- Ano-base: override > municipal 2024 > federal/estadual 2022
  v_ano := coalesce(
    p_ano_eleicao,
    case when v_cd_cargo in (11, 13) then 2024 else 2022 end
  );

  -- Código de eleição oficial (C2): federal/estadual 2022 = 546.
  -- Outros anos: NULL → join por ano/turno/trânsito só (se houver carga futura).
  v_cd_eleicao := case
    when v_ano = 2022 and v_cd_cargo not in (11, 13) then 546
    else null
  end;

  select c.sg_partido into v_partido
  from public.tse_candidatos c
  where c.nr_candidato = p_nr_candidato
    and c.sg_uf = p_sg_uf
    and c.ds_cargo = p_cargo
    and c.ano_eleicao = v_ano
  limit 1;

  if v_partido is null then
    select c.sg_partido into v_partido
    from public.tse_candidatos c
    where c.nr_candidato = p_nr_candidato
      and c.sg_uf = p_sg_uf
      and c.ds_cargo = p_cargo
    limit 1;
  end if;

  if v_partido is null then
    select c.sg_partido into v_partido
    from public.tse_candidatos c
    where c.nr_partido = substring(p_nr_candidato, 1, 2)::int
      and c.sg_uf = p_sg_uf
      and c.ano_eleicao = v_ano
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
        end
      ) = v_espectro)::bigint as votos_esp,
      coalesce(max(z.tot_votos) filter (where z.nr_candidato <> p_nr_candidato), 0)::bigint as votos_concorrente
    from public.tse_votos_zona_candidato z
    where z.sg_uf = p_sg_uf
      and z.cd_cargo = v_cd_cargo
      and z.ano_eleicao = v_ano
    group by z.cd_municipio, z.nr_zona
  ),
  -- Presença oficial: 1 linha/zona, NÃO por cargo (evita 4×). Filtros C2.
  comparecimento_zona as (
    select
      ca.cd_municipio,
      ca.nr_zona,
      ca.qt_aptos,
      ca.qt_comparecimento,
      ca.qt_abstencoes,
      ca.cd_eleicao as ca_cd_eleicao
    from public.tse_comparecimento_zona ca
    where ca.sg_uf = p_sg_uf
      and ca.ano_eleicao = v_ano
      and ca.nr_turno = 1
      and ca.st_voto_em_transito = false
      and (v_cd_eleicao is null or ca.cd_eleicao = v_cd_eleicao)
  )
  select
    vz.cd_municipio,
    vz.nr_zona,
    coalesce(vz.votos_cand, 0)::bigint,
    coalesce(vz.votos_tot, 0)::bigint,
    coalesce(vz.votos_part, 0)::bigint,
    coalesce(vz.votos_esp, 0)::bigint,
    -- Aptos oficiais; 0 se zona sem presença (flag false → renormaliza)
    coalesce(cz.qt_aptos, 0)::bigint as total_eleitores,
    -- NULL explícito se ausente (NÃO 0 sintético, NÃO votos_total)
    cz.qt_comparecimento::bigint as comparecimento,
    cz.qt_abstencoes::bigint as abstencao,
    vz.votos_concorrente,
    v_ano as ano_eleicao,
    (cz.qt_aptos is not null) as eleitorado_presente,
    cz.ca_cd_eleicao as cd_eleicao,
    case
      when cz.qt_aptos is not null then 'tse_comparecimento_zona'::text
      else 'ausente'::text
    end as comparecimento_fonte
  from votos_zona vz
  left join comparecimento_zona cz
    on cz.cd_municipio = vz.cd_municipio
   and cz.nr_zona = vz.nr_zona;
end;
$function$;

revoke all on function public.fn_zonas_com_votacao(text, character varying, character varying, smallint)
  from anon, public;
grant execute on function public.fn_zonas_com_votacao(text, character varying, character varying, smallint)
  to authenticated, service_role;

comment on function public.fn_zonas_com_votacao(text, character varying, character varying, smallint) is
  'G1b/M-080: votos por cargo+ano; presença de tse_comparecimento_zona (2022/cd_eleicao=546/turno1/sem trânsito). Sem 80/20. Sem derivar abstenção. Ausência = NULL + flag.';
