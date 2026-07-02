# Backtest — Modelo Territorial

Mede a acurácia do `territorial_v0` vs baselines triviais, com holdout temporal (anti-leakage).

## Arquivos
- `metrics.py` — métricas de ranking (Spearman, Kendall, P@K, Recall@K, NDCG, MAE/RMSE). Sem dependência de banco. `python metrics.py` roda smoke test.
- `run_backtest.py` — runner: lê features de treino (≤ ano_treino), alvo real (ano_alvo), calcula baselines + v0, persiste em `backtest_*`.

## Pré-requisitos
- Migrations 031 e 032 aplicadas.
- SP 2022 carregado (senão o script recusa rodar — proteção anti-leakage).
- `RADAR_DB_URL` no ambiente (service role). **Nunca commitar.**
- `pip install --break-system-packages psycopg2-binary numpy scipy pandas`

## Rodar
```bash
python run_backtest.py --uf SP --ano-alvo 2024 --ano-treino 2022 --alvo share_bloco            # dry-run
python run_backtest.py --uf SP --ano-alvo 2024 --ano-treino 2022 --alvo share_bloco --persistir
```

## Leitura do resultado
Se `territorial_v0` não supera `B4_afinidade_share` em Spearman e P@20, o v0 não agrega sobre o ranking trivial por afinidade. Documentar em `docs/BACKTEST_V0_RESULTS.md`.

Detalhes: `docs/BACKTEST_PLAN.md`.
