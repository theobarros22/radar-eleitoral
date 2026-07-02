from radar_secrets import RADAR_DB_PASSWORD
import psycopg2, time, traceback
try:
    c = psycopg2.connect(
        host="db.oshiovjmopuyrxzborli.supabase.co",
        port=5432, dbname="postgres", user="postgres",
        password=RADAR_DB_PASSWORD, connect_timeout=30,
        options="-c statement_timeout=120000"
    )
    c.autocommit = True
    cur = c.cursor()
    t0 = time.time()
    print("Refreshing mv_perfil_zona...")
    cur.execute("REFRESH MATERIALIZED VIEW mv_perfil_zona")
    cur.execute("SELECT COUNT(*) FROM mv_perfil_zona")
    print(f"  {cur.fetchone()[0]:,} registros ({time.time()-t0:.1f}s)")

    print("Refreshing mv_resumo_municipio...")
    t0 = time.time()
    cur.execute("REFRESH MATERIALIZED VIEW mv_resumo_municipio")
    cur.execute("SELECT COUNT(*) FROM mv_resumo_municipio")
    print(f"  {cur.fetchone()[0]:,} registros ({time.time()-t0:.1f}s)")

    c.close()
    print("DONE")
except Exception as e:
    traceback.print_exc()
