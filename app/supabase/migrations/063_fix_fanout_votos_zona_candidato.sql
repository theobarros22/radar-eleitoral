-- 063: corrige fan-out grave na M-058 que infla votos_total em ordens de
-- grandeza (BUG CRITICO, achado 17/07 noite ao validar calcular-scores).
--
-- fn_refresh_votos_zona_candidato (M-058) fazia LEFT JOIN com tse_candidatos
-- so pra pegar sg_partido, usando (nr_candidato, sg_uf, ano_eleicao) como
-- chave de match. Nao e chave unica: nr_candidato='22' em RJ/2024 bate em
-- 97 linhas DIFERENTES de tse_candidatos (numeros curtos de urna colidem
-- entre cargos/candidaturas distintas). Isso multiplicou cada linha de voto
-- por ate 97x ANTES do sum(qt_votos) -- confirmado ao vivo: zona 72,
-- candidato '22', Niteroi, somou 6.878.608 "votos" (fisicamente impossivel
-- pra uma unica zona eleitoral). Resultado direto: scores territoriais do
-- Beny recem-calculados com essa base estao TODOS incorretos (todas as taxas
-- sao voto/votos_total, e votos_total ficou inflado). NAO confiar nos scores
-- calculados antes desta migration.
--
-- Fix: tse_votacao_secao JA TEM sg_partido, cd_cargo e ds_cargo na propria
-- linha -- nunca precisou do join. Remove o join, agrupa direto na fonte
-- (sem alterar semantica original: sg_partido continua sendo "o partido
-- associado a esse nr_candidato" -- so agora sem multiplicar linhas).

create or replace function public.fn_refresh_votos_zona_candidato(p_sg_uf text)
returns void language sql security definer set search_path = public as $$
  delete from public.tse_votos_zona_candidato where sg_uf = p_sg_uf;
  insert into public.tse_votos_zona_candidato (sg_uf, cd_municipio, nr_zona, nr_candidato, sg_partido, tot_votos)
  select v.sg_uf, v.cd_municipio, v.nr_zona, v.nr_candidato,
         max(v.sg_partido) as sg_partido,
         sum(v.qt_votos)::bigint
  from tse_votacao_secao v
  where v.sg_uf = p_sg_uf
    and v.cd_municipio is not null
    and v.nr_zona is not null and v.nr_candidato is not null
  group by 1, 2, 3, 4;
$$;

-- reprocessa as UFs ja carregadas com o join quebrado
select public.fn_refresh_votos_zona_candidato('RJ');
select public.fn_refresh_votos_zona_candidato('PR');
