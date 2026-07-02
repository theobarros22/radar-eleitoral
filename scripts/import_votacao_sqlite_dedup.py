"""
Loader INTERINO: SQLite (deduplicado) -> Supabase, COM CARGO.
Radar Eleitoral | Etapa D1.

Usado porque os CSVs fatiados nao tem cd_cargo e nao ha arquivos originais do TSE com cargo.
A SQLite tem ds_cargo mas NAO tem nr_turno/nr_secao/nr_votavel (so sq_candidato). Valido
apenas para cargos PROPORCIONAIS de turno unico (Dep. Federal, Vereador), comprovados com
duplicacao limpa 2x (ver SQLITE_DUPLICATION_AUDIT.md). nr_turno fixado em 1.

- Deduplica a fonte (SELECT DISTINCT por municipio,zona,sq_candidato,partido,qt_votos): neutraliza a 2x.
- Idempotente: staging + INSERT WHERE NOT EXISTS (chave: ano,uf,cd_cargo,municipio,zona,sq_candidato). 2a execucao = 0.
- Sem TRUNCATE/DELETE. Nunca imprime credenciais.

USO:
  export RADAR_DB_URL no ambiente (nunca em chat)
  python import_votacao_sqlite_dedup.py --sqlite radar_eleitoral.db --uf SP --ano 2022 \
         --cargo "Deputado Federal" --office-code 6                # dry-run
  python import_votacao_sqlite_dedup.py ... --office-code 6 --commit
"""
from __future__ import annotations

import argparse
import json
import logging
import os
import sqlite3
import sys
import uuid
from pathlib import Path
from typing import Dict, List, Optional, Tuple

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(levelname)s - %(message)s")
log = logging.getLogger("loader_sqlite")

PROPORCIONAIS = {6: "Deputado Federal", 13: "Vereador", 7: "Deputado Estadual", 5: "Senador"}

COLS = ["ano_eleicao", "nr_turno", "sg_uf", "cd_municipio", "nr_zona",
        "sq_candidato", "sg_partido", "qt_votos",
        "cd_cargo", "ds_cargo", "arquivo_origem", "etl_run_id", "status_cargo"]
KEY = ["ano_eleicao", "sg_uf", "cd_cargo", "cd_municipio", "nr_zona", "sq_candidato"]


def load_env(env_file: Optional[Path]) -> None:
    try:
        from dotenv import load_dotenv
    except ImportError:
        return
    target = env_file or (Path(__file__).resolve().parent / ".env")
    if target.exists():
        load_dotenv(target)


def read_dedup(sqlite_path: Path, uf: str, ano: int, cargo: str) -> List[tuple]:
    con = sqlite3.connect(f"file:{sqlite_path}?mode=ro&immutable=1", uri=True)
    try:
        rows = con.execute(
            "SELECT DISTINCT cd_municipio, nr_zona, sq_candidato, sg_partido, qt_votos "
            "FROM votacao_secao WHERE sg_uf=? AND ano_eleicao=? AND ds_cargo=? "
            "AND cd_municipio IS NOT NULL AND sq_candidato IS NOT NULL",
            (uf, ano, cargo)).fetchall()
    finally:
        con.close()
    return rows


def main() -> int:
    ap = argparse.ArgumentParser(description="Loader interino SQLite-dedup -> Supabase (cargo-aware)")
    ap.add_argument("--sqlite", required=True)
    ap.add_argument("--uf", required=True)
    ap.add_argument("--ano", type=int, required=True)
    ap.add_argument("--cargo", required=True)
    ap.add_argument("--office-code", type=int, required=True)
    ap.add_argument("--batch-size", type=int, default=10000)
    ap.add_argument("--env-file", default=None)
    ap.add_argument("--commit", action="store_true")
    args = ap.parse_args()

    if args.office_code not in PROPORCIONAIS:
        log.error("Loader interino so suporta cargos proporcionais de turno unico: %s", PROPORCIONAIS)
        return 2
    if PROPORCIONAIS[args.office_code] != args.cargo:
        log.error("office-code %s nao corresponde a '%s'.", args.office_code, args.cargo)
        return 2

    load_env(Path(args.env_file) if args.env_file else None)
    db = Path(args.sqlite)
    if not db.exists():
        log.error("SQLite nao encontrado: %s", db)
        return 2

    rows = read_dedup(db, args.uf, args.ano, args.cargo)
    soma = sum(int(r[4] or 0) for r in rows)
    municipios = len({r[0] for r in rows})
    run_id = str(uuid.uuid4())
    origem = f"sqlite_dedup:{db.name}:{args.uf}:{args.ano}:{args.cargo}"
    log.info("dedup: linhas=%s municipios=%s soma_votos=%s", len(rows), municipios, soma)

    if not args.commit:
        log.info("[dry-run] nada gravado. Use --commit para carregar (idempotente).")
        return 0

    url = os.environ.get("RADAR_DB_URL")
    if not url:
        log.error("RADAR_DB_URL ausente.")
        return 3
    if "oshiovjmopuyrxzborli" not in url:
        log.error("Projeto na connection string difere do esperado. Abortando.")
        return 4

    import psycopg2
    payload: List[tuple] = [
        (args.ano, 1, args.uf, mun, zona, sqc, part, votos,
         args.office_code, args.cargo, origem, run_id, "validado")
        for (mun, zona, sqc, part, votos) in rows
    ]
    conn = psycopg2.connect(url, sslmode="require", connect_timeout=30)
    try:
        conn.autocommit = False
        with conn.cursor() as cur:
            cur.execute(
                "INSERT INTO etl_runs (id, fonte, ano_eleicao, sg_uf, cargo_alvo, linhas_lidas, "
                "status, arquivo_origem) VALUES (%s,'sqlite_dedup',%s,%s,%s,%s,'running',%s)",
                (run_id, args.ano, args.uf, args.cargo, len(rows), origem))
            cur.execute("CREATE TEMP TABLE stg_v (LIKE tse_votacao_secao INCLUDING DEFAULTS) "
                        "ON COMMIT DROP")
            ins = f"INSERT INTO stg_v ({','.join(COLS)}) VALUES ({','.join(['%s']*len(COLS))})"
            buf: List[tuple] = []
            for row in payload:
                buf.append(row)
                if len(buf) >= args.batch_size:
                    cur.executemany(ins, buf); buf.clear()
            if buf:
                cur.executemany(ins, buf)
            on = " AND ".join(f"(t.{k} IS NOT DISTINCT FROM s.{k})" for k in KEY)
            cur.execute(
                f"INSERT INTO tse_votacao_secao ({','.join(COLS)}) "
                f"SELECT {','.join('s.'+c for c in COLS)} FROM stg_v s "
                f"WHERE NOT EXISTS (SELECT 1 FROM tse_votacao_secao t "
                f"WHERE {on} AND t.status_cargo='validado')")
            inserted = cur.rowcount
            cur.execute("UPDATE etl_runs SET linhas_inseridas=%s, status='success', "
                        "finalizado_em=NOW() WHERE id=%s", (inserted, run_id))
        conn.commit()
        log.info("commit: inseridas=%s ignoradas=%s run_id=%s", inserted, len(payload) - inserted, run_id)
        log.info("Reexecute: deve inserir 0 (idempotencia).")
    except Exception as exc:
        conn.rollback()
        log.error("rollback por erro: %s", type(exc).__name__)
        raise
    finally:
        conn.close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
