"""Migra apenas tse_votacao_secao em partes."""
from radar_secrets import RADAR_DB_PASSWORD
import psycopg2
import csv
import io
import os
import glob
import time

CSV_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "migration_csvs")

conn = psycopg2.connect(
    host="db.oshiovjmopuyrxzborli.supabase.co",
    port=5432, dbname="postgres", user="postgres",
    password=RADAR_DB_PASSWORD, connect_timeout=30
)
conn.autocommit = False
cur = conn.cursor()
print("Conectado!")

# Verificar se ja tem dados
cur.execute("SELECT COUNT(*) FROM tse_votacao_secao")
existing = cur.fetchone()[0]
print(f"Registros existentes: {existing:,}")

if existing > 0:
    print("Limpando tabela...")
    for year in [2022, 2024]:
        try:
            cur.execute(f"TRUNCATE tse_votacao_{year}")
            conn.commit()
            print(f"  TRUNCATE tse_votacao_{year} OK")
        except Exception as e:
            conn.rollback()
            print(f"  tse_votacao_{year}: {e}")

columns = [
    "ano_eleicao", "nr_turno", "sg_uf", "cd_municipio",
    "nr_zona", "nr_secao", "nr_candidato", "nm_candidato",
    "sg_partido", "qt_votos"
]

parts = sorted(
    glob.glob(os.path.join(CSV_DIR, "tse_votacao_secao_part*.csv")),
    key=lambda x: int(os.path.basename(x).split("part")[1].split(".")[0])
)

total = 0
t0 = time.time()

for csv_path in parts:
    fname = os.path.basename(csv_path)

    with open(csv_path, "r", encoding="utf-8") as f:
        reader = csv.reader(f)
        next(reader)  # skip header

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
        copy_sql = f"COPY tse_votacao_secao ({', '.join(columns)}) FROM STDIN WITH (FORMAT text, NULL '\\N')"
        cur.copy_expert(copy_sql, buf)
        conn.commit()

    total += count
    elapsed = time.time() - t0
    print(f"  {fname}: +{count:,} (total: {total:,}, {elapsed:.1f}s, {total/elapsed:,.0f} rows/s)")

elapsed = time.time() - t0
print(f"\nTOTAL: {total:,} registros em {elapsed:.1f}s ({elapsed/60:.1f} min)")

# Validar
cur.execute("SELECT COUNT(*) FROM tse_votacao_secao")
final = cur.fetchone()[0]
print(f"Contagem final no banco: {final:,}")
print("OK!" if final == 6727878 else f"DIFERENCA: esperado 6,727,878")

conn.close()
