import sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
import psycopg2
from radar_secrets import RADAR_DB_URL

conn = psycopg2.connect(RADAR_DB_URL)
conn.autocommit = True
with conn.cursor() as cur:
    cur.execute("SELECT column_name FROM information_schema.columns WHERE table_name='municipios_correspondencia' ORDER BY ordinal_position")
    print("cols:", [r[0] for r in cur.fetchall()])
    cur.execute("SELECT * FROM municipios_correspondencia WHERE sg_uf='RJ' AND nm_municipio ILIKE '%maric%'")
    print(cur.fetchall())

    cur.execute("SELECT cd_municipio FROM tse_locais_votacao WHERE sg_uf='RJ' AND nm_municipio ILIKE '%maric%' LIMIT 1")
    r = cur.fetchone()
    print("cd via locais_votacao:", r)
    if r:
        cd = r[0]
        cur.execute("""SELECT cd_cargo, sg_partido, sum(tot_votos) FROM tse_votos_zona_candidato
                       WHERE sg_uf='RJ' AND cd_municipio=%s GROUP BY 1,2 ORDER BY 1, 3 DESC""", (cd,))
        for row in cur.fetchall(): print(row)
conn.close()
