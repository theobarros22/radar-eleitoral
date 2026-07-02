#!/usr/bin/env python3
"""
D1 — Paridade SQLite × Supabase por município (regra D1 §12).
Compara votos por município entre a fonte canônica (SQLite) e a carga no Supabase,
para um recorte (UF, ano, cargo). Tolerância inteira = 0.

NÃO aprova se os totais coincidirem mas houver divergências municipais compensadas.

USO:
  export RADAR_DB_URL="postgresql://...:5432/postgres"
  python d1_parity.py --sqlite radar_eleitoral.db --uf SP --ano 2022 --cargo "Deputado Federal" --cd-cargo 6
  python d1_parity.py --sqlite radar_eleitoral.db --uf SP --ano 2024 --cargo "Vereador" --cd-cargo 13
"""
from __future__ import annotations
import argparse, csv, json, os, sqlite3, sys
try:
    import psycopg2
except ImportError:
    sys.exit("instale psycopg2-binary")


def sqlite_por_municipio(path, uf, ano, cargo):
    # DEDUP: a fonte está 2x duplicada (ver D0_D1_STATIC_REVIEW). Deduplica por
    # (município, zona, sq_candidato) ANTES de somar, senão o total vem dobrado.
    c = sqlite3.connect(f"file:{path}?mode=ro&immutable=1", uri=True)
    rows = c.execute("""
        SELECT cd_municipio, MAX(nm_municipio), SUM(qt_votos) FROM (
            SELECT DISTINCT cd_municipio, nm_municipio, nr_zona, sq_candidato, qt_votos
            FROM votacao_secao
            WHERE sg_uf=? AND ano_eleicao=? AND ds_cargo=? AND cd_municipio IS NOT NULL
        ) GROUP BY cd_municipio""", (uf, ano, cargo)).fetchall()
    c.close()
    return {r[0]: {"nome": r[1], "votos": r[2]} for r in rows}


def supabase_por_municipio(uf, ano, cd_cargo):
    url = os.environ.get("RADAR_DB_URL")
    if not url:
        sys.exit("ERRO: defina RADAR_DB_URL (local, fora do Git).")
    pg = psycopg2.connect(url); cur = pg.cursor()
    cur.execute("""SELECT cd_municipio, SUM(qt_votos)
        FROM tse_votacao_secao
        WHERE sg_uf=%s AND ano_eleicao=%s AND cd_cargo=%s AND status_cargo='validado'
        GROUP BY cd_municipio""", (uf, ano, cd_cargo))
    d = {r[0]: r[1] for r in cur.fetchall()}
    pg.close()
    return d


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--sqlite", required=True)
    ap.add_argument("--uf", required=True)
    ap.add_argument("--ano", type=int, required=True)
    ap.add_argument("--cargo", required=True)
    ap.add_argument("--cd-cargo", type=int, required=True)
    args = ap.parse_args()

    sq = sqlite_por_municipio(args.sqlite, args.uf, args.ano, args.cargo)
    sb = supabase_por_municipio(args.uf, args.ano, args.cd_cargo)

    artifacts = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "artifacts", "d1")
    os.makedirs(artifacts, exist_ok=True)
    tag = f"{args.uf.lower()}_{args.ano}_{'df' if args.cd_cargo==6 else 'vereador' if args.cd_cargo==13 else args.cd_cargo}"
    out_csv = os.path.join(artifacts, f"parity_{tag}.csv")

    all_ids = sorted(set(sq) | set(sb))
    n_match = n_mismatch = n_miss_sq = n_miss_sb = 0
    with open(out_csv, "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["ano","cargo","municipio_id","municipio_nome","sqlite_votos",
                    "supabase_votos","diferenca_absoluta","diferenca_relativa","status"])
        for mid in all_ids:
            s = sq.get(mid); b = sb.get(mid)
            sv = s["votos"] if s else None
            nome = s["nome"] if s else ""
            if s is None: status, diff = "MISSING_SQLITE", None
            elif b is None: status, diff = "MISSING_SUPABASE", None
            else:
                diff = b - sv
                status = "MATCH" if diff == 0 else "MISMATCH"
            rel = (diff / sv) if (diff is not None and sv) else None
            w.writerow([args.ano, args.cargo, mid, nome, sv, b, diff, rel, status])
            n_match += status == "MATCH"; n_mismatch += status == "MISMATCH"
            n_miss_sq += status == "MISSING_SQLITE"; n_miss_sb += status == "MISSING_SUPABASE"

    tot_sq = sum(v["votos"] for v in sq.values())
    tot_sb = sum(sb.values())
    ok = (n_mismatch == 0 and n_miss_sq == 0 and n_miss_sb == 0 and tot_sq == tot_sb)
    veredito = "PARIDADE_OK" if ok else "DIVERGENCIA"
    summary = {
        "uf": args.uf, "ano": args.ano, "cargo": args.cargo,
        "municipios_sqlite": len(sq), "municipios_supabase": len(sb),
        "total_sqlite": tot_sq, "total_supabase": tot_sb,
        "match": n_match, "mismatch": n_mismatch,
        "missing_sqlite": n_miss_sq, "missing_supabase": n_miss_sb,
        "tolerancia_inteira": 0, "veredito": veredito,
    }
    summary_path = os.path.join(artifacts, f"parity_summary_{tag}.json")
    with open(summary_path, "w", encoding="utf-8") as fh:
        json.dump(summary, fh, indent=2, ensure_ascii=False)
    print(json.dumps(summary, indent=2, ensure_ascii=False))
    if veredito != "PARIDADE_OK":
        print("\n⚠️ NÃO APROVAR: há divergência municipal ou de total. Diagnosticar antes de seguir.")
        sys.exit(2)


if __name__ == "__main__":
    main()
