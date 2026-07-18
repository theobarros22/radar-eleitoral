import sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
import psycopg2
from radar_secrets import RADAR_DB_URL
c = psycopg2.connect(RADAR_DB_URL)
cur = c.cursor()
cur.execute("SELECT count(*) FROM vw_municipio_centroide WHERE sg_uf='RJ'")
print("centroides RJ:", cur.fetchone())
cur.execute("SELECT * FROM vw_municipio_centroide WHERE sg_uf='RJ' LIMIT 3")
print(cur.fetchall())
c.close()
