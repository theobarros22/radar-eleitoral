"""Aplica migration SQL transacional via psycopg2 (fallback do apply_sql_migration.py)."""
import sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
from pathlib import Path
import psycopg2
from radar_secrets import RADAR_DB_URL

MIGRATIONS_DIR = Path(__file__).resolve().parent.parent / "supabase" / "migrations"

migration = (MIGRATIONS_DIR / Path(sys.argv[1]).name).resolve()
assert migration.exists() and migration.parent == MIGRATIONS_DIR.resolve(), "migration invalida"

sql = migration.read_text(encoding="utf-8")
conn = psycopg2.connect(RADAR_DB_URL)
conn.autocommit = False
try:
    with conn.cursor() as cur:
        cur.execute("set statement_timeout = '600s'")
        cur.execute(sql)
    conn.commit()
    print(f"APLICADA: {migration.name}")
except Exception as e:
    conn.rollback()
    print(f"ROLLBACK: {e}")
    sys.exit(1)
finally:
    conn.close()
