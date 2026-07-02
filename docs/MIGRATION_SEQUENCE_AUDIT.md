# MIGRATION_SEQUENCE_AUDIT — Auditoria da sequência de migrations

**Data:** 2026-06-26 · **Pasta:** `app/supabase/migrations/`

## 1. Conflito resolvido nesta rodada
Havia **dois arquivos `034`**:

| Arquivo | Origem | Ação |
|---|---|---|
| `034_honest_empty_state.sql` | Antigravity (Etapa A1 — remove `random()` de `fn_calcular_scores`) | **MANTIDO** |
| `034_vw_diretor_territorial_eleitoral.sql` | Claude (view sem cargo) | **REMOVIDO** (inválido — ver §3) |

A view foi **renumerada e corrigida**: `035_prepare_electoral_office_dimension.sql` + `036_director_territorial_electoral_view.sql`.

## 2. Duplicados legados (NÃO alterar)
`004`, `007`, `008`, `009` têm dois arquivos cada (ex.: `004_campanha_scores` e `004_inteligencia_territorial`). São antigos (11–14/jun) e presumidamente já aplicados. **Não tocar** (regra: não editar migration aplicada). Recomendação futura: renomear apenas se comprovadamente não aplicados.

## 3. Por que a view 034 foi invalidada
`tse_votacao_secao` (migration 002) **não tem coluna de cargo**. A view agregava todos os cargos juntos → share/volume/ranking inválidos (mistura Presidente, Governador, Dep. Federal, Vereador…). Não basta avisar numa coluna; o dado fica errado. Substituída pela 036, que **exige `cd_cargo` validado**.

## 4. Sequência atual (031→036)
| Nº | Arquivo | Aplicada local | Aplicada Supabase | Observação |
|---|---|---|---|---|
| 031 | model_versioning | não | não | aguarda aprovação |
| 032 | backtest_tables | não | não | aguarda aprovação |
| 033 | freeze_v0 | não | não | aguarda aprovação |
| 034 | honest_empty_state | ? (Antigravity) | ? | confirmar com Antigravity |
| 035 | prepare_electoral_office_dimension | não | não | **D0 — aplicar primeiro** |
| 036 | director_territorial_electoral_view | não | não | **⛔ só após D0 aprovada** |

> Checksum/estado real de aplicação no Supabase deve ser confirmado pelo Antigravity (tenho só o filesystem; sem acesso ao histórico `supabase_migrations`).

## 5. Recomendação
Adotar verificação automática de numeração duplicada no CI (`ls | sed | uniq -d`) para impedir colisões futuras.
