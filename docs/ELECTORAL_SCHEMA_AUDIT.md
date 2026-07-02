# ELECTORAL_SCHEMA_AUDIT — Inventário do schema eleitoral

**Data:** 2026-06-26

## 1. `tse_votacao_secao` — produção (Supabase, migration 002)
Colunas: `id, ano_eleicao, nr_turno, sg_uf, cd_municipio, nr_zona, nr_secao, nr_candidato, nm_candidato, sg_partido, qt_votos`.
**Faltam (crítico):** `cd_cargo`, `ds_cargo`, `cd_eleicao`, `arquivo_origem`, `etl_run_id`.
Particionada por `ano_eleicao` (2022, 2024, 2026).

## 2. Fonte canônica (`radar_eleitoral.db`)
`votacao_secao` POSSUI: `ds_cargo`, `nm_municipio`, `sq_candidato`, `nr_votavel`, `nm_votavel`, `nr_partido`, `sg_partido`, `qt_votos`. Anos 2022 e 2024; UFs SP e RJ.
→ **A fonte tem cargo; a produção descartou.** Esta é a lacuna que a D0 corrige.

## 3. Demais tabelas
- `tse_perfil_eleitorado`: `ano, sg_uf, cd_municipio, nr_zona, ds_faixa_etaria, ds_genero, ds_grau_escolaridade, qt_eleitores`. (sem cargo — correto, perfil não tem cargo).
- `tse_locais_votacao`: geo + `nm_municipio` (usado p/ nomes). MG com `latitude` nula em parte; SP ok.
- `tse_candidatos`: tem `ds_cargo` na fonte; em produção (002) tem `cd_cargo, ds_cargo` — **inconsistência**: candidatos têm cargo, votação não. Outra evidência do drop em votação.

## 4. Correções (migration 035)
- `dim_cargo_eleitoral` (códigos TSE oficiais: 1 Presidente, 3 Governador, 5 Senador, 6 Dep. Federal, 7 Dep. Estadual, 8 Distrital, 11 Prefeito, 13 Vereador).
- Add colunas de cargo/eleição/origem em `tse_votacao_secao` (nullable).
- `status_cargo` legado = `cargo_desconhecido` (sem inferência).
- `etl_runs`, `etl_rejected_rows`.

## 5. Chave analítica
Usar **`cd_cargo`** (estável) como identificador; `ds_cargo` só para apresentação. A view 036 filtra `cd_cargo IS NOT NULL AND status_cargo='validado'`.

## 6. Risco residual
Enquanto a produção não for reimportada com cargo, **nenhuma análise por cargo é válida em produção**. A view 036 não retorna nada até existirem linhas com cargo validado — falha segura (vazio honesto), não dado misturado.
