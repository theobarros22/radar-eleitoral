# RELATORIO CODEX — VALIDACAO POS M-066/067

Data: 18/07/2026  
Escopo: `DISPATCH_CODEX_VALIDACAO_066.md`, V-1 a V-5. Consultas independentes via `py` e `app/scripts/radar_secrets.py`.

## V-1 — Sanidade da pre-agregacao com cargo — PASSOU

Consulta executada em producao:

```sql
SELECT sum(qt_votos) FROM tse_votacao_secao WHERE sg_uf=$1 AND cd_cargo=6;
SELECT sum(tot_votos) FROM tse_votos_zona_candidato WHERE sg_uf=$1 AND cd_cargo=6;
```

| UF | Fonte `tse_votacao_secao` | Agregado `tse_votos_zona_candidato` | Resultado |
| --- | ---: | ---: | --- |
| RJ | 9.885.614 | 9.885.614 | Exato |
| PR | 6.815.689 | 6.815.689 | Exato |

## V-2 — Advisors de seguranca pos-DDL — FALHOU

`get_advisors(security)` retornou 51 lints. A tabela nova esta com RLS ativo e uma policy; nao houve lint para `tse_votos_zona_candidato`.

Porem, os dois `SECURITY DEFINER` da frente M-066 continuam executaveis por `anon` e `authenticated`, comprovado independentemente:

```text
role             fn_refresh_votos_zona_candidato  fn_zonas_com_votacao
anon             true                              true
authenticated    true                              true
service_role     true                              true
```

O advisor apontou os quatro avisos correspondentes (anon e authenticated para cada funcao). Isto contradiz o `REVOKE ... FROM public` declarado nas migrations e precisa de correcao de grants. Nenhuma alteracao de policy/grant foi aplicada: regra do `CLAUDE.md` exige autorizacao explicita.

## V-3 — Performance da RPC — PASSOU

```sql
EXPLAIN (ANALYZE, BUFFERS)
SELECT * FROM fn_zonas_com_votacao('RJ','DEPUTADO FEDERAL','7744');
```

Evidencia do plano: 183 linhas; `Execution Time: 157.770 ms`; `Planning Time: 0.072 ms`. Cliente mediu 0,176 s. Fica muito abaixo do limite de 8 s do PostgREST.

Tambem confirmado via REST: HTTP 200 e 183 linhas.

## V-4 — Scores do Beny — PASSOU

Campanha `520f0a6e-98e2-4f15-bcd2-f474736bd9eb`:

| Classificacao | Linhas |
| --- | ---: |
| ouro | 18 |
| prata | 46 |
| bronze | 73 |
| observar | 46 |
| **total** | **183** |

Demais evidencias: todas as 183 linhas usam `modelo_versao = territorial_v0`; 183/183 possuem `explicacao->>'fonte' = 'tse_votacao_secao'`; `v0_det_rj_2022 = 0` linhas.

## V-5 — Commit da frente — PASSOU

Commit criado sem push forcado:

```text
53cb25c M-066/067: cd_cargo scope + percentile classification — scores 100% operacionais
```

Inclui as migrations 066/067, `calcular-scores/index.ts`, `HANDOFF_AGENTES.md`, dispatches e os sete scripts listados no dispatch. Alteracoes preexistentes fora desse escopo foram preservadas fora do commit.

## Status final

V-1 PASSOU; V-2 FALHOU (grants anon/authenticated nas duas funcoes); V-3 PASSOU; V-4 PASSOU; V-5 PASSOU.

Proximo passo bloqueado por regra: autorizar explicitamente a correcao dos grants das funcoes `fn_refresh_votos_zona_candidato` e `fn_zonas_com_votacao`, seguida de novo advisor de seguranca.
