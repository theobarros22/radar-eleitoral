-- 072: reescreve partidos_espectro com classificacao completa e corrige bug
-- CRITICO de join: sg_partido tinha grafia divergente da fonte real
-- (tse_votos_zona_candidato), excluindo silenciosamente partidos inteiros
-- do indice ideologico. Achado ao investigar reclamacao do Theo: Marica
-- (onde ele mora, prefeitura+camara dominadas pelo PT) aparecia como
-- "centro" (indice -0.24) quando deveria ser fortemente esquerda.
--
-- BUGS CONFIRMADOS (query ao vivo em tse_votos_zona_candidato RJ+PR):
--   'UNIAO' (tabela) vs 'UNIÃO' (fonte, com acento) -- nunca casava.
--     4.337.857 votos de UNIAO excluidos so no cargo 6/RJ.
--   'Republicanos'/'Solidariedade' (mixed case) vs 'REPUBLICANOS'/
--     'SOLIDARIEDADE' (fonte, maiusculas) -- nunca casavam.
--     1.869.755 + 1.279.809 votos excluidos (SOLIDARIEDADE e o proprio
--     partido do Beny -- o candidato ficava fora do proprio indice).
--   'PCdoB' (tabela, sem espacos) vs 'PC do B' (fonte, com espacos) --
--     nunca casava.
--   Nunca cadastrados: DC, MOBILIZA, PMN, PMB, PRTB, PSC, PSTU, PCB, PCO
--     (parties reais com votos em RJ/PR, confirmado por SELECT DISTINCT).
--   sg_partido NAO tinha UNIQUE constraint -- registros duplicados pro
--     mesmo partido (ex.: 'PODE' aparecia 2x com nr_partido diferente)
--     multiplicavam o JOIN e inflavam a soma (mesma classe de bug da M-063).
--
-- CLASSIFICACAO: fonte primaria fornecida pelo Theo (18/07), com PT e PSOL
-- reclassificados para extrema-esquerda por instrucao explicita dele
-- ("nova classificacao"). DC e PODE sao "visao independente" na fonte —
-- mantidos em 'centro' (score neutro) por nao existir handling separado
-- no schema hoje; nota registrada em observacoes.
--
-- ESCOPO DO INDICE (mudanca de metodologia, autorizada pelo Theo, ajustada
-- apos ele sugerir "2 mapas" / "1 mapa com toggle" em vez de so filtrar
-- cargo local -- ambas eleicoes sao reais e a divergencia entre elas E a
-- informacao estrategica, nao ruido a descartar):
-- antes o indice somava TODOS os cargos (governador+senador+dep.federal+
-- dep.estadual 2022 + prefeito+vereador 2024) numa unica media, diluindo
-- tudo. Marica: PT venceu prefeitura (91.789 x 27.755 do PL) e vereanca
-- com folga, mas Governador 2022 foi pro PL (47.295 x 39.789 do PSB) --
-- misturados, o indice ficava proximo de zero, escondendo os dois sinais.
--
-- Solucao: mv_espectro_por_zona agora carrega uma coluna `cargo_grupo`
-- com dois blocos (cada eleicao e um pleito distinto, o Theo tem razao):
--   'local'            -> Prefeito(11) + Vereador(13)      -- poder municipal
--   'estadual_federal' -> Presidente(1) + Governador(3) + Senador(5) +
--                         Dep.Federal(6) + Dep.Estadual(7) -- poder estadual/nacional
-- As views ideologicas viram parametrizadas por grupo (2 linhas por
-- municipio/zona, uma por bloco) em vez de uma so -- o frontend decide se
-- mostra os 2 mapas lado a lado ou um mapa com toggle de bloco.

-- 1. Recria a tabela com UNIQUE em sg_partido (a chave real do JOIN;
--    nr_partido nunca foi usado na consulta, so guardado como metadado)
drop table if exists public.partidos_espectro cascade;

create table public.partidos_espectro (
  id            serial primary key,
  nr_partido    integer,
  sg_partido    text not null unique,
  nm_partido    text not null,
  espectro      text not null check (espectro in ('esquerda','centro-esquerda','centro','centro-direita','direita')),
  score         integer not null check (score between 1 and 10), -- 1=extrema-esq, 10=extrema-dir
  ativo_2026    boolean not null default true,
  observacoes   text,
  updated_at    timestamptz not null default now()
);

-- EXTREMA-ESQUERDA / ESQUERDA (score 1-2)
insert into partidos_espectro (nr_partido, sg_partido, nm_partido, espectro, score, observacoes) values
(13,  'PT',        'Partido dos Trabalhadores',              'esquerda', 1, 'Reclassificado extrema-esquerda por instrucao do Theo (18/07)'),
(50,  'PSOL',      'Partido Socialismo e Liberdade',          'esquerda', 1, 'Reclassificado extrema-esquerda por instrucao do Theo (18/07)'),
(29,  'PCO',       'Partido da Causa Operaria',                'esquerda', 1, 'Extrema-esquerda na classificacao fornecida'),
(65,  'PC do B',   'Partido Comunista do Brasil',              'esquerda', 2, 'Grafia real na fonte TSE: "PC do B" (com espacos) -- BUG antigo usava PCdoB'),
(16,  'PSTU',      'Partido Socialista dos Trabalhadores Unificado', 'esquerda', 2, NULL),
(21,  'PCB',       'Partido Comunista Brasileiro',             'esquerda', 2, NULL),
(80,  'UP',        'Unidade Popular',                          'esquerda', 2, NULL)

-- CENTRO-ESQUERDA (score 3-4)
;
insert into partidos_espectro (nr_partido, sg_partido, nm_partido, espectro, score, observacoes) values
(12,  'PDT',       'Partido Democratico Trabalhista',          'centro-esquerda', 4, NULL),
(40,  'PSB',       'Partido Socialista Brasileiro',            'centro-esquerda', 4, NULL),
(23,  'CIDADANIA', 'Cidadania',                                'centro-esquerda', 4, NULL),
(43,  'PV',        'Partido Verde',                            'centro-esquerda', 4, NULL),
(18,  'REDE',      'Rede Sustentabilidade',                    'centro-esquerda', 4, NULL)

-- CENTRO (score 5) -- inclui DC e PODE ("visao independente" na fonte,
-- sem eixo esq-dir proprio no schema atual -- mantidos neutros)
;
insert into partidos_espectro (nr_partido, sg_partido, nm_partido, espectro, score, observacoes) values
(15,  'MDB',       'Movimento Democratico Brasileiro',         'centro', 5, NULL),
(55,  'PSD',       'Partido Social Democratico',                'centro', 5, NULL),
(45,  'PSDB',      'Partido da Social Democracia Brasileira',   'centro-direita', 6, 'Corrigido para centro-direita apos auditoria publica (subagente, 19/07) -- consenso academico/DIAP posiciona PSDB como liberal-conservador desde os anos 90, nao centro puro'),
(70,  'AVANTE',    'Avante',                                    'centro', 5, NULL),
(77,  'SOLIDARIEDADE', 'Solidariedade',                          'centro', 5, 'Grafia real na fonte TSE: MAIUSCULAS -- BUG antigo excluia este partido do indice (inclusive de campanhas Solidariedade, como Beny)'),
(35,  'PMB',       'Partido da Mulher Brasileira',              'centro', 5, NULL),
(27,  'DC',        'Democracia Crista',                         'centro', 5, 'Visao independente na classificacao fornecida -- sem bucket proprio no schema, mantido neutro'),
(19,  'PODE',      'Podemos',                                   'centro', 5, 'Visao independente na classificacao fornecida -- sem bucket proprio no schema, mantido neutro')

-- CENTRO-DIREITA (score 6)
;
insert into partidos_espectro (nr_partido, sg_partido, nm_partido, espectro, score, observacoes) values
(36,  'AGIR',      'Agir',                                      'centro-direita', 6, NULL),
(33,  'PMN',       'Partido Mobilizacao Nacional',              'centro-direita', 6, 'Renomeado "Mobilizacao Nacional" -- ver tambem sg_partido MOBILIZA'),
(33,  'MOBILIZA',  'Mobilizacao Nacional',                      'centro-direita', 6, 'Mesmo partido do PMN, grafia usada em pleitos recentes')
on conflict (sg_partido) do nothing;

insert into partidos_espectro (nr_partido, sg_partido, nm_partido, espectro, score, observacoes) values
(90,  'PROS',      'Partido Republicano da Ordem Social',        'centro-direita', 6, NULL),
(14,  'PTB',       'Partido Trabalhista Brasileiro',             'centro-direita', 6, NULL)

-- DIREITA (score 8) -- inclui PP e UNIAO BRASIL, movidos de centro-direita
-- apos auditoria publica (subagente, 19/07): PP e heranca direta da
-- ARENA/PDS, sempre catalogado como ala mais a direita do Centrero junto
-- com Republicanos/PL; Uniao Brasil (fusao DEM+PSL) tem bancada
-- evangelica/bolsonarista relevante, fontes 2025/26 colocam junto com
-- Republicanos/PL/Novo no campo direita
;
insert into partidos_espectro (nr_partido, sg_partido, nm_partido, espectro, score, observacoes) values
(22,  'PL',        'Partido Liberal',                            'direita', 8, NULL),
(11,  'PP',        'Progressistas',                              'direita', 8, 'Corrigido de centro-direita para direita apos auditoria publica (subagente, 19/07)'),
(44,  'UNIÃO',     'Uniao Brasil',                                'direita', 8, 'Grafia real na fonte TSE: COM ACENTO -- BUG antigo (UNIAO sem acento) excluia 4,3M votos so em RJ/cargo6. Corrigido de centro-direita para direita apos auditoria publica (subagente, 19/07)'),
(28,  'PRTB',      'Partido Renovador Trabalhista Brasileiro',   'direita', 8, NULL),
(10,  'REPUBLICANOS', 'Republicanos',                            'direita', 8, 'Grafia real na fonte TSE: MAIUSCULAS -- BUG antigo excluia 1,87M votos so em RJ/cargo6'),
(30,  'NOVO',      'Partido Novo',                                'direita', 8, NULL),
(20,  'PSC',       'Partido Social Cristao',                      'direita', 8, NULL),
(51,  'PATRIOTA',  'Patriota',                                    'direita', 8, NULL),
(52,  'PRD',       'Partido Renovacao Democratica',               'direita', 8, NULL),
(54,  'PPL',       'Partido Patria Livre',                        'direita', 8, 'Sem votos observados em RJ/PR hoje; mantido por completude'),
(17,  'PSL',       'Partido Social Liberal',                      'direita', 8, 'Incorporado ao Uniao Brasil; sem votos observados em RJ/PR hoje, mantido por completude');

create index partidos_espectro_espectro_idx on public.partidos_espectro(espectro);

-- 2. Materialized view recriada: ESCOPO LOCAL (Prefeito=11, Vereador=13)
--    -- reflete quem manda na cidade, nao mistura com eleicoes estaduais/
--    federais. Motivo: ver comentario extenso no topo desta migration.
drop materialized view if exists public.mv_espectro_por_zona cascade;

create materialized view public.mv_espectro_por_zona as
select v.sg_uf,
       v.cd_municipio,
       v.nr_zona,
       case when v.cd_cargo in (11, 13) then 'local' else 'estadual_federal' end as cargo_grupo,
       pe.espectro,
       pe.score,
       sum(v.qt_votos) as total_votos
from tse_votacao_secao v
join partidos_espectro pe on pe.sg_partido = v.sg_partido::text
where v.cd_cargo in (1, 3, 5, 6, 7, 11, 13) -- Presidente/Governador/Senador/DepFed/DepEst/Prefeito/Vereador
group by v.sg_uf, v.cd_municipio, v.nr_zona,
         (case when v.cd_cargo in (11, 13) then 'local' else 'estadual_federal' end),
         pe.espectro, pe.score;

create unique index idx_mv_espectro_por_zona
  on public.mv_espectro_por_zona (sg_uf, cd_municipio, nr_zona, cargo_grupo, espectro, score);

create or replace view public.vw_indice_ideologico_zona
with (security_invoker = true) as
select sg_uf,
       cd_municipio,
       nr_zona,
       cargo_grupo,
       round(sum(total_votos::numeric * (score::numeric - 5.0)) / nullif(sum(total_votos), 0)::numeric, 2) as indice,
       case
         when (sum(total_votos * (score - 5)) / nullif(sum(total_votos), 0)::numeric) < -1.5 then 'esquerda'
         when (sum(total_votos * (score - 5)) / nullif(sum(total_votos), 0)::numeric) < -0.5 then 'centro-esquerda'
         when (sum(total_votos * (score - 5)) / nullif(sum(total_votos), 0)::numeric) < 0.5  then 'centro'
         when (sum(total_votos * (score - 5)) / nullif(sum(total_votos), 0)::numeric) < 1.5  then 'centro-direita'
         else 'direita'
       end as classificacao,
       sum(total_votos) as total_votos_zona
from public.mv_espectro_por_zona
group by sg_uf, cd_municipio, nr_zona, cargo_grupo;

create or replace view public.vw_indice_ideologico_municipio
with (security_invoker = true) as
select sg_uf,
       cd_municipio,
       cargo_grupo,
       round(sum(total_votos::numeric * (score::numeric - 5.0)) / nullif(sum(total_votos), 0)::numeric, 2) as indice,
       case
         when (sum(total_votos * (score - 5)) / nullif(sum(total_votos), 0)::numeric) < -1.5 then 'esquerda'
         when (sum(total_votos * (score - 5)) / nullif(sum(total_votos), 0)::numeric) < -0.5 then 'centro-esquerda'
         when (sum(total_votos * (score - 5)) / nullif(sum(total_votos), 0)::numeric) < 0.5  then 'centro'
         when (sum(total_votos * (score - 5)) / nullif(sum(total_votos), 0)::numeric) < 1.5  then 'centro-direita'
         else 'direita'
       end as classificacao,
       sum(total_votos) as total_votos
from public.mv_espectro_por_zona
group by sg_uf, cd_municipio, cargo_grupo;

revoke all on public.mv_espectro_por_zona from anon, public;
grant select on public.mv_espectro_por_zona to authenticated, service_role;
grant select on public.vw_indice_ideologico_zona to authenticated, service_role;
grant select on public.vw_indice_ideologico_municipio to authenticated, service_role;
revoke all on public.vw_indice_ideologico_zona from anon;
revoke all on public.vw_indice_ideologico_municipio from anon;

notify pgrst, 'reload schema';
