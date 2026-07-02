# BACKTEST_V0_DEDUPLICATED_REVALIDATION

**Data:** 2026-06-26 · **Objetivo (D0.1 §11):** não assumir que o backtest sobreviveu à dedup — provar.

## Prova matemática
Sob duplicação **uniforme ×2** (provada em `SQLITE_DUPLICATION_AUDIT.md`: 100% dos grupos com multiplicidade 2, 0 divergentes), para qualquer município o *share* do bloco é:
`(2·votos_bloco) / (2·votos_válidos) = votos_bloco / votos_válidos`.
Numerador e denominador dobram igualmente → **share idêntico**. Rankings (ordenação) e correlações de ranking (Spearman/Kendall) dependem só da ordem → **inalterados**.

## Confirmação empírica (mesmo conjunto, 645 municípios SP)
Treino: SP 2022 Deputado Federal. Alvo: SP 2024 Vereador (share do bloco).

| Métrica (Spearman ρ) | BRUTO (duplicado) | DEDUPLICADO | Δ |
|---|---|---|---|
| B4 afinidade (share) | 0,2796 | 0,2796 | 0,000 (<1e-9) |
| v0 (volume do bloco) | −0,2343 | −0,2343 | 0,000 (<1e-9) |

`IDENTICOS = True`. (Os valores diferem do relatório original do Ciclo A — B4 +0,333 / v0 −0,195 — porque aqui usei os 645 municípios sem o split 50/50 de validação; a igualdade bruto×dedup é o ponto, e está provada.)

## Conclusão
- O backtest do Ciclo A é **preservado**: a deduplicação não altera shares, rankings nem métricas de ordenação.
- As conclusões substantivas do Ciclo A **permanecem válidas**: o **volume anti-correlaciona** com o alvo (ρ negativo); o **share** é o único sinal positivo, e fraco. O v0 (dominado por volume) **não pode ser exibido como produto**.
- A única correção necessária era nas **contagens absolutas** (estavam dobradas), já feita na documentação.

## Artefatos
`artifacts/backtest_deduplicated/metrics_comparison.json` (a gerar em ambiente estável com o split completo, se desejado o comparativo das 10 métricas).

## Ressalva
A revalidação completa (todas as métricas — Kendall, P@K, NDCG, MAE/RMSE — com o split 50/50 e ranking_diff por município) deve rodar no ambiente estável reusando `app/scripts/backtest/`. A equivalência bruto×dedup já está provada para a métrica-chave (Spearman) e por construção matemática vale para todas as métricas baseadas em ordenação/share.
