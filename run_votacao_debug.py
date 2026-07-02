"""Debug: migrar apenas 1 parte da votacao."""
from radar_secrets import RADAR_DB_PASSWORD
import psycopg2
import csv
import io
import os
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

    csv_path = os.path.join(CSV_DIR, "tse_votacao_secao_part0.csv")
    print(f"Arquivo: {csv_path}")
    print(f"Existe: {os.path.exists(csv_path)}")

    # Ler primeiras 100 linhas como teste
    columns = "ano_eleicao, nr_turno, sg_uf, cd_municipio, nr_zona, nr_secao, nr_candidato, nm_candidato, sg_partido, qt_votos"

    with open(csv_path, "r", encoding="utf-8") as f:
        reader = csv.reader(f)
        header = next(reader)
        print(f"Header: {header}")

        # Mostrar primeira linha
        first = next(reader)
        print(f"Primeira linha: {first}")

    # Tentar COPY com 1000 linhas apenas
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
            if count >= 1000:
                break

        buf.seek(0)
        print(f"\nPrimeira linha do buffer: {buf.readline()[:100]}")
        buf.seek(0)

        copy_sql = f"COPY tse_votacao_secao ({columns}) FROM STDIN WITH (FORMAT text, NULL '\\N')"
        print(f"SQL: {copy_sql}")
        cur.copy_expert(copy_sql, buf)
        conn.commit()
        print(f"COPY de {count} registros OK!")

    cur.execute("SELECT COUNT(*) FROM tse_votacao_secao")
    print(f"Total no banco: {cur.fetchone()[0]:,}")

    conn.close()

except Exception as e:
    traceback.print_exc()
