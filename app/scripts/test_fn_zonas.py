import sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
import psycopg2
from radar_secrets import RADAR_DB_URL

conn = psycopg2.connect(RADAR_DB_URL)
with conn.cursor() as cur:
    cur.execute("set statement_timeout='120s'")
    try:
        cur.execute("SELECT count(*) FROM fn_zonas_com_votacao('RJ','DEPUTADO FEDERAL','7744')")
        print("zonas fn:", cur.fetchone())
    except Exception as e:
        print("fn err:", e)
        conn.rollback()
    cur.execute("""SELECT prosrc ~ 'v_cd_cargo' FROM pg_proc WHERE proname='fn_zonas_com_votacao'""")
    print("fn tem cd_cargo?:", cur.fetchall())
    cur.execute("SELECT count(*) FROM tse_votos_zona_candidato WHERE sg_uf='RJ' AND cd_cargo=6")
    print("agg RJ cargo6:", cur.fetchone())
conn.close()
