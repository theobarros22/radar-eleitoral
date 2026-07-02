# D0_D1_STATIC_REVIEW — Revisão estática (antes da execução no Supabase)

**Data:** 2026-06-26 · **Objetivo:** achar erros antes do Antigravity tocar o banco real.

---

## 🔴 ACHADO CRÍTICO 1 — A fonte SQLite está DUPLICADA (2,0x) e perdeu granularidade

**Evidência (consultas reais, modo read-only):**
- Cada `(cd_municipio, nr_zona, sq_candidato)` aparece **exatamente 2 vezes**, com `id` distintos. Ex.: sq_candidato `250001597662` (mun 61000, zona 330) → ids `2878306` e `6071077`, ambos `qt_votos=0`.
- Razão bruto/deduplicado = **2,000** nos dois recortes.

| Recorte | Total BRUTO (reportado antes — ERRADO) | Total REAL (deduplicado) | Municípios |
|---|---|---|---|
| SP 2022 Deputado Federal | 45.571.862 | **22.785.931** | 645 |
| SP 2024 Vereador | 42.835.580 | **21.417.790** | 645 |

**Colunas NULAS na fonte:** `nr_secao`, `nr_local_votacao`, `nr_votavel`, `nm_votavel` são **sempre NULL**. Só `sq_candidato` identifica o candidato. Ou seja, a granularidade real é **(município, zona, candidato)** — a seção foi perdida na agregação.

**Consequências:**
1. **Os totais que eu havia reportado como referência (45,5M / 42,8M) estavam DOBRADOS.** Corrigidos acima. Os documentos D0/D1 foram corrigidos (ver §Correções).
2. **O backtest do Ciclo A NÃO é afetado:** usa shares e rankings (razões), e a duplicação uniforme se cancela. As conclusões (v0 anti-correlaciona, ρ≈−0,19; B4 share ρ≈+0,33) permanecem válidas. Só as contagens absolutas estavam dobradas.
3. **Esta SQLite é inadequada como fonte canônica** de uma tabela "por seção": não tem seção, turno nem número de candidato. Recomendação: importar do **arquivo original do TSE (votação nominal por seção)**, que traz `nr_turno`, `nr_secao`, `nr_votavel`/`sq_candidato`, `cd_cargo` e não vem duplicado.

---

## 🔴 ACHADO CRÍTICO 2 — Chave natural do ETL estava quebrada

`import_votacao_com_cargo.py` (versão anterior) usava como chave natural:
`(ano, uf, municipio, zona, nr_secao, nr_candidato, partido, cargo)`.
Como `nr_secao` e `nr_candidato`(=`nr_votavel`) são **NULL** na fonte, a chave colapsava e **não distinguia candidatos** → idempotência e deduplicação falsas.

**Correção aplicada:**
- Chave natural passa a usar **`sq_candidato`** (único populado).
- O ETL **deduplica a fonte** (`SELECT DISTINCT` por chave lógica) antes de carregar — neutraliza a duplicação 2x.
- `035` ganha coluna `sq_candidato BIGINT` em `tse_votacao_secao`.
- Documentada a recomendação de migrar para o arquivo original do TSE.

---

## 🟡 Achados de migration

**035:**
- `UPDATE tse_votacao_secao SET status_cargo='cargo_desconhecido'` roda em **toda** a tabela (6,7M linhas) — write pesado e lock. Mitigar: o `DEFAULT 'cargo_desconhecido'` já cobre linhas novas; o UPDATE pode ser feito em lotes ou dispensado se a coluna for criada já com default. **Ajustado:** comentário recomendando execução em lote / `NOT VALID` onde aplicável.
- **Sem migration de rollback (down).** Adicionada seção de reversão comentada (DROP das colunas/tabelas novas) no topo do arquivo para o caso de `ROLLBACK` manual.
- Não altera dados antigos de forma destrutiva (só adiciona colunas + marca status). ✅

**036:**
- Depende corretamente de `cd_cargo IS NOT NULL AND status_cargo='validado'`. ✅
- Não usa v0/IOC/IAT/CVP. ✅
- Só roda após paridade. ✅

## 🟡 ETL / idempotência (pós-correção)
- 2ª execução insere 0 (staging + `NOT EXISTS` por chave natural com `sq_candidato`). ✅
- Sem `TRUNCATE`/`DELETE` na canônica. ✅
- `NULL` não escapa para análise por cargo: `036` exige `status_cargo='validado'`. ✅
- Logs sem credenciais (usa `RADAR_DB_URL` do ambiente; nunca imprime). ✅

## 🟡 Tabelas antigas
- Duplicados de numeração 004/007/008/009 não são tocados. ✅
- Linhas legadas viram `cargo_desconhecido`, fora de análise por cargo. ✅

---

## Correções aplicadas nesta revisão
1. ETL: chave natural com `sq_candidato` + dedup da fonte.
2. `035`: adiciona `sq_candidato`; nota de UPDATE em lote + bloco de rollback.
3. Docs com totais corrigidos: `ELECTORAL_OFFICE_DATA_QUALITY_REPORT`, `D1_SQLITE_SUPABASE_PARITY_REPORT`, `D1_OFFICE_DATA_HOMOLOGATION` (45,5M→22,785,931; 42,8M→21,417,790).
4. `d1_parity.py`: dedup da fonte SQLite no cálculo da referência (senão compararia o dobro).

## Recomendação de fonte canônica
Para a carga definitiva, **baixar os arquivos originais do TSE** (votação nominal por seção, SP, 2022 DF e 2024 Vereador). Eles têm seção, turno e candidato, sem duplicação. A SQLite serve para validação cruzada (após dedup), não como canônica.
