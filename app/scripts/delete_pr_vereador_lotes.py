import psycopg2
import time
from radar_secrets import RADAR_DB_URL

conn = psycopg2.connect(RADAR_DB_URL)
conn.autocommit = False

with conn.cursor() as cur:
    cur.execute("SET statement_timeout = '30min';")
conn.commit()

deleted_total = 0
print("Iniciando deleção em lotes de 50.000...")
while True:
    with conn.cursor() as cur:
        # Deleção segura usando LIMIT no subselect (via ctid) para não estourar o IO
        cur.execute("""
            DELETE FROM tse_votacao_secao 
            WHERE ctid IN (
                SELECT ctid FROM tse_votacao_secao 
                WHERE sg_uf='PR' AND ano_eleicao=2024 AND cd_cargo=13 
                LIMIT 50000
            )
        """)
        batch_deleted = cur.rowcount
        conn.commit()
        deleted_total += batch_deleted
        
        print(f"Deletados {batch_deleted} registros neste lote. Total acumulado: {deleted_total}")
        
        if batch_deleted == 0:
            break
            
        time.sleep(3)

print("Deleção concluída com sucesso.")
conn.close()
