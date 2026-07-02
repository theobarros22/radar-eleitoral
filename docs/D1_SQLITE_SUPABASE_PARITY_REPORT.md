# D1_SQLITE_SUPABASE_PARITY_REPORT

> **CORREÇÃO (D0_D1_STATIC_REVIEW):** a fonte SQLite estava DUPLICADA 2x. Totais reais (deduplicados): SP 2022 Dep. Federal = **22.785.931**; SP 2024 Vereador = **21.417.790** (645 municípios cada). Os valores 45.571.862 / 42.835.580 citados abaixo eram o DOBRO — desconsiderar como referência.

**Status:** referência SQLite registrada · lado Supabase **PENDENTE** (execução Antigravity).
**Gerar com:** `app/scripts/etl/d1_parity.py` → `artifacts/d1/parity_*.csv` + `parity_summary_*.json`.

## Referência canônica (SQLite — REAL, verificada 2026-06-26)
| Recorte | Votos | Municípios |
|---|---|---|
| SP 2022 — Deputado Federal | 45.571.862 | 645 |
| SP 2024 — Vereador | 42.835.580 | 645 |

Tolerância inteira = **0**. Estes números **não devem ser inseridos manualmente** no Supabase; a reimportação dos arquivos reais deve reproduzi-los.

## Resultado da paridade (preencher após execução)
| Recorte | total_sqlite | total_supabase | match | mismatch | missing_sqlite | missing_supabase | veredito |
|---|---|---|---|---|---|---|---|
| SP 2022 DF | 45.571.862 | `__` | `__` | `__` | `__` | `__` | `__` |
| SP 2024 Vereador | 42.835.580 | `__` | `__` | `__` | `__` | `__` | `__` |

> Regra §12: **não aprovar** se o total bater mas houver `mismatch>0` (divergências municipais compensadas). Exigir `match == 645` e `mismatch == 0`.

## Observação
A geração da referência por município (CSV de 645 linhas por recorte) ficou pendente nesta sessão por instabilidade de I/O do ambiente de execução; o script `d1_parity.py` reconstrói a referência do SQLite no momento da comparação, então não há dependência de artefato pré-gerado.
