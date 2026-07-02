"""
Gera arquivos SQL com INSERT em batches de 2000 linhas.
Para execução via SQL Editor do Supabase.
"""
import csv
import os

INPUT = r"D:\PROJETO RADAR ELEITORAL\votacao_zona_sp_agregado.csv"
OUTPUT_DIR = r"D:\PROJETO RADAR ELEITORAL\sql_batches"
BATCH_SIZE = 2000

os.makedirs(OUTPUT_DIR, exist_ok=True)

def escape_sql(s):
    return s.replace("'", "''")

with open(INPUT, "r", encoding="utf-8") as f:
    reader = csv.DictReader(f)
    rows = list(reader)

print(f"Total registros: {len(rows)}")

batch_num = 0
for i in range(0, len(rows), BATCH_SIZE):
    batch = rows[i:i + BATCH_SIZE]
    batch_num += 1

    values_list = []
    for r in batch:
        val = (
            f"({r['cd_municipio']}, "
            f"'{escape_sql(r['nm_municipio'])}', "
            f"{r['nr_zona']}, "
            f"{r['nr_turno']}, "
            f"{r['cd_cargo']}, "
            f"'{escape_sql(r['ds_cargo'])}', "
            f"{r['nr_partido']}, "
            f"'{escape_sql(r['sg_partido'])}', "
            f"'{escape_sql(r['nm_partido'])}', "
            f"{r['total_votos']}, "
            f"{r['total_candidatos']}, "
            f"'{r['sg_uf']}', "
            f"2022)"
        )
        values_list.append(val)

    sql = (
        "INSERT INTO tse_votacao_zona "
        "(cd_municipio, nm_municipio, nr_zona, nr_turno, cd_cargo, ds_cargo, "
        "nr_partido, sg_partido, nm_partido, total_votos, total_candidatos, sg_uf, ano_eleicao) "
        "VALUES\n" + ",\n".join(values_list) + ";\n"
    )

    filename = os.path.join(OUTPUT_DIR, f"batch_{batch_num:03d}.sql")
    with open(filename, "w", encoding="utf-8") as out:
        out.write(sql)

print(f"Gerados {batch_num} arquivos em {OUTPUT_DIR}")
print(f"Batch size: {BATCH_SIZE}")
