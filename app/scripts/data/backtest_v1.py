# Backtest do Motor Territorial v1 (BACKTEST_PLAN.md).
#
# Pergunta que o backtest responde: o IOC calculado com dados de 2022
# teria apontado os territorios onde o bloco de fato performou em 2024?
#
# Metricas:
#   1. Spearman(IOC_2022, share_bloco_2024) por zona — capacidade preditiva.
#   2. Spearman(IOC_2022, volume_bloco_2024) por zona — pool absoluto.
#   3. Correlacao cruzada IOC x aderencia_historica — criterio de aceite da
#      spec: < 0.7 (senao o modelo colapsou numa variavel so, como o v0).
#
# Uso:
#   python backtest_v1.py --uf RJ [--cargo-base 6 --cargo-alvo 13]
#
# cargo 6 = Dep. Federal (2022) | cargo 13 = Vereador (2024)
import argparse

from db import connect

BLOCO_DEFAULT = [
    "SOLIDARIEDADE", "PODE", "PODEMOS", "REPUBLICANOS", "MDB", "PSD", "PP",
    "PSDB", "PATRIOTA", "CIDADANIA", "AVANTE", "PRD", "PSC", "PTB", "PROS",
    "AGIR", "PMB", "PMN",
]


def spearman(xs: list[float], ys: list[float]) -> float:
    """Spearman = Pearson sobre os ranks (sem scipy)."""
    def ranks(vals):
        order = sorted(range(len(vals)), key=lambda i: vals[i])
        r = [0.0] * len(vals)
        i = 0
        while i < len(order):
            j = i
            while j + 1 < len(order) and vals[order[j + 1]] == vals[order[i]]:
                j += 1
            media = (i + j) / 2 + 1
            for k in range(i, j + 1):
                r[order[k]] = media
            i = j + 1
        return r

    rx, ry = ranks(xs), ranks(ys)
    n = len(rx)
    mx, my = sum(rx) / n, sum(ry) / n
    num = sum((rx[i] - mx) * (ry[i] - my) for i in range(n))
    denx = sum((v - mx) ** 2 for v in rx) ** 0.5
    deny = sum((v - my) ** 2 for v in ry) ** 0.5
    return num / (denx * deny) if denx and deny else 0.0


def run(uf: str, cargo_base: int, cargo_alvo: int, ano_base: int, ano_alvo: int):
    conn = connect()
    cur = conn.cursor()

    print(f"--- BACKTEST v1: {uf} | IOC {ano_base} (cargo {cargo_base}) -> real {ano_alvo} (cargo {cargo_alvo}) ---")

    # IOC e insumos calculados com dados do ano base
    cur.execute(
        "SELECT cd_municipio, nr_zona, ioc, share_bloco_suavizado "
        "FROM fn_territorio_v1_zonas(%s, %s, %s, %s)",
        (uf, ano_base, cargo_base, BLOCO_DEFAULT),
    )
    base = {(m, z): (float(ioc), float(share)) for m, z, ioc, share in cur.fetchall()}
    if not base:
        raise SystemExit(
            f"fn_territorio_v1_zonas vazia para {uf}/{ano_base}/cargo {cargo_base}. "
            "Verifique migration 046 aplicada e cargo validado na importacao."
        )

    # Resultado REAL do bloco no ano alvo, por zona
    cur.execute(
        """
        SELECT b.cd_municipio, b.nr_zona,
               COALESCE(SUM(p.votos) FILTER (WHERE p.sg_partido = ANY(%s)), 0) AS volume_bloco,
               b.votos_validos
        FROM mv_base_zona_cargo b
        LEFT JOIN mv_votos_partido_zona_cargo p
          ON p.sg_uf = b.sg_uf AND p.cd_municipio = b.cd_municipio
         AND p.nr_zona = b.nr_zona AND p.ano_eleicao = b.ano_eleicao
         AND p.cd_cargo = b.cd_cargo
        WHERE b.sg_uf = %s AND b.ano_eleicao = %s AND b.cd_cargo = %s
        GROUP BY b.cd_municipio, b.nr_zona, b.votos_validos
        """,
        (BLOCO_DEFAULT, uf, ano_alvo, cargo_alvo),
    )
    real = {
        (m, z): (float(vol), float(vol) / vv if vv else 0.0)
        for m, z, vol, vv in cur.fetchall()
    }
    conn.close()

    comuns = sorted(set(base) & set(real))
    if len(comuns) < 30:
        raise SystemExit(
            f"So {len(comuns)} zonas em comum entre {ano_base} e {ano_alvo} — amostra insuficiente."
        )

    ioc = [base[k][0] for k in comuns]
    historica = [base[k][1] for k in comuns]
    vol_real = [real[k][0] for k in comuns]
    share_real = [real[k][1] for k in comuns]

    s_share = spearman(ioc, share_real)
    s_vol = spearman(ioc, vol_real)
    s_cruzada = spearman(ioc, historica)

    print(f"Zonas comparadas: {len(comuns)}")
    print(f"1. Spearman(IOC_{ano_base}, share_bloco_{ano_alvo}):  {s_share:+.3f}")
    print(f"2. Spearman(IOC_{ano_base}, volume_bloco_{ano_alvo}): {s_vol:+.3f}")
    print(f"3. Correlacao cruzada IOC x aderencia_historica:      {s_cruzada:+.3f} "
          f"({'OK < 0.7' if abs(s_cruzada) < 0.7 else 'REPROVADO >= 0.7 — modelo colapsou'})")

    aprovado = abs(s_cruzada) < 0.7
    print(f"\n[{'APROVADO' if aprovado else 'REPROVADO'}] criterio de multidimensionalidade da spec.")
    print("Nota: cargos diferentes entre base e alvo (federal vs municipal) sao uma")
    print("limitacao conhecida do par 2022->2024; documentar no relatorio.")
    return {
        "uf": uf, "zonas": len(comuns),
        "spearman_share": s_share, "spearman_volume": s_vol,
        "correlacao_cruzada": s_cruzada, "aprovado": aprovado,
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--uf", required=True)
    parser.add_argument("--cargo-base", type=int, default=6)
    parser.add_argument("--cargo-alvo", type=int, default=13)
    parser.add_argument("--ano-base", type=int, default=2022)
    parser.add_argument("--ano-alvo", type=int, default=2024)
    args = parser.parse_args()
    run(args.uf.upper(), args.cargo_base, args.cargo_alvo, args.ano_base, args.ano_alvo)
