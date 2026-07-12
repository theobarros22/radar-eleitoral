import psycopg2
from radar_secrets import RADAR_DB_URL
conn = psycopg2.connect(RADAR_DB_URL)
cur = conn.cursor()
cur.execute("SELECT column_name FROM information_schema.columns WHERE table_name='tse_candidatos';")
for row in cur.fetchall():
    print(row[0])
