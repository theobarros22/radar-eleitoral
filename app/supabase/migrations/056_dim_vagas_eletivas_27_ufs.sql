-- 056: completa dim_vagas_eletivas para as 27 UFs (antes so RJ/SP/MG/PR)
-- Validacao (PEDIDO_CODEX_10 T1, pendencia do Codex — executada por Claude 14/07/2026):
-- - Dep. Federal (cd_cargo 6): fonte oficial https://www2.camara.leg.br/a-camara/conheca/numero-de-deputados-por-estado
-- - STF decidiu em out/2025 manter para 2026 as 513 cadeiras e a distribuicao de 2022
--   (redistribuicao adiada para 2030) — numeros de 2022 valem para 2026.
-- - Dep. Estadual (cd_cargo 7): CF art. 27 — 3x a bancada federal ate 36; acima, 36 + (federal - 12).
-- - DF nao tem cd_cargo 7 (distrital e cd_cargo 8, fora do escopo da fn_viabilidade_meta).

insert into public.dim_vagas_eletivas (sg_uf, cd_cargo, vagas)
select v.sg_uf, v.cd_cargo, v.vagas
from (values
  -- Deputado Federal (6)
  ('AC',6,8),('AL',6,9),('AM',6,8),('AP',6,8),('BA',6,39),('CE',6,22),('DF',6,8),
  ('ES',6,10),('GO',6,17),('MA',6,18),('MG',6,53),('MS',6,8),('MT',6,8),('PA',6,17),
  ('PB',6,12),('PE',6,25),('PI',6,10),('PR',6,30),('RJ',6,46),('RN',6,8),('RO',6,8),
  ('RR',6,8),('RS',6,31),('SC',6,16),('SE',6,8),('SP',6,70),('TO',6,8),
  -- Deputado Estadual (7) — CF art. 27
  ('AC',7,24),('AL',7,27),('AM',7,24),('AP',7,24),('BA',7,63),('CE',7,46),
  ('ES',7,30),('GO',7,41),('MA',7,42),('MG',7,77),('MS',7,24),('MT',7,24),('PA',7,41),
  ('PB',7,36),('PE',7,49),('PI',7,30),('PR',7,54),('RJ',7,70),('RN',7,24),('RO',7,24),
  ('RR',7,24),('RS',7,55),('SC',7,40),('SE',7,24),('SP',7,94),('TO',7,24)
) as v(sg_uf, cd_cargo, vagas)
where not exists (
  select 1 from public.dim_vagas_eletivas d
  where d.sg_uf = v.sg_uf and d.cd_cargo = v.cd_cargo
);
