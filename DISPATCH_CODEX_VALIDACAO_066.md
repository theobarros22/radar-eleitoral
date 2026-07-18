# CODEX DISPATCH — VALIDAÇÃO PÓS M-066/067 (18/07)

Claude aplicou M-066 (cd_cargo na pré-agregação + fn_zonas_com_votacao) e M-067 (hotfix eleitores). Sua missão: validar de forma INDEPENDENTE, com evidência de query — não aceitar relatório verbal.

## V-1: Sanidade da pré-agregação com cargo

Comparar totais entre fonte e agregado (RJ, cargo 6, 2022):
```sql
SELECT sum(qt_votos) FROM tse_votacao_secao WHERE sg_uf='RJ' AND cd_cargo=6;
SELECT sum(tot_votos) FROM tse_votos_zona_candidato WHERE sg_uf='RJ' AND cd_cargo=6;
```
Têm que bater EXATAMENTE. Repetir pra PR. Qualquer divergência = reportar imediatamente.

## V-2: Advisors de segurança pós-DDL (regra 4 do CLAUDE.md)

M-066 dropou e recriou `tse_votos_zona_candidato` (RLS + policy recriadas na migration). Rodar security advisors via Management API (mesmo padrão do check_auth_config.py) e reportar QUALQUER achado novo (tabela sem RLS, função exposta, view definer).

## V-3: Performance da RPC

```sql
EXPLAIN ANALYZE SELECT * FROM fn_zonas_com_votacao('RJ','DEPUTADO FEDERAL','7744');
```
Tem que ficar << 8s (limite do PostgREST). Claude mediu 200 OK via REST; confirmar tempo real e anotar.

## V-4: Scores do Beny consistentes

```sql
SELECT classificacao, count(*) FROM scores_territoriais
WHERE campanha_id='520f0a6e-98e2-4f15-bcd2-f474736bd9eb' GROUP BY 1;
```
Esperado: 18 ouro / 46 prata / 73 bronze / 46 observar (183 total, modelo territorial_v0, todos com explicacao->>'fonte' = 'tse_votacao_secao'). Confirmar que NÃO existe mais nenhuma linha v0_det_rj_2022.

## V-5: Git commit da frente

Commitar (sem push forçado): migrations 066/067, calcular-scores/index.ts, HANDOFF_AGENTES.md, dispatches, scripts novos (diag_scores_18_07.py, check_064.py, check_dist_scores.py, test_fn_zonas.py, test_rpc_rest.py, apply_migration_psycopg2.py). Mensagem: "M-066/067: cd_cargo scope + percentile classification — scores 100% operacionais".

Reportar cada V-x com evidência + status.
