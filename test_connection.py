from radar_secrets import RADAR_DB_PASSWORD
import psycopg2
import sys
import traceback

try:
    conn = psycopg2.connect(
        host="db.oshiovjmopuyrxzborli.supabase.co",
        port=5432,
        dbname="postgres",
        user="postgres",
        password=RADAR_DB_PASSWORD,
        connect_timeout=30
    )
    conn.autocommit = False
    cur = conn.cursor()
    print("Conectado!")

    # Verificar tabelas TSE
    cur.execute("SELECT table_name FROM information_schema.tables WHERE table_schema='public' AND table_name LIKE 'tse_%%' ORDER BY table_name")
    tables = [r[0] for r in cur.fetchall()]
    print(f"Tabelas TSE: {tables}")

    for t in tables:
        cur.execute(f"SELECT COUNT(*) FROM {t}")
        print(f"  {t}: {cur.fetchone()[0]:,}")

    # Verificar MVs
    cur.execute("SELECT matviewname FROM pg_matviews WHERE schemaname='public' ORDER BY matviewname")
    mvs = [r[0] for r in cur.fetchall()]
    print(f"Materialized views: {mvs}")

    conn.close()
    print("\nConexao OK - pronto para migrar!")

except Exception as e:
    traceback.print_exc()
    sys.exit(1)
