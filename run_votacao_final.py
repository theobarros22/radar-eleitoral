"""Insere apenas parts 12 e 13 (as que faltam)."""
from radar_secrets import RADAR_DB_PASSWORD
import psycopg2
import csv
import io
import os
import time
import traceback

CSV_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "migration_csvs")

try:
    conn = psycopg2.connect(
        host="db.oshiovjmopuyrxzborli.supabase.co",
        port=5432, dbname="postgres", user="postgres",
        password=RADAR_DB_PASSWORD, connect_timeout=30
    )
    conn.autocommit = False
    cur = conn.cursor()
    print("Conectado!")

    cur.execute("SELECT COUNT(*) FROM tse_votacao_secao")
    print(f"Antes: {cur.fetchone()[0]:,}")

    columns = "ano_eleicao, nr_turno, sg_uf, cd_municipio, nr_zona, nr_secao, nr_candidato, nm_candidato, sg_partido, qt_votos"

    for part_num in [12, 13]:
        csv_path = os.path.join(CSV_DIR, f"tse_votacao_secao_part{part_num}.csv")
        print(f"\nProcessando part{part_num}...")

        with open(csv_path, "r", encoding="utf-8") as f:
            reader = csv.reader(f)
            next(reader)
            buf = io.StringIO()
            count = 0
            for row in reader:
                cleaned = []
                for val in row:
                    if val == "" or val is None:
                        cleaned.append("\\N")
                    else:
                        cleaned.append(val.replace("\\", "\\\\").replace("\t", "\\t").replace("\n", "\\n"))
                buf.write("\t".join(cleaned) + "\n")
                count += 1
            buf.seek(0)
            t0 = time.time()
            cur.copy_expert(f"COPY tse_votacao_secao ({columns}) FROM STDIN WITH (FORMAT text, NULL '\\N')", buf)
            conn.commit()
            elapsed = time.time() - t0
            print(f"  +{count:,} registros em {elapsed:.1f}s")

    cur.execute("SELECT ano_eleicao, COUNT(*) FROM tse_votacao_secao GROUP BY 1 ORDER BY 1")
    print("\nResultado final:")
    total = 0
    for r in cur.fetchall():
        print(f"  {r[0]}: {r[1]:,}")
        total += r[1]
    print(f"  TOTAL: {total:,}")
    print("OK!" if total == 6727878 else f"DIFERENCA: esperado 6,727,878")

    conn.close()

except Exception as e:
    traceback.print_exc()
