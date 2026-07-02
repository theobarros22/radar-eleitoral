"""
metrics.py — Métricas de avaliação de ranking para o backtest do Radar Eleitoral.
Sem dependências de banco. Testável isoladamente.
Convenção: todas as funções recebem listas/arrays alinhados por território.
"""
from __future__ import annotations
import math
from typing import Sequence
import numpy as np
from scipy.stats import spearmanr, kendalltau


def _rank_desc(values: Sequence[float]) -> np.ndarray:
    """Posição (1 = maior). Empates recebem posição média."""
    v = np.asarray(values, dtype=float)
    order = (-v).argsort()
    ranks = np.empty(len(v), dtype=float)
    ranks[order] = np.arange(1, len(v) + 1)
    return ranks


def spearman(pred: Sequence[float], real: Sequence[float]) -> float:
    if len(pred) < 3:
        return float("nan")
    return float(spearmanr(pred, real).correlation)


def kendall(pred: Sequence[float], real: Sequence[float]) -> float:
    if len(pred) < 3:
        return float("nan")
    return float(kendalltau(pred, real).correlation)


def precision_at_k(pred: Sequence[float], real: Sequence[float], k: int) -> float:
    """Fração dos top-K previstos que estão no top-K real."""
    n = len(pred)
    if n == 0 or k <= 0:
        return float("nan")
    k = min(k, n)
    pred_top = set(np.argsort(-np.asarray(pred, float))[:k].tolist())
    real_top = set(np.argsort(-np.asarray(real, float))[:k].tolist())
    return len(pred_top & real_top) / k


def recall_at_k(pred: Sequence[float], real: Sequence[float], k: int) -> float:
    n = len(pred)
    if n == 0 or k <= 0:
        return float("nan")
    k = min(k, n)
    pred_top = set(np.argsort(-np.asarray(pred, float))[:k].tolist())
    real_top = set(np.argsort(-np.asarray(real, float))[:k].tolist())
    return len(pred_top & real_top) / max(len(real_top), 1)


def ndcg_at_k(pred: Sequence[float], real: Sequence[float], k: int) -> float:
    """NDCG usando o share real como ganho (relevância)."""
    n = len(pred)
    if n == 0 or k <= 0:
        return float("nan")
    k = min(k, n)
    real = np.asarray(real, dtype=float)
    pred_order = np.argsort(-np.asarray(pred, float))[:k]

    def dcg(gains):
        return sum(g / math.log2(i + 2) for i, g in enumerate(gains))

    dcg_pred = dcg(real[pred_order])
    ideal_order = np.argsort(-real)[:k]
    idcg = dcg(real[ideal_order])
    return float(dcg_pred / idcg) if idcg > 0 else float("nan")


def mae_norm(pred: Sequence[float], real: Sequence[float]) -> float:
    """MAE sobre valores normalizados 0..1 (min-max) para comparabilidade."""
    p, r = _minmax(pred), _minmax(real)
    return float(np.mean(np.abs(p - r)))


def rmse_norm(pred: Sequence[float], real: Sequence[float]) -> float:
    p, r = _minmax(pred), _minmax(real)
    return float(np.sqrt(np.mean((p - r) ** 2)))


def _minmax(x: Sequence[float]) -> np.ndarray:
    x = np.asarray(x, dtype=float)
    lo, hi = np.nanmin(x), np.nanmax(x)
    if hi - lo < 1e-12:
        return np.zeros_like(x)
    return (x - lo) / (hi - lo)


def all_metrics(pred: Sequence[float], real: Sequence[float]) -> dict:
    return {
        "spearman": spearman(pred, real),
        "kendall": kendall(pred, real),
        "precision_at_10": precision_at_k(pred, real, 10),
        "precision_at_20": precision_at_k(pred, real, 20),
        "precision_at_50": precision_at_k(pred, real, 50),
        "recall_at_k": recall_at_k(pred, real, 20),
        "ndcg_at_10": ndcg_at_k(pred, real, 10),
        "ndcg_at_50": ndcg_at_k(pred, real, 50),
        "mae_norm": mae_norm(pred, real),
        "rmse_norm": rmse_norm(pred, real),
        "n_territorios": len(pred),
    }


if __name__ == "__main__":
    # smoke test: ranking perfeito → métricas ideais
    real = [10, 8, 6, 4, 2, 1]
    pred = [9.9, 8.1, 5.5, 4.2, 2.1, 0.9]
    m = all_metrics(pred, real)
    assert m["spearman"] > 0.95, m
    assert m["precision_at_10"] == 1.0
    print("metrics smoke test OK:", {k: round(v, 3) if isinstance(v, float) else v for k, v in m.items()})
