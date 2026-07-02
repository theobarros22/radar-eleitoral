"""Refresh mv_resumo_municipio via conexao direta (sem timeout)."""
from radar_secrets import RADAR_DB_PASSWORD
import psycopg2, time, traceback, sys
sys.stdout.reconfigure(encoding='utf-8')

try:
    c = psycopg2.connect(
        host="db.oshiovjmopuyrxzborli.supabase.co",
        port=5432, dbname="postgres", user="postgres",
        password=RADAR_DB_PASSWORD, connect_timeout=60
    )
    c.autocommit = True
    cur = c.cursor()
    print("Conectado!")

    # Drop old index first
    print("Dropping old index...")
    cur.execute("DROP INDEX IF EXISTS idx_mv_resumo")

    # Refresh MV
    print("Refreshing mv_resumo_municipio (pode demorar 2-5 min)...")
    t0 = time.time()
    cur.execute("REFRESH MATERIALIZED VIEW mv_resumo_municipio")
    elapsed = time.time() - t0
    print(f"  REFRESH OK em {elapsed:.1f}s")

    # Create index
    print("Criando unique index...")
    cur.execute("CREATE UNIQUE INDEX idx_mv_resumo ON mv_resumo_municipio(sg_uf, cd_municipio, ano_eleicao)")
    print("  INDEX OK")

    # Count
    cur.execute("SELECT COUNT(*) FROM mv_resumo_municipio")
    print(f"  mv_resumo_municipio: {cur.fetchone()[0]:,} registros")

    c.close()
    print("DONE!")

except Exception as e:
    traceback.print_exc()
