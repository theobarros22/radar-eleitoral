"""Aplica uma migration SQL local de forma transacional no Supabase.

Uso: python apply_sql_migration.py <arquivo.sql>
Credenciais sao lidas de scripts/.env e nunca impressas.
"""

from __future__ import annotations

import sys
from pathlib import Path

import psycopg


SCRIPT_DIR = Path(__file__).resolve().parent
MIGRATIONS_DIR = SCRIPT_DIR.parent / "supabase" / "migrations"


def read_env(path: Path) -> dict[str, str]:
    raw = path.read_bytes()
    for encoding in ("utf-8-sig", "utf-16", "latin-1"):
        try:
            text = raw.decode(encoding)
            break
        except UnicodeDecodeError:
            continue
    else:
        raise RuntimeError("Nao foi possivel ler o arquivo de ambiente")

    values: dict[str, str] = {}
    for line in text.splitlines():
        clean = line.strip()
        if not clean or clean.startswith("#") or "=" not in clean:
            continue
        key, value = clean.split("=", 1)
        values[key.strip()] = value.strip().strip('"').strip("'")
    return values


def main() -> int:
    if len(sys.argv) != 2:
        print("Uso: apply_sql_migration.py <arquivo.sql>")
        return 2

    migration = (MIGRATIONS_DIR / Path(sys.argv[1]).name).resolve()
    if migration.parent != MIGRATIONS_DIR.resolve() or not migration.exists():
        raise RuntimeError("Migration invalida ou fora da pasta permitida")

    env = read_env(SCRIPT_DIR / ".env")
    db_url = env.get("RADAR_DB_URL")
    if not db_url:
        raise RuntimeError("RADAR_DB_URL nao configurada")

    sql = migration.read_text(encoding="utf-8")
    with psycopg.connect(db_url, connect_timeout=20) as connection:
        with connection.transaction():
            with connection.cursor() as cursor:
                cursor.execute(sql, prepare=False)
        with connection.cursor() as cursor:
            cursor.execute("select current_database(), current_user")
            database, user = cursor.fetchone()

    print(f"APLICADA: {migration.name}")
    print(f"BANCO: {database} | USUARIO: {user}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
