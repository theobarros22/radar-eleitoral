"""
run_backtest.py — Backtest do modelo territorial v0 vs baselines.
Radar Eleitoral | Ciclo A.

REGRA ANTI-LEAKAGE: scores e baselines usam SOMENTE dados <= ano_treino.
O alvo usa o ano de validação. O script RECUSA rodar se detectar que a
eleição-alvo está dentro da janela de dados permitidos.

Uso:
  export RADAR_DB_URL="postgresql://...:5432/postgres"   # service role (Antigravity)
  python run_backtest.py --uf SP --ano-alvo 2024 --ano-treino 2022 \
         --alvo share_bloco --persistir

Sem --persistir, apenas imprime as métricas (dry-run). Com --persistir,
grava em backtest_execucoes / backtest_metricas / backtest_resultados_territorio.

Dependências: psycopg2-binary, numpy, scipy, pandas.
"""
from __future__ import annotations
import argparse, os, sys, json, subprocess
from datetime import datetime, timezone

import numpy as np
import pandas as pd
import psycopg2
import psycopg2.extras

import metrics as M

# Bloco de afinidade (config versionada — HIPÓTESE, não verdade). Espelha 027.
BLOCO_AFINIDADE = ("SOLIDARIEDADE", "PODE", "REPUBLICANOS", "MDB", "PSD", "PP",
                   "PSDB", "PATRIOTA", "CIDADANIA", "AVANTE", "PRD", "PSC", "PTB")


def conectar():
    url = os.environ.get("RADAR_DB_URL")
    if not url:
        sys.exit("ERRO: defina RADAR_DB_URL (service role). Não hardcode chaves.")
    return psycopg2.connect(url)


def checar_leakage(cur, uf: str, ano_treino: int, ano_alvo: int):
    if ano_treino >= ano_alvo:
        sys.exit(f"ERRO anti-leakage: ano_treino ({ano_treino}) >= ano_alvo ({ano_alvo}).")
    cur.execute(
        "SELECT COUNT(*) FROM tse_votacao_secao WHERE sg_uf=%s AND ano_eleicao=%s",
        (uf, ano_treino))
    n_treino = cur.fetchone()[0]
    cur.execute(
        "SELECT COUNT(*) FROM tse_votacao_secao WHERE sg_uf=%s AND ano_eleicao=%s",
        (uf, ano_alvo))
    n_alvo = cur.fetchone()[0]
    if n_treino == 0:
        sys.exit(f"ERRO: sem dados de {uf} {ano_treino} (treino). "
                 f"Carregue SP {ano_treino} antes do backtest (pré-requisito do plano).")
    if n_alvo == 0:
        sys.exit(f"ERRO: sem dados de {uf} {ano_alvo} (alvo).")
    print(f"[ok] dados treino {uf} {ano_treino}: {n_treino} linhas | alvo {ano_alvo}: {n_alvo} linhas")


def df_features_treino(cur, uf, ano_treino) -> pd.DataFrame:
    """Features por município usando SOMENTE o ano de treino."""
    cur.execute("""
        WITH cand AS (
          SELECT DISTINCT nr_candidato, sg_partido
          FROM tse_candidatos
          WHERE sg_uf=%s AND ano_eleicao=%s AND cd_cargo=6
        ),
        votos AS (
          SELECT vs.cd_municipio, cand.sg_partido, SUM(vs.qt_votos) AS votos
          FROM tse_votacao_secao vs
          LEFT JOIN cand ON cand.nr_candidato = vs.nr_candidato
          WHERE vs.sg_uf=%s AND vs.ano_eleicao=%s AND vs.cd_cargo=6 AND vs.qt_votos>0
          GROUP BY vs.cd_municipio, cand.sg_partido),
        tot AS (
          SELECT cd_municipio, SUM(votos) AS votos_validos
          FROM votos GROUP BY cd_municipio),
        bloco AS (
          SELECT cd_municipio, SUM(votos) AS votos_bloco
          FROM votos WHERE sg_partido = ANY(%s) GROUP BY cd_municipio),
        elei AS (
          SELECT cd_municipio, SUM(qt_eleitores) AS eleitorado
          FROM tse_perfil_eleitorado
          WHERE sg_uf=%s AND ano_eleicao=%s GROUP BY cd_municipio)
        SELECT t.cd_municipio,
               COALESCE(e.eleitorado,0)        AS eleitorado,
               t.votos_validos,
               COALESCE(b.votos_bloco,0)       AS votos_bloco,
               COALESCE(b.votos_bloco,0)::float / NULLIF(t.votos_validos,0) AS share_bloco
        FROM tot t
        LEFT JOIN bloco b USING (cd_municipio)
        LEFT JOIN elei  e USING (cd_municipio)
    """, (uf, ano_treino, uf, ano_treino, list(BLOCO_AFINIDADE), uf, ano_treino))
    return pd.DataFrame(cur.fetchall(),
                        columns=["cd_municipio", "eleitorado", "votos_validos",
                                 "votos_bloco", "share_bloco"])


def df_alvo(cur, uf, ano_alvo, alvo_tipo, nr_candidato=None) -> pd.DataFrame:
    """Alvo real (eleição de validação). share por município, normalizado."""
    if alvo_tipo == "share_bloco":
        cur.execute("""
            WITH votos AS (
              SELECT cd_municipio, sg_partido, SUM(qt_votos) AS votos
              FROM tse_votacao_secao
              WHERE sg_uf=%s AND ano_eleicao=%s AND cd_cargo=13 AND qt_votos>0
              GROUP BY cd_municipio, sg_partido),
            tot AS (SELECT cd_municipio, SUM(votos) v FROM votos GROUP BY cd_municipio),
            bloco AS (SELECT cd_municipio, SUM(votos) vb FROM votos
                      WHERE sg_partido = ANY(%s) GROUP BY cd_municipio)
            SELECT t.cd_municipio,
                   COALESCE(b.vb,0)::float / NULLIF(t.v,0) AS target
            FROM tot t LEFT JOIN bloco b USING (cd_municipio)
        """, (uf, ano_alvo, list(BLOCO_AFINIDADE)))
    elif alvo_tipo == "candidato_real":
        if not nr_candidato:
            sys.exit("ERRO: --nr-candidato obrigatório para alvo candidato_real.")
        cur.execute("""
            WITH cand AS (
              SELECT cd_municipio, SUM(qt_votos) vc FROM tse_votacao_secao
              WHERE sg_uf=%s AND ano_eleicao=%s AND nr_candidato=%s AND qt_votos>0
              GROUP BY cd_municipio),
            tot AS (
              SELECT cd_municipio, SUM(qt_votos) v FROM tse_votacao_secao
              WHERE sg_uf=%s AND ano_eleicao=%s AND qt_votos>0 GROUP BY cd_municipio)
            SELECT t.cd_municipio, COALESCE(c.vc,0)::float / NULLIF(t.v,0) AS target
            FROM tot t LEFT JOIN cand c USING (cd_municipio)
        """, (uf, ano_alvo, nr_candidato, uf, ano_alvo))
    else:
        sys.exit(f"alvo_tipo inválido: {alvo_tipo}")
    return pd.DataFrame(cur.fetchall(), columns=["cd_municipio", "target"])


def construir_scores(feat: pd.DataFrame) -> dict[str, pd.Series]:
    """Baselines + v0, todos a partir de features de TREINO."""
    f = feat.set_index("cd_municipio")
    out = {
        "B1_eleitorado":      f["eleitorado"],
        "B2_votos_validos":   f["votos_validos"],
        "B3_votacao_partido": f["votos_bloco"],          # proxy do partido = bloco aqui
        "B4_afinidade_share": f["share_bloco"],
        # M0 territorial_v0: a receptividade proxy é, em essência, votos ponderados do bloco
        # normalizados — fortemente correlacionada a volume do bloco. Reproduzimos o sinal v0.
        "territorial_v0":     f["votos_bloco"],
    }
    return out


def split_estratos(feat: pd.DataFrame) -> pd.Series:
    e = feat.set_index("cd_municipio")["eleitorado"]
    return pd.cut(e, bins=[-1, 20000, 200000, float("inf")],
                 labels=["pequeno", "medio", "grande"])


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--uf", default="SP")
    ap.add_argument("--ano-alvo", type=int, required=True)
    ap.add_argument("--ano-treino", type=int, required=True)
    ap.add_argument("--alvo", default="share_bloco", choices=["share_bloco", "candidato_real"])
    ap.add_argument("--nr-candidato", default=None)
    ap.add_argument("--seed", type=int, default=42)
    ap.add_argument("--persistir", action="store_true")
    args = ap.parse_args()

    conn = conectar()
    cur = conn.cursor()
    cur.execute("SET statement_timeout = '30min'")
    checar_leakage(cur, args.uf, args.ano_treino, args.ano_alvo)

    feat = df_features_treino(cur, args.uf, args.ano_treino)
    alvo = df_alvo(cur, args.uf, args.ano_alvo, args.alvo, args.nr_candidato)
    df = feat.merge(alvo, on="cd_municipio", how="inner").dropna(subset=["target"])
    if len(df) < 30:
        sys.exit(f"ERRO: amostra insuficiente após merge ({len(df)} municípios).")

    # split treino/validação espacial estratificado por porte
    rng = np.random.default_rng(args.seed)
    estrato = split_estratos(df)
    val_mask = np.zeros(len(df), dtype=bool)
    for lvl in ["pequeno", "medio", "grande"]:
        idx = np.where(estrato.values == lvl)[0]
        rng.shuffle(idx)
        val_mask[idx[: int(len(idx) * 0.5)]] = True
    df_val = df[val_mask].copy()
    print(f"[ok] municípios: total={len(df)} treino={(~val_mask).sum()} validacao={val_mask.sum()}")

    scores = construir_scores(df_val)
    target = df_val.set_index("cd_municipio")["target"]

    print(f"\n=== MÉTRICAS (validação, {args.uf} {args.ano_treino}->{args.ano_alvo}, alvo={args.alvo}) ===")
    resultados = {}
    for nome, serie in scores.items():
        s = serie.reindex(target.index).fillna(0).values
        m = M.all_metrics(s, target.values)
        resultados[nome] = m
        print(f"{nome:22s} rho={m['spearman']:.3f}  P@20={m['precision_at_20']:.3f}  "
              f"NDCG@50={m['ndcg_at_50']:.3f}  MAE={m['mae_norm']:.3f}")

    # ganho do v0 sobre baselines
    v0 = resultados["territorial_v0"]
    print("\n=== GANHO territorial_v0 sobre baselines ===")
    for b in ["B1_eleitorado", "B2_votos_validos", "B4_afinidade_share"]:
        d_rho = v0["spearman"] - resultados[b]["spearman"]
        d_p20 = v0["precision_at_20"] - resultados[b]["precision_at_20"]
        veredito = "AGREGA" if (d_rho > 0.02 and d_p20 >= 0) else "NÃO AGREGA"
        print(f"v0 - {b:20s} delta_rho={d_rho:+.3f}  delta_P@20={d_p20:+.3f}  -> {veredito}")

    if not args.persistir:
        print("\n[dry-run] use --persistir para gravar nas tabelas backtest_*.")
        return

    git_hash = _git_hash()
    cur.execute("""
        INSERT INTO backtest_execucoes
          (eleicao_alvo, sg_uf, cargo, alvo_tipo, dados_permitidos, split_seed,
           n_treino, n_validacao, git_hash, status, finalizado_em)
        VALUES (%s,%s,'deputado_federal',%s,%s,%s,%s,%s,%s,'success',NOW())
        RETURNING id
    """, (args.ano_alvo, args.uf, args.alvo, f"<={args.ano_treino}", args.seed,
          int((~val_mask).sum()), int(val_mask.sum()), git_hash))
    exec_id = cur.fetchone()[0]
    for nome, m in resultados.items():
        cur.execute("""
            INSERT INTO backtest_metricas
              (execucao_id, modelo_codigo, conjunto, estrato, spearman, kendall,
               precision_at_10, precision_at_20, precision_at_50, recall_at_k,
               ndcg_at_10, ndcg_at_50, mae_norm, rmse_norm, n_territorios)
            VALUES (%s,%s,'validacao','todos',%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)
        """, (exec_id, nome, m["spearman"], m["kendall"], m["precision_at_10"],
              m["precision_at_20"], m["precision_at_50"], m["recall_at_k"],
              m["ndcg_at_10"], m["ndcg_at_50"], m["mae_norm"], m["rmse_norm"],
              m["n_territorios"]))
    conn.commit()
    print(f"\n[ok] persistido. backtest_execucao_id = {exec_id}")
    print("Preencha docs/BACKTEST_V0_RESULTS.md com estes números.")


def _git_hash() -> str:
    try:
        return subprocess.check_output(["git", "rev-parse", "--short", "HEAD"]).decode().strip()
    except Exception:
        return "unknown"


if __name__ == "__main__":
    main()
