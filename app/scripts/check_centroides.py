import sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
import psycopg2
from radar_secrets import RADAR_DB_URL

conn = psycopg2.connect(RADAR_DB_URL)
with conn.cursor() as cur:
    cur.execute("set statement_timeout='120s'")
    cur.execute("""SELECT column_name, data_type FROM information_schema.columns
                   WHERE table_name='tse_locais_votacao' ORDER BY ordinal_position""")
    print("cols locais:", [(r[0], r[1]) for r in cur.fetchall()])
    cur.execute("""SELECT count(*), count(latitude) FROM tse_locais_votacao WHERE sg_uf='RJ'""")
    print("locais RJ (total, com_lat):", cur.fetchone())
    cur.execute("""SELECT cd_municipio, round(avg(latitude)::numeric,4), round(avg(longitude)::numeric,4), count(*)
                   FROM tse_locais_votacao WHERE sg_uf='RJ' AND latitude IS NOT NULL
                   GROUP BY 1 LIMIT 5""")
    print("centroides amostra:", cur.fetchall())
    cur.execute("""SELECT count(DISTINCT cd_municipio) FROM tse_locais_votacao
                   WHERE sg_uf='RJ' AND latitude IS NOT NULL""")
    print("municipios RJ com centroide:", cur.fetchone())
    # RLS da tabela
    cur.execute("""SELECT relrowsecurity FROM pg_class WHERE relname='tse_locais_votacao'""")
    print("rls:", cur.fetchall())
    cur.execute("""SELECT policyname, roles FROM pg_policies WHERE tablename='tse_locais_votacao'""")
    print("policies:", cur.fetchall())
conn.close()
