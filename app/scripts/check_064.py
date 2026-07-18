import sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
import psycopg2
from radar_secrets import RADAR_DB_URL

conn = psycopg2.connect(RADAR_DB_URL)
with conn.cursor() as cur:
    cur.execute("""SELECT column_name FROM information_schema.columns
                   WHERE table_name='tse_votos_zona_candidato' ORDER BY ordinal_position""")
    print("cols:", [r[0] for r in cur.fetchall()])
    try:
        cur.execute("SELECT sg_uf, cd_cargo, count(*) FROM tse_votos_zona_candidato GROUP BY 1,2 ORDER BY 1,2")
        for r in cur.fetchall(): print(r)
    except Exception as e:
        print("agg err:", e)
    conn.rollback()
    cur.execute("""SELECT modelo_versao, count(*) FROM scores_territoriais
                   WHERE campanha_id='520f0a6e-98e2-4f15-bcd2-f474736bd9eb' GROUP BY 1""")
    print("scores:", cur.fetchall())
conn.close()
