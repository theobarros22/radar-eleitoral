#!/usr/bin/env python3
"""Aplica uma migracao SQL idempotente no projeto Radar configurado localmente."""

from __future__ import annotations

import argparse
import os
import sys
from pathlib import Path

try:
    import psycopg2
except ImportError:
    sys.exit("Instale psycopg2-binary antes de aplicar migracoes.")


def load_env(path: Path) -> None:
    if not path.exists():
        return
    for raw_line in path.read_text(encoding="utf-8-sig").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


parser = argparse.ArgumentParser()
parser.add_argument("migration")
parser.add_argument("--env-file", default="scripts/.env")
args = parser.parse_args()

load_env(Path(args.env_file).resolve())
database_url = os.environ.get("RADAR_DB_URL")
if not database_url or "oshiovjmopuyrxzborli" not in database_url:
    sys.exit("RADAR_DB_URL ausente ou aponta para outro projeto.")

migration_path = Path(args.migration).resolve()
sql = migration_path.read_text(encoding="utf-8")
connection = psycopg2.connect(database_url, sslmode="require", connect_timeout=30)
try:
    with connection:
        with connection.cursor() as cursor:
            cursor.execute("SET statement_timeout = 0")
            cursor.execute(sql)
    print(f"Migracao aplicada: {migration_path.name}")
finally:
    connection.close()
