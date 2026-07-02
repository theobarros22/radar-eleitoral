# DIRECTOR_TERRITORIAL_DATA_READINESS — Prontidão de dados

**Data:** 2026-06-26 · **Gate:** o Diretor Territorial só liga quando este checklist passar.

## 1. Estratégia: reimportar, não adivinhar (regra D0 §4)
A fonte canônica tem cargo; a produção não. Logo:
1. Aplicar migration 035 (colunas de cargo + dim + staging).
2. **Reimportar** SP 2022 (Dep. Federal) e SP 2024 (Vereador) carregando `cd_cargo`/`ds_cargo`/`arquivo_origem`/`etl_run_id`, marcando as linhas novas `status_cargo='validado'`.
3. Linhas legadas (sem cargo) permanecem `cargo_desconhecido` e **fora** de qualquer análise por cargo.
4. Nenhum backfill por inferência. Cargo só de fonte comprovável (arquivo TSE / metadado / ETL run).

## 2. Recorte controlado (não carregar tudo)
- Prioridade 1: SP 2022 Dep. Federal · SP 2024 Vereador.
- Prioridade 2 (teste same-office): SP 2018 Dep. Federal · SP 2022 Dep. Federal (2018 ainda não está na fonte; baixar).
- Demais estados: **fora** desta etapa.

## 3. Checklist de prontidão (gate de aprovação)
- [ ] 035 aplicada (staging→prod, SQL aprovado).
- [ ] SP 2022 Dep. Federal reimportado com cargo (`status_cargo='validado'`).
- [ ] SP 2024 Vereador reimportado com cargo.
- [ ] Queries de qualidade (ELECTORAL_OFFICE_DATA_QUALITY_REPORT §1–2) repetidas **no Supabase** com mesmos números.
- [ ] Zero linhas relevantes com cargo nulo/`cargo_desconhecido` no recorte-alvo.
- [ ] Sem mistura: `Deputado Federal` 2022 sem outros cargos; `Vereador` 2024 sem Prefeito.
- [ ] 036 aplicada e retornando linhas só com cargo validado.
- [ ] `etl_rejected_rows` revisado (o que foi rejeitado e por quê).

## 4. Só então
Ligar a ordem da Edge Function (contrato já preparado, sem deploy):
`dados canônicos por cargo → view 036 → função determinística de ranking → DataCoverage → intenção → planner → edge → narrador → frontend → testes → captura`.

## 5. Estado atual (honesto)
- Fonte: pronta (SP 2022 DF + 2024 Vereador, limpos).
- Produção Supabase: **não pronta** (sem cargo). Bloqueia o Diretor Territorial.
- Dimensão digital municipal: **não conectada** (bloqueia quadrantes e "internet").
- Capacidade operacional: **não cadastrada** (bloqueia recomendação presencial fechada).

## 6. Divisão
- **Claude (feito):** migrations 035/036, dimensão de cargo, docs, contrato da edge, estado amigável, correção do ETL (validação/cargo).
- **Antigravity (pendente):** aplicar 035, reimportar os 2 recortes com cargo, rodar queries de qualidade no Supabase, preencher resultados, então liberar 036.


## 7. Status D1 (2026-06-26)
Execução ao vivo BLOQUEADA por credencial/rede (ver D1_OFFICE_DATA_HOMOLOGATION). Scripts e migrations prontos; aguarda Antigravity aplicar 035, reimportar com cargo, rodar paridade e só então 036.
