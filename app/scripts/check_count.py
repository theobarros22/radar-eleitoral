import psycopg2
from radar_secrets import RADAR_DB_URL

conn = psycopg2.connect(RADAR_DB_URL)
with conn.cursor() as cur:
    cur.execute("SELECT count(*) FROM tse_votacao_secao WHERE sg_uf='PR' AND ano_eleicao=2024 AND cd_cargo=13")
    print('Remaining:', cur.fetchone()[0])
