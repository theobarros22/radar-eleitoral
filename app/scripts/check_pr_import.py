import psycopg2
from radar_secrets import RADAR_DB_URL

conn = psycopg2.connect(RADAR_DB_URL)
with conn.cursor() as cur:
    cur.execute("SELECT count(*) FROM tse_votacao_secao WHERE sg_uf='PR' AND ano_eleicao=2024 AND cd_cargo=13")
    total = cur.fetchone()[0]
    
    cur.execute("SELECT count(*) FROM tse_votacao_secao WHERE sg_uf='PR' AND ano_eleicao=2024 AND cd_cargo=13 AND (sg_partido IS NULL OR sg_partido='')")
    sem_partido = cur.fetchone()[0]
    
    print(f"Total PR 2024 Vereador: {total}")
    print(f"Total sem partido (Null/Empty): {sem_partido}")
