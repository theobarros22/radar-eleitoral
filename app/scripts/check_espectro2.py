import sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
import psycopg2
from radar_secrets import RADAR_DB_URL

conn = psycopg2.connect(RADAR_DB_URL)
with conn.cursor() as cur:
    cur.execute("set statement_timeout='120s'")
    cur.execute("SELECT sg_uf, count(*), count(indice), round(avg(indice)::numeric,2) FROM vw_indice_ideologico_municipio GROUP BY 1")
    print("mun por UF (total, com_indice, media):", cur.fetchall())
    cur.execute("""SELECT v.cd_municipio, mc.nm_municipio, v.indice, v.classificacao, v.total_votos
                   FROM vw_indice_ideologico_municipio v
                   LEFT JOIN municipios_correspondencia mc ON mc.cd_municipio_tse = v.cd_municipio AND mc.sg_uf=v.sg_uf
                   WHERE v.sg_uf='RJ' ORDER BY v.indice LIMIT 5""")
    print("RJ top esquerda:", cur.fetchall())
    # lat/lon coverage RJ via correspondencia -> ibge
    cur.execute("""SELECT count(*), count(im.latitude)
                   FROM municipios_correspondencia mc
                   JOIN ibge_municipios im ON im.cd_municipio_ibge = mc.cd_municipio_ibge
                   WHERE mc.sg_uf='RJ'""")
    print("RJ correspondencia com lat/lon:", cur.fetchone())
    # tempo da view
    import time
    t0=time.time()
    cur.execute("SELECT count(*) FROM vw_indice_ideologico_municipio WHERE sg_uf='RJ'")
    print("count RJ:", cur.fetchone(), f"{time.time()-t0:.2f}s")
conn.close()
