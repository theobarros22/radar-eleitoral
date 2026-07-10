import psycopg2
from radar_secrets import RADAR_DB_URL

conn = psycopg2.connect(RADAR_DB_URL)
cur = conn.cursor()
print('Iniciando deleção do escopo PR 2024 Vereador...')
cur.execute("DELETE FROM tse_votacao_secao WHERE sg_uf='PR' AND ano_eleicao=2024 AND cd_cargo=13;")
print(f'Deletadas {cur.rowcount} linhas.')
conn.commit()
cur.close()
conn.close()
