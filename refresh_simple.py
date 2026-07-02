from radar_secrets import RADAR_DB_PASSWORD
import psycopg2, time
c = psycopg2.connect(host="db.oshiovjmopuyrxzborli.supabase.co", port=5432, dbname="postgres", user="postgres", password=RADAR_DB_PASSWORD, connect_timeout=60)
c.autocommit = True
cur = c.cursor()
with open("C:\\temp\\refresh_result.txt", "w") as f:
    f.write("connected\n")
    cur.execute("DROP INDEX IF EXISTS idx_mv_resumo")
    f.write("index dropped\n")
    f.flush()
    t0 = time.time()
    cur.execute("REFRESH MATERIALIZED VIEW mv_resumo_municipio")
    f.write(f"refreshed in {time.time()-t0:.1f}s\n")
    f.flush()
    cur.execute("CREATE UNIQUE INDEX idx_mv_resumo ON mv_resumo_municipio(sg_uf, cd_municipio, ano_eleicao)")
    f.write("index created\n")
    cur.execute("SELECT COUNT(*) FROM mv_resumo_municipio")
    f.write(f"count: {cur.fetchone()[0]}\n")
    f.write("DONE\n")
c.close()
