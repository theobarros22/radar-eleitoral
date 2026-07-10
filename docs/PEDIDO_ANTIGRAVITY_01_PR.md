# PEDIDO 01 -> ANTIGRAVITY — Confirmar/popular tabela-fato do PR 2024
**De:** Claude (arquiteto) · **Para:** Antigravity (executor) · **Data:** 2026-06-27
**Formato:** DIVISAO_AGENTES.md (Claude especifica -> Antigravity executa -> Claude revisa)

## Contexto (confirmado por log)
`app/scripts/data/import_pr_2024.log` mostra PR 2024 carregado dos ORIGINAIS do TSE, sem erro (.err.log vazio):
- candidatos 34.033 | locais 33.230 (COM latitude/longitude) | perfil eleitorado | votacao 2.215.453 (cargo validado).
PR entrou DIRETO no Supabase (tabelas cruas: tse_votacao_secao/candidatos/locais/perfil). NAO passou pelo SQLite local.

## Nuance importante (por que NAO usar o loader do SQLite para o PR)
O loader import_tse_municipio_partido.py LE do SQLite, que NAO tem PR. Logo, a agregacao do PR
para a tabela-fato tse_resultado_municipio_partido deve ser feita DENTRO do banco (SQL server-side),
a partir de tse_votacao_secao (PR ja esta la). Como veio do TSE original (tem nr_turno/nr_secao reais),
NAO ha a duplicacao 2x do SQLite — agregacao direta por municipio x cargo x partido.

## OBJETIVO
1. Confirmar se PR 2024 ja esta na tabela-fato canonica (tse_resultado_municipio_partido).
2. Se nao estiver, popular (agregacao server-side).
3. Devolver contagens PR 2024 por cargo.

## PASSO 1 — Confirmacao (read-only)
```sql
SELECT cd_cargo, ds_cargo, COUNT(*) linhas, SUM(qt_votos) votos, COUNT(DISTINCT cd_municipio) munic
FROM tse_resultado_municipio_partido
WHERE sg_uf='PR' AND ano_eleicao=2024
GROUP BY cd_cargo, ds_cargo ORDER BY cd_cargo;
```
Se retornar linhas -> PR ja esta na fato (pular passo 2). Se vazio -> passo 2.

## PASSO 2 — Popular a fato (server-side, so se vazio) — SUGESTAO (adaptar ao schema real)
Nota: tse_votacao_secao (mig 002) pode NAO ter nm_municipio; puxar de tse_locais_votacao por cd_municipio.
Escopo inicial: Vereador (cd_cargo=13, proporcional, turno unico). Prefeito (11) e majoritario/2 turnos:
tratar turno separadamente ou deixar de fora do recorte proporcional por ora.
```sql
INSERT INTO tse_resultado_municipio_partido
  (ano_eleicao, sg_uf, cd_municipio, nm_municipio, cd_cargo, ds_cargo, sg_partido, qt_votos,
   fonte_arquivo, checksum_recorte, status_dados, etl_run_id)
SELECT v.ano_eleicao, v.sg_uf, v.cd_municipio,
       COALESCE(MAX(l.nm_municipio), 'SEM_NOME'),
       v.cd_cargo, MAX(v.ds_cargo),
       COALESCE(NULLIF(TRIM(v.sg_partido),''),'SEM_PARTIDO'),
       SUM(v.qt_votos),
       'tse_original:PR:2024', 'server_agg_pr_2024', 'validado', <ETL_RUN_ID>
FROM tse_votacao_secao v
LEFT JOIN tse_locais_votacao l ON l.cd_municipio=v.cd_municipio AND l.sg_uf=v.sg_uf
WHERE v.sg_uf='PR' AND v.ano_eleicao=2024 AND v.status_cargo='validado' AND v.cd_cargo=13
GROUP BY v.ano_eleicao, v.sg_uf, v.cd_municipio, v.cd_cargo,
         COALESCE(NULLIF(TRIM(v.sg_partido),''),'SEM_PARTIDO')
ON CONFLICT (ano_eleicao,sg_uf,cd_municipio,cd_cargo,sg_partido) DO NOTHING;
```
Registrar em etl_runs antes/depois. Idempotente (ON CONFLICT DO NOTHING). Reexecucao = 0.

## PASSO 3 — Validar
```sql
-- view canonica retorna PR?
SELECT COUNT(*) FROM vw_diretor_territorial_eleitoral WHERE sg_uf='PR' AND ano_eleicao=2024;
-- paridade crua x fato (deve bater, tolerancia 0)
SELECT (SELECT SUM(qt_votos) FROM tse_votacao_secao WHERE sg_uf='PR' AND ano_eleicao=2024 AND cd_cargo=13 AND status_cargo='validado') AS crua,
       (SELECT SUM(qt_votos) FROM tse_resultado_municipio_partido WHERE sg_uf='PR' AND ano_eleicao=2024 AND cd_cargo=13) AS fato;
```

## CRITERIO DE ACEITE
- crua == fato (tolerancia 0) para Vereador PR 2024.
- vw_diretor_territorial_eleitoral retorna PR 2024.
- Reexecucao do passo 2 insere 0 (idempotencia).

## REPORTE ESPERADO (devolver ao Claude)
- Resultado do passo 1 (tabela de contagens por cargo).
- Se rodou o passo 2: linhas inseridas, run_id.
- Resultado do passo 3 (crua vs fato; view retorna PR?).
- Vereditos: PR_FATO_OK | PR_FATO_DIVERGENTE | PR_FATO_PENDENTE.

---
## CORRECAO CRITICA (Claude, revisao) — CANCELAR a query com JOIN
O SQL do Passo 2 acima tinha um BUG: `LEFT JOIN tse_locais_votacao ON cd_municipio` explode linhas
(cada voto x N locais do municipio) ANTES do GROUP BY -> lentidao (o "join massivo") E SUM inflado.
CANCELAR essa execucao. Mesmo terminando, o total estaria MULTIPLICADO. Usar a versao abaixo.

### Passo 2 CORRIGIDO (agrega primeiro; nome depois, 1 por municipio)
```sql
-- Opcao A (PREFERIDA se tse_votacao_secao TIVER nm_municipio): sem join nenhum.
INSERT INTO tse_resultado_municipio_partido
  (ano_eleicao, sg_uf, cd_municipio, nm_municipio, cd_cargo, ds_cargo, sg_partido, qt_votos,
   fonte_arquivo, checksum_recorte, status_dados, etl_run_id)
SELECT ano_eleicao, sg_uf, cd_municipio, MAX(nm_municipio),
       cd_cargo, MAX(ds_cargo),
       COALESCE(NULLIF(TRIM(sg_partido),''),'SEM_PARTIDO'), SUM(qt_votos),
       'tse_original:PR:2024', 'server_agg_pr_2024', 'validado', <ETL_RUN_ID>
FROM tse_votacao_secao
WHERE sg_uf='PR' AND ano_eleicao=2024 AND status_cargo='validado' AND cd_cargo=13
GROUP BY ano_eleicao, sg_uf, cd_municipio, cd_cargo,
         COALESCE(NULLIF(TRIM(sg_partido),''),'SEM_PARTIDO')
ON CONFLICT (ano_eleicao,sg_uf,cd_municipio,cd_cargo,sg_partido) DO NOTHING;

-- Opcao B (se tse_votacao_secao NAO tiver nm_municipio): nome via lista 1-por-municipio,
--   join DEPOIS da agregacao (nao explode).
WITH agg AS (
  SELECT ano_eleicao, sg_uf, cd_municipio, cd_cargo, MAX(ds_cargo) ds_cargo,
         COALESCE(NULLIF(TRIM(sg_partido),''),'SEM_PARTIDO') sg_partido, SUM(qt_votos) qt_votos
  FROM tse_votacao_secao
  WHERE sg_uf='PR' AND ano_eleicao=2024 AND status_cargo='validado' AND cd_cargo=13
  GROUP BY ano_eleicao, sg_uf, cd_municipio, cd_cargo,
           COALESCE(NULLIF(TRIM(sg_partido),''),'SEM_PARTIDO')
),
nomes AS (
  SELECT DISTINCT ON (cd_municipio) cd_municipio, nm_municipio
  FROM tse_locais_votacao WHERE sg_uf='PR' ORDER BY cd_municipio, nm_municipio
)
INSERT INTO tse_resultado_municipio_partido
  (ano_eleicao, sg_uf, cd_municipio, nm_municipio, cd_cargo, ds_cargo, sg_partido, qt_votos,
   fonte_arquivo, checksum_recorte, status_dados, etl_run_id)
SELECT a.ano_eleicao, a.sg_uf, a.cd_municipio, COALESCE(n.nm_municipio,'SEM_NOME'),
       a.cd_cargo, a.ds_cargo, a.sg_partido, a.qt_votos,
       'tse_original:PR:2024','server_agg_pr_2024','validado', <ETL_RUN_ID>
FROM agg a LEFT JOIN nomes n USING (cd_municipio)
ON CONFLICT (ano_eleicao,sg_uf,cd_municipio,cd_cargo,sg_partido) DO NOTHING;
```
Verificar qual coluna existe: `SELECT column_name FROM information_schema.columns WHERE table_name='tse_votacao_secao' AND column_name='nm_municipio';` -> se existir, Opcao A.

### Sanidade obrigatoria (o SUM tem que bater com a base crua)
```sql
SELECT (SELECT SUM(qt_votos) FROM tse_votacao_secao WHERE sg_uf='PR' AND ano_eleicao=2024 AND cd_cargo=13 AND status_cargo='validado') crua,
       (SELECT SUM(qt_votos) FROM tse_resultado_municipio_partido WHERE sg_uf='PR' AND ano_eleicao=2024 AND cd_cargo=13) fato;
```
crua == fato. Se fato > crua -> houve explosao de join (rejeitar).
