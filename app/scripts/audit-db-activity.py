#!/usr/bin/env python3
"""Lista apenas atividade operacional do Postgres, sem credenciais ou dados pessoais."""

from __future__ import annotations

import json
import os
import sys
from pathlib import Path

try:
    import psycopg2
except ImportError:
    sys.exit("Instale psycopg2-binary antes de executar a auditoria.")


def load_env(path: Path) -> None:
    if not path.exists():
        return
    for raw_line in path.read_text(encoding="utf-8-sig").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


load_env(Path("scripts/.env"))
database_url = os.environ.get("RADAR_DB_URL")
if not database_url or "oshiovjmopuyrxzborli" not in database_url:
    sys.exit("RADAR_DB_URL ausente ou aponta para outro projeto.")

connection = psycopg2.connect(database_url, sslmode="require", connect_timeout=30)
try:
    with connection.cursor() as cursor:
        cursor.execute(
            """
            SELECT
              pid,
              usename,
              application_name,
              state,
              wait_event_type,
              wait_event,
              EXTRACT(EPOCH FROM (NOW() - query_start))::INTEGER AS segundos,
              LEFT(REGEXP_REPLACE(query, '\\s+', ' ', 'g'), 220) AS query
            FROM pg_stat_activity
            WHERE datname = current_database()
              AND pid <> pg_backend_pid()
              AND state <> 'idle'
            ORDER BY query_start
            """
        )
        rows = cursor.fetchall()
        columns = [description.name for description in cursor.description]
        print(json.dumps([dict(zip(columns, row)) for row in rows], indent=2, default=str))
finally:
    connection.close()
