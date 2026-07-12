# PEDIDO 04 (v2) — PR 2022 (deputados) + RJ 2022/2024 reimport

Autorizado pelo Theo em 10/07/2026. Executor: Antigravity ou Codex.
Validador independente de cada etapa: Claude (via Supabase MCP). Nenhuma etapa libera a próxima sem validação.
SP: EM PAUSA — proibido tocar em SP até PR e RJ estarem completos e validados.

Script de votação: `app/scripts/importar_carga_pesada.py` v2 (COPY + mapa de partido + reconexão).
PROIBIDO usar `importar_tse.py` (gerou cargo nulo) e `importar_estados_tse.py` sem o ajuste da Fase 0B (URLs 2024 hardcoded).

## Regras inegociáveis (mesmas do PEDIDO 02)
- Lotes 50.000 / sleep 3s / commit por lote / resume por count(*) / nunca truncar.
- VACUUM ANALYZE UMA vez, só ao final de TODA a carga.
- Timeout persistente no menor lote = parar e alertar. Nunca retry infinito.
- PROIBIDO alterar views/funções/grants/policies (incluindo as da sala master — `platform_admin_master_access`).
- Uma etapa por vez, nunca em paralelo.

## FASE 0A — Download local primeiro (decisão do Theo: separar rede de banco)

Baixar TODOS os arquivos pra `D:\PROJETO RADAR ELEITORAL\dados\tse_zips\` ANTES de qualquer carga:
- `votacao_secao_2022_PR.zip`
- `votacao_secao_2022_RJ.zip`
- `votacao_secao_2024_RJ.zip`
- `consulta_cand_2022.zip` (necessário pra Fase 0B)
(base: https://cdn.tse.jus.br/estatistica/sead/odsele/{votacao_secao|consulta_cand}/)

Conferir: zip abre, CSV da UF existe dentro, tamanho > 10MB. Guardar os zips = backup da fonte.
Ajustar o script de carga pra ler do arquivo local (ou colocar os zips onde o script espera) — a carga NÃO deve depender do TSE online.

## FASE 0B — PRÉ-REQUISITO CRÍTICO: candidatos PR/2022

Constatado no banco em 10/07: `tse_candidatos` NÃO tem nenhuma linha PR/2022 (só RJ/2022, PR/2024, RJ/2024).
Sem isso o mapa `sq/nr_candidato→sg_partido` fica vazio e o PR 2022 sobe inteiro SEM PARTIDO (mesmo defeito do RJ).

Carregar candidatos PR/2022 a partir do `consulta_cand_2022.zip` local (arquivo `consulta_cand_2022_PR.csv`, Latin-1, `;`).
Validação de saída: `SELECT count(*) FROM tse_candidatos WHERE sg_uf='PR' AND ano_eleicao=2022` > 0, com `sg_partido` e `nr_candidato` preenchidos.
Referência de ordem de grandeza: RJ/2022 tem 2.785 candidatos — PR/2022 deve ficar na mesma ordem (federais+estaduais+majoritários).

## ETAPA 1 — PR 2022 (carga nova, só INSERT, zero risco)

    python app/scripts/importar_carga_pesada.py --ufs PR --anos 2022

Validação (Claude): cargos 6 e 7 presentes, 399/399 municípios, sem_partido ~0 nos votos nominais, reconciliação de totais com o CSV local.

## ETAPA 2 — RJ 2022 (delete escopado + reimport; hoje 100% sem partido)

1. Delete em lotes via ctid (NUNCA LIMIT+OFFSET):
   `DELETE FROM tse_votacao_secao WHERE ctid IN (SELECT ctid FROM tse_votacao_secao WHERE sg_uf='RJ' AND ano_eleicao=2022 LIMIT 50000)` — loop até rowcount 0.
2. `python app/scripts/importar_carga_pesada.py --ufs RJ --anos 2022`
3. Validação (Claude): 92/92 municípios, cargos 3/5/6/7, sem_partido ~0 nos nominais. Referência anterior: Gov 124.023 / Sen 162.446 / DF 1.556.962 / DE 1.593.183 linhas.

## ETAPA 3 — RJ 2024 (delete total do recorte + reimport; hoje 3.384.471 linhas com cd_cargo NULO)

1. Delete em lotes via ctid: `WHERE sg_uf='RJ' AND ano_eleicao=2024` (está todo quebrado).
2. `python app/scripts/importar_carga_pesada.py --ufs RJ --anos 2024`
3. Validação (Claude): 92/92 municípios, Prefeito (11) + Vereador (13) com cd_cargo preenchido, sem_partido ~0 nos nominais.

## Encerramento
- VACUUM ANALYZE tse_votacao_secao (uma única vez).
- Reportar contagens finais por UF/ano/cargo pro Claude fazer a dupla checagem final.
- Só então discutir retomada de SP.
