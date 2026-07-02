#!/usr/bin/env python3
"""Importa agregado TSE por municipio, cargo e partido para o Supabase.

A fonte SQLite local possui duplicacao conhecida. O SELECT DISTINCT neutraliza a
duplicacao antes da soma. A gravacao usa staging e upsert transacional.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import sqlite3
import sys
import uuid
from pathlib import Path

try:
    import psycopg2
    from psycopg2.extras import execute_values
except ImportError:
    sys.exit("Instale psycopg2-binary antes de executar o importador.")


CARGO_MAP = {
    "Deputado Federal": 6,
    "Deputado Estadual": 7,
    "Vereador": 13,
}


def load_env(path: Path) -> None:
    if not path.exists():
        return
    for raw_line in path.read_text(encoding="utf-8-sig").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


def read_aggregate(sqlite_path: Path, uf: str, year: int, office: str) -> list[tuple]:
    connection = sqlite3.connect(f"file:{sqlite_path}?mode=ro&immutable=1", uri=True)
    try:
        return connection.execute(
            """
            SELECT
              cd_municipio,
              MAX(nm_municipio) AS nm_municipio,
              COALESCE(NULLIF(TRIM(sg_partido), ''), 'SEM_PARTIDO') AS sg_partido,
              SUM(qt_votos) AS qt_votos
            FROM (
              SELECT DISTINCT
                cd_municipio, nm_municipio, nr_zona, sq_candidato, sg_partido, qt_votos
              FROM votacao_secao
              WHERE sg_uf = ?
                AND ano_eleicao = ?
                AND ds_cargo = ?
                AND cd_municipio IS NOT NULL
                AND sq_candidato IS NOT NULL
                AND qt_votos >= 0
            ) deduplicado
            GROUP BY cd_municipio, COALESCE(NULLIF(TRIM(sg_partido), ''), 'SEM_PARTIDO')
            ORDER BY cd_municipio, sg_partido
            """,
            (uf, year, office),
        ).fetchall()
    finally:
        connection.close()


def checksum(rows: list[tuple], uf: str, year: int, office: str) -> str:
    digest = hashlib.sha256()
    digest.update(f"{uf}|{year}|{office}\n".encode())
    for row in rows:
        digest.update(("|".join(str(value) for value in row) + "\n").encode("utf-8"))
    return digest.hexdigest()


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--sqlite", required=True)
    parser.add_argument("--uf", required=True)
    parser.add_argument("--ano", type=int, required=True)
    parser.add_argument("--cargo", choices=sorted(CARGO_MAP), required=True)
    parser.add_argument("--env-file", default="scripts/.env")
    parser.add_argument("--commit", action="store_true")
    args = parser.parse_args()

    sqlite_path = Path(args.sqlite).resolve()
    load_env(Path(args.env_file).resolve())
    rows = read_aggregate(sqlite_path, args.uf.upper(), args.ano, args.cargo)
    dataset_checksum = checksum(rows, args.uf.upper(), args.ano, args.cargo)
    total_votes = sum(int(row[3]) for row in rows)
    municipalities = len({row[0] for row in rows})

    print(
        json.dumps(
            {
                "uf": args.uf.upper(),
                "ano": args.ano,
                "cargo": args.cargo,
                "linhas_agregadas": len(rows),
                "municipios": municipalities,
                "soma_votos": total_votes,
                "checksum": dataset_checksum,
                "modo": "commit" if args.commit else "dry-run",
            },
            ensure_ascii=False,
        )
    )

    if not rows:
        print("Nenhuma linha valida encontrada na fonte.", file=sys.stderr)
        return 2
    if not args.commit:
        return 0

    database_url = os.environ.get("RADAR_DB_URL")
    if not database_url or "oshiovjmopuyrxzborli" not in database_url:
        print("RADAR_DB_URL ausente ou aponta para outro projeto.", file=sys.stderr)
        return 3

    run_id = str(uuid.uuid4())
    source_file = (
        f"sqlite_dedup:{sqlite_path.name}:{args.uf.upper()}:{args.ano}:{args.cargo}"
    )
    payload = [
        (
            args.ano,
            args.uf.upper(),
            municipality_code,
            municipality_name,
            CARGO_MAP[args.cargo],
            args.cargo,
            party,
            votes,
            "TSE - Repositorio de Dados Eleitorais",
            source_file,
            dataset_checksum,
            "validado",
            run_id,
        )
        for municipality_code, municipality_name, party, votes in rows
    ]

    connection = psycopg2.connect(database_url, sslmode="require", connect_timeout=30)
    try:
        with connection:
            with connection.cursor() as cursor:
                cursor.execute(
                    """
                    INSERT INTO etl_runs (
                      id, fonte, ano_eleicao, sg_uf, cargo_alvo, linhas_lidas,
                      status, arquivo_origem, checksum
                    ) VALUES (%s, %s, %s, %s, %s, %s, 'running', %s, %s)
                    """,
                    (
                        run_id,
                        "tse_municipio_partido",
                        args.ano,
                        args.uf.upper(),
                        args.cargo,
                        len(rows),
                        source_file,
                        dataset_checksum,
                    ),
                )
                execute_values(
                    cursor,
                    """
                    INSERT INTO tse_resultado_municipio_partido (
                      ano_eleicao, sg_uf, cd_municipio, nm_municipio,
                      cd_cargo, ds_cargo, sg_partido, qt_votos, fonte,
                      fonte_arquivo, checksum_recorte, status_dados, etl_run_id
                    ) VALUES %s
                    ON CONFLICT (ano_eleicao, sg_uf, cd_municipio, cd_cargo, sg_partido)
                    DO UPDATE SET
                      nm_municipio = EXCLUDED.nm_municipio,
                      ds_cargo = EXCLUDED.ds_cargo,
                      qt_votos = EXCLUDED.qt_votos,
                      fonte = EXCLUDED.fonte,
                      fonte_arquivo = EXCLUDED.fonte_arquivo,
                      checksum_recorte = EXCLUDED.checksum_recorte,
                      status_dados = EXCLUDED.status_dados,
                      etl_run_id = EXCLUDED.etl_run_id,
                      importado_em = NOW()
                    """,
                    payload,
                    page_size=1000,
                )
                cursor.execute(
                    """
                    UPDATE etl_runs
                    SET linhas_inseridas = %s, status = 'success', finalizado_em = NOW()
                    WHERE id = %s
                    """,
                    (len(rows), run_id),
                )
        print(json.dumps({"ok": True, "run_id": run_id, "upserts": len(rows)}))
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
