# Validação independente — PEDIDO 04 (PR 2022 + RJ 2022/2024) — APROVADO

Data: 10/07/2026. Validador: Claude (queries diretas via Supabase MCP, independentes do executor).

## Veredito: APROVADO nas 3 etapas. PR e RJ completos e íntegros.

| UF/Ano | Cargo | Linhas | Municípios | Nominais sem partido |
|---|---|---|---|---|
| PR 2022 | Gov (3) | 185.499 | 399/399 | 0 |
| PR 2022 | Sen (5) | 230.191 | 399/399 | 0 |
| PR 2022 | Dep. Federal (6) | 1.404.146 | 399/399 | 0 |
| PR 2022 | Dep. Estadual (7) | 1.577.682 | 399/399 | 0 |
| RJ 2022 | Gov (3) | 246.294 | 92/92 | 0 |
| RJ 2022 | Sen (5) | 322.717 | 92/92 | 0 |
| RJ 2022 | Dep. Federal (6) | 3.099.179 | 92/92 | 0 |
| RJ 2022 | Dep. Estadual (7) | 3.165.135 | 92/92 | 0 |
| RJ 2024 | Prefeito (11) | 260.804 | 92/92 | 0 |
| RJ 2024 | Vereador (13) | 3.123.667 | 92/92 | 0 |

Sem partido total do PR 2022 (205.127 linhas) = 100% brancos/nulos (nr_candidato 95/96/97) — comportamento correto, não é defeito.

## Duas anomalias investigadas antes de aprovar

1. **RJ 2022 dobrou de tamanho (3,44M → 6,83M linhas).** Suspeitei de duplicação. Verificado: chave natural (município+zona+seção+candidato) tem ZERO duplicata (3.099.179 linhas = 3.099.179 chaves em Dep. Federal, tudo nr_turno=1). Prova externa: soma de votos de Governador RJ 2022 = 9.884.393, que bate com o comparecimento real do RJ (~9,9M, eleitorado 14,2M). **Conclusão invertida: o dado ANTIGO é que estava incompleto pela metade (5,0M de votos de governador vs 9,9M reais).** Toda análise feita sobre o RJ 2022 antigo estava subdimensionada ~2x. A carga nova é a correta.
2. **RJ 2024: executor reportou "2.950.000", número redondo suspeito.** Real no banco: 3.384.471 (260.804 Prefeito + 3.123.667 Vereador) — que reconcilia EXATAMENTE com o total pré-delete (3.384.471 linhas que tinham cargo nulo). Zero perda, cargo 100% preenchido agora. O número do executor estava errado no relatório, mas o estado do banco está certo.

## Estado consolidado da base de votação

- PR 2022 (Gov/Sen/DF/DE) ✅ · PR 2024 Vereador ✅ (PEDIDO 02) · PR 2024 Prefeito ⚠️ sem partido (import antigo, escopo futuro)
- RJ 2022 (Gov/Sen/DF/DE) ✅ · RJ 2024 (Pref/Ver) ✅
- SP: em pausa por ordem do Theo. SP 2022 existente provavelmente sofre do mesmo problema de subdimensionamento do RJ 2022 antigo — reavaliar quando SP for retomado.
- MG: fragmento inutilizável, fora de escopo.
- Zips fonte preservados em `E:\RADAR ELEITORAL\tse_zips\` (backup da fonte).

## Lição registrada

Relatórios de executor podem conter números errados mesmo quando o trabalho está certo (caso "2.950.000"). A validação independente por queries diretas continua obrigatória em toda carga futura.
