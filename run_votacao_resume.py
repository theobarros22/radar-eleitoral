"""Continua migração tse_votacao_secao de onde parou (parts 6-13 = dados 2024)."""
from radar_secrets import RADAR_DB_PASSWORD
import psycopg2
import csv
import io
import os
import glob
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

    # Verificar estado atual
    cur.execute("SELECT COUNT(*) FROM tse_votacao_secao")
    existing = cur.fetchone()[0]
    print(f"Registros existentes: {existing:,}")

    cur.execute("SELECT ano_eleicao, COUNT(*) FROM tse_votacao_secao GROUP BY ano_eleicao ORDER BY ano_eleicao")
    for r in cur.fetchall():
        print(f"  Ano {r[0]}: {r[1]:,}")

    columns = "ano_eleicao, nr_turno, sg_uf, cd_municipio, nr_zona, nr_secao, nr_candidato, nm_candidato, sg_partido, qt_votos"

    # Encontrar qual part continuar
    # 3M registros = parts 0-5 (500K cada). Continuar de part 6.
    start_part = existing // 500000
    print(f"\nContinuando da part {start_part}...")

    parts = sorted(
        glob.glob(os.path.join(CSV_DIR, "tse_votacao_secao_part*.csv")),
        key=lambda x: int(os.path.basename(x).split("part")[1].split(".")[0])
    )

    total = existing
    t0 = time.time()

    for csv_path in parts:
        part_num = int(os.path.basename(csv_path).split("part")[1].split(".")[0])
        if part_num < start_part:
            continue

        fname = os.path.basename(csv_path)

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
            copy_sql = f"COPY tse_votacao_secao ({columns}) FROM STDIN WITH (FORMAT text, NULL '\\N')"
            cur.copy_expert(copy_sql, buf)
            conn.commit()

        total += count
        elapsed = time.time() - t0
        rate = total / elapsed if elapsed > 0 else 0
        print(f"  {fname}: +{count:,} (total: {total:,}, {elapsed:.0f}s)")

    elapsed = time.time() - t0
    print(f"\nTOTAL FINAL: {total:,} em {elapsed:.0f}s")

    cur.execute("SELECT COUNT(*) FROM tse_votacao_secao")
    final = cur.fetchone()[0]
    status = "OK!" if final == 6727878 else f"DIFF: {final:,} vs 6,727,878"
    print(f"Contagem no banco: {final:,} - {status}")

    conn.close()

except Exception as e:
    traceback.print_exc()
