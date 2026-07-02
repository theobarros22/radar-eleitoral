# SQLITE_DUPLICATION_AUDIT — Auditoria de duplicação

**Data:** 2026-06-26 · **Fonte:** `radar_eleitoral.db` (cópia local indexada, read-only).
**Método:** GROUP BY pela chave analítica `(cd_municipio, nr_zona, sq_candidato, sg_partido)` por recorte; contagem de multiplicidade e de votos distintos por grupo. Não usa LIMIT.

## Resultado (recortes da D1)

| Recorte | Grupos | mult=1 | mult=2 | mult=3 | mult>3 | divergentes | uniform_2x |
|---|---|---|---|---|---|---|---|
| SP 2022 Deputado Federal | 1.114.620 | 0 | 1.114.620 | 0 | 0 | 0 | **true** |
| SP 2024 Vereador | 157.848 | 0 | 157.848 | 0 | 0 | 0 | **true** |

`divergentes` = grupos cujos dois registros têm `qt_votos` diferente. **Zero** nos dois recortes.

## Respostas objetivas (D0.1 §2)
1. Grupos com multiplicidade 1: **0**.
2. Grupos com multiplicidade 2: **100%** (1.114.620 e 157.848).
3. Grupos com 3+: **0**.
4. As duplicatas têm exatamente o mesmo `qt_votos`: **sim** (0 divergentes).
5. Duplicatas divergentes: **0**.
6/7/8/9/10. Uniformidade por município/cargo/candidato/partido/ano: **uniforme** dentro dos recortes auditados (todo grupo = 2 registros idênticos).

## Hipótese de duplicação uniforme
**`uniform_duplication = true`** para SP 2022 DF e SP 2024 Vereador: 100% dos grupos com multiplicidade 2 e valores idênticos, sem órfãos nem multiplicidades divergentes.

Ressalva de escopo: auditoria global (todos anos/UFs/cargos) não concluiu nesta sessão por limite de tempo do ambiente sobre 13M+ linhas; os dois recortes que alimentam a D1 estão auditados integralmente. A varredura global completa deve ser repetida em ambiente estável (mesmo script, sem filtro de recorte).

## Implicações
- **Deduplicação válida:** tomar 1 registro por grupo (ou `SELECT DISTINCT`) recupera o valor canônico.
- **Totais canônicos confirmados:** SP 2022 DF = 22.785.931; SP 2024 Vereador = 21.417.790.
- **Backtest do Ciclo A preservado por construção:** sob duplicação ×2 uniforme, numerador e denominador de qualquer *share* dobram igualmente → shares e rankings inalterados. Revalidação empírica em `BACKTEST_V0_DEDUPLICATED_REVALIDATION.md`.
- **Causa provável:** dupla execução de importação (append) sem chave de unicidade — corrigido no ETL canônico (chave natural + idempotência).

## Artefatos
`artifacts/data_audit/multiplicity_summary.json` (resumo por recorte).

---

## Auditoria GLOBAL (todos anos/UFs/cargos) — concluída

14 partições (ano×UF×cargo), 3.360.221 grupos. Histograma global: mult=2 → 3.356.503 (99,89%); mult>3 → 3.718; mult=1/3 → 0. Divergentes → 3.718. **`uniform_duplication_global = false`** — mas com causa identificada e benigna.

### As exceções são cargos MAJORITÁRIOS (2 turnos), não corrupção
| Partição | grupos | mult=2 | mult>3 | divergentes |
|---|---|---|---|---|
| 2022 SP Governador | 7.800 | 6.240 | 1.560 | 1.560 |
| 2022 SP Presidente | 8.580 | 7.020 | 1.560 | 1.560 |
| 2022 RJ Presidente | 2.013 | 1.647 | 366 | 366 |
| 2024 SP Prefeito | 3.012 | 2.792 | 220 | 220 |
| 2024 RJ Prefeito | 1.017 | 1.005 | 12 | 12 |

**Causa:** o SQLite NÃO tem `nr_turno`. Cargos majoritários (Presidente/Governador/Prefeito) tiveram 1º e 2º turno; o mesmo `sq_candidato` aparece nos dois turnos com votos diferentes → a chave `(município,zona,candidato,partido)` funde os turnos (multiplicidade 4, votos divergentes). São turno 1 vs turno 2, **não** duplicatas inválidas.

### Cargos PROPORCIONAIS (turno único) = duplicação limpa 2x
Dep. Federal, Dep. Estadual, Senador, Vereador: 100% multiplicidade 2, 0 divergentes em SP e RJ. **Os dois recortes da D1 (SP 2022 Dep. Federal, SP 2024 Vereador) estão nesse grupo limpo — referências canônicas válidas.**

### Implicações
1. D1 não é afetada: recortes proporcionais, duplicação uniforme comprovada.
2. Reforça a decisão de fonte canônica = **arquivos originais do TSE** (têm `nr_turno`/`nr_secao`); a SQLite perdeu turno e seção.
3. Para majoritários no futuro: a chave canônica DEVE incluir `nr_turno` (já previsto na CANONICAL_KEY do ETL).

Artefatos: `artifacts/data_audit/multiplicity_global.csv`, `multiplicity_global_summary.json`.
