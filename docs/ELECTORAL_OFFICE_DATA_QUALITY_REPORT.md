# ELECTORAL_OFFICE_DATA_QUALITY_REPORT — Qualidade dos dados por cargo

> **CORREÇÃO (D0_D1_STATIC_REVIEW):** a fonte SQLite estava DUPLICADA 2x. Totais reais (deduplicados): SP 2022 Dep. Federal = **22.785.931**; SP 2024 Vereador = **21.417.790** (645 municípios cada). Os valores 45.571.862 / 42.835.580 citados abaixo eram o DOBRO — desconsiderar como referência.

**Data:** 2026-06-26 · **Fonte medida:** snapshot canônico `radar_eleitoral.db` (dados reais TSE, modo read-only).
**Objetivo D0:** provar que os dados podem ser separados por cargo, sem mistura de eleições.

---

## 1. Cobertura por ano × cargo (SP) — REAL

| Ano | Cargo | Linhas | Votos | Municípios |
|---|---|---|---|---|
| 2022 | Presidente | 20.280 | 102.785.606 | 645 |
| 2022 | Governador | 18.720 | 95.485.126 | 645 |
| 2022 | **Deputado Federal** | **2.229.240** | **45.571.862** | **645** |
| 2022 | Senador | 17.160 | 43.138.966 | 645 |
| 2022 | Deputado Estadual | 3.001.440 | 42.889.478 | 645 |
| 2024 | Prefeito | 6.464 | 65.607.160 | 645 |
| 2024 | **Vereador** | **315.696** | **42.835.580** | **645** |

## 2. Campos ausentes / inválidos (SP) — REAL

| Verificação | Resultado |
|---|---|
| cargo nulo | **0** |
| município nulo | **0** |
| votos nulos | **0** |
| votos negativos | **0** |

## 3. Separação por cargo
A coluna `ds_cargo` **existe e está populada** na fonte. O `GROUP BY ano, cargo` retorna conjuntos disjuntos — filtrar por `ds_cargo='Deputado Federal'` (2022) ou `'Vereador'` (2024) produz recortes limpos, sem mistura.

> **Conclusão central:** a mistura de cargos NÃO está na fonte — está no **schema do Supabase de produção** (migration 002), que não carregou a coluna de cargo. A correção é **reimportar carregando `cd_cargo`/`ds_cargo`** (migration 035), não adivinhar (regra D0 §4 respeitada: nada inferido).

## 4. Recortes-alvo para a primeira consulta territorial
- ✅ SP 2022 — Deputado Federal (45,5M votos, 645 munic.) — disponível na fonte.
- ✅ SP 2024 — Vereador (42,8M votos, 645 munic.) — disponível na fonte.
- ⏳ SP 2018 — Deputado Federal (teste same-office) — **não presente** na fonte atual; requer download/import.

## 5. Pendências de duplicidade
Checagem de duplicidade exata (mesma seção/candidato repetida) ainda não executada na carga do Supabase — deve ser validada no momento da reimportação via `etl_runs`/`etl_rejected_rows` (migration 035). Na fonte SQLite, a granularidade é seção×votável, sem duplicatas aparentes nos agregados.

## 6. Limitação de execução
As contagens acima vêm do snapshot local (que possui cargo). A confirmação de paridade no **Supabase** (após reimportação) cabe ao Antigravity, repetindo exatamente estas queries contra a tabela canônica.
