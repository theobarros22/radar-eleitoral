"""
Processa TODOS os datasets TSE para SP e gera SQL de carga:
1. detalhe_votacao_munzona 2022 → tse_detalhe_zona (abstenções, brancos, nulos)
2. detalhe_votacao_munzona 2024 → tse_detalhe_zona (2024)
3. perfil_eleitorado 2022 → tse_perfil_eleitorado (demografia por zona)
4. votacao_candidato_munzona 2024 → tse_votacao_zona (2024)
"""
import csv
import json
import os
import zipfile
import sys

BASE_DIR = r"D:\PROJETO RADAR ELEITORAL"
SQL_OUT = os.path.join(BASE_DIR, "sql_batches_all")
os.makedirs(SQL_OUT, exist_ok=True)

def escape_sql(s):
    return s.replace("'", "''").replace('"', '')

def write_batches(rows, table, columns, prefix, batch_size=2000):
    """Write SQL INSERT batches to files."""
    batches = []
    for i in range(0, len(rows), batch_size):
        batch = rows[i:i+batch_size]
        values = ",\n".join(batch)
        sql = f"INSERT INTO {table} ({', '.join(columns)}) VALUES\n{values};"
        batches.append(sql)

    for i, sql in enumerate(batches, 1):
        path = os.path.join(SQL_OUT, f"{prefix}_{i:03d}.sql")
        with open(path, "w", encoding="utf-8") as f:
            f.write(sql)

    print(f"  {len(batches)} batch files written ({prefix}_001.sql ... {prefix}_{len(batches):03d}.sql)")
    return len(batches)

# ============================================================
# 1. DETALHE VOTACAO MUNZONA 2022 (SP)
# ============================================================
print("=" * 60)
print("1. DETALHE VOTACAO MUNZONA 2022 SP")
print("=" * 60)

zip_path = os.path.join(BASE_DIR, "detalhe_votacao_munzona_2022.zip")
csv_name = "detalhe_votacao_munzona_2022_SP.csv"

with zipfile.ZipFile(zip_path, 'r') as z:
    with z.open(csv_name) as f:
        reader = csv.DictReader(
            (line.decode('latin-1') for line in f),
            delimiter=';',
            quotechar='"'
        )
        detalhe_2022_rows = []
        for r in reader:
            if r.get('ST_VOTO_EM_TRANSITO', '').strip('"') == 'S':
                continue
            detalhe_2022_rows.append(r)

print(f"  Rows (excl. transit): {len(detalhe_2022_rows)}")

# Aggregate by (cd_municipio, nr_zona, nr_turno, cd_cargo) — should already be unique
detalhe_values = []
for r in detalhe_2022_rows:
    val = (
        f"({r['CD_MUNICIPIO'].strip('\"')}, "
        f"'{escape_sql(r['NM_MUNICIPIO'].strip('\"'))}', "
        f"{r['NR_ZONA'].strip('\"')}, "
        f"{r['NR_TURNO'].strip('\"')}, "
        f"{r['CD_CARGO'].strip('\"')}, "
        f"'{escape_sql(r['DS_CARGO'].strip('\"'))}', "
        f"{r['QT_APTOS'].strip('\"')}, "
        f"{r['QT_COMPARECIMENTO'].strip('\"')}, "
        f"{r['QT_ABSTENCOES'].strip('\"')}, "
        f"{r['QT_VOTOS_BRANCOS'].strip('\"')}, "
        f"{r['QT_TOTAL_VOTOS_NULOS'].strip('\"')}, "
        f"{r['QT_TOTAL_VOTOS_VALIDOS'].strip('\"')}, "
        f"{r['QT_VOTOS_NOMINAIS_VALIDOS'].strip('\"')}, "
        f"{r['QT_TOTAL_VOTOS_LEG_VALIDOS'].strip('\"')}, "
        f"{r['QT_TOTAL_VOTOS_ANULADOS'].strip('\"')}, "
        f"{r['QT_TOTAL_SECOES'].strip('\"')}, "
        f"'SP', 2022)"
    )
    detalhe_values.append(val)

detalhe_cols = [
    "cd_municipio", "nm_municipio", "nr_zona", "nr_turno",
    "cd_cargo", "ds_cargo", "qt_aptos", "qt_comparecimento",
    "qt_abstencoes", "qt_votos_brancos", "qt_votos_nulos",
    "qt_votos_validos", "qt_votos_nominais_validos",
    "qt_votos_legenda_validos", "qt_votos_anulados",
    "qt_secoes", "sg_uf", "ano_eleicao"
]
write_batches(detalhe_values, "tse_detalhe_zona", detalhe_cols, "det22")

# ============================================================
# 2. DETALHE VOTACAO MUNZONA 2024 (SP)
# ============================================================
print("\n" + "=" * 60)
print("2. DETALHE VOTACAO MUNZONA 2024 SP")
print("=" * 60)

zip_path_2024 = os.path.join(BASE_DIR, "detalhe_votacao_munzona_2024.zip")
csv_name_2024 = "detalhe_votacao_munzona_2024_SP.csv"

try:
    with zipfile.ZipFile(zip_path_2024, 'r') as z:
        # List entries to find the right file name
        sp_files = [n for n in z.namelist() if 'SP' in n and n.endswith('.csv')]
        if not sp_files:
            print("  No SP file found in 2024 zip")
            print(f"  Available: {z.namelist()[:5]}")
        else:
            csv_name_2024 = sp_files[0]
            print(f"  Using: {csv_name_2024}")
            with z.open(csv_name_2024) as f:
                reader = csv.DictReader(
                    (line.decode('latin-1') for line in f),
                    delimiter=';',
                    quotechar='"'
                )
                detalhe_2024_values = []
                for r in reader:
                    if r.get('ST_VOTO_EM_TRANSITO', '').strip('"') == 'S':
                        continue
                    val = (
                        f"({r['CD_MUNICIPIO'].strip('\"')}, "
                        f"'{escape_sql(r['NM_MUNICIPIO'].strip('\"'))}', "
                        f"{r['NR_ZONA'].strip('\"')}, "
                        f"{r['NR_TURNO'].strip('\"')}, "
                        f"{r['CD_CARGO'].strip('\"')}, "
                        f"'{escape_sql(r['DS_CARGO'].strip('\"'))}', "
                        f"{r['QT_APTOS'].strip('\"')}, "
                        f"{r['QT_COMPARECIMENTO'].strip('\"')}, "
                        f"{r['QT_ABSTENCOES'].strip('\"')}, "
                        f"{r['QT_VOTOS_BRANCOS'].strip('\"')}, "
                        f"{r['QT_TOTAL_VOTOS_NULOS'].strip('\"')}, "
                        f"{r['QT_TOTAL_VOTOS_VALIDOS'].strip('\"')}, "
                        f"{r['QT_VOTOS_NOMINAIS_VALIDOS'].strip('\"')}, "
                        f"{r['QT_TOTAL_VOTOS_LEG_VALIDOS'].strip('\"')}, "
                        f"{r['QT_TOTAL_VOTOS_ANULADOS'].strip('\"')}, "
                        f"{r['QT_TOTAL_SECOES'].strip('\"')}, "
                        f"'SP', 2024)"
                    )
                    detalhe_2024_values.append(val)
                print(f"  Rows (excl. transit): {len(detalhe_2024_values)}")
                write_batches(detalhe_2024_values, "tse_detalhe_zona", detalhe_cols, "det24")
except Exception as e:
    print(f"  ERRO: {e}")

# ============================================================
# 3. PERFIL ELEITORADO 2022 (SP)
# ============================================================
print("\n" + "=" * 60)
print("3. PERFIL ELEITORADO 2022 SP")
print("=" * 60)

zip_perfil = os.path.join(BASE_DIR, "perfil_eleitorado_2022.zip")
try:
    with zipfile.ZipFile(zip_perfil, 'r') as z:
        sp_files = [n for n in z.namelist() if 'SP' in n and n.endswith('.csv')]
        print(f"  SP files found: {sp_files[:3]}")
        if not sp_files:
            all_files = z.namelist()[:10]
            print(f"  All files: {all_files}")
        else:
            csv_perfil = sp_files[0]
            with z.open(csv_perfil) as f:
                first_line = f.readline().decode('latin-1').strip()
                print(f"  Header: {first_line[:200]}...")
                # Read headers
                f.seek(0)
                reader = csv.DictReader(
                    (line.decode('latin-1') for line in f),
                    delimiter=';',
                    quotechar='"'
                )
                # Identify relevant columns
                headers = reader.fieldnames
                print(f"  Columns ({len(headers)}): {[h.strip('\"') for h in headers]}")

                # Count rows
                count = sum(1 for _ in reader)
                print(f"  Total rows: {count}")
except Exception as e:
    print(f"  ERRO: {e}")

# ============================================================
# 4. VOTACAO CANDIDATO MUNZONA 2024 (SP)
# ============================================================
print("\n" + "=" * 60)
print("4. VOTACAO CANDIDATO MUNZONA 2024 SP")
print("=" * 60)

zip_vot24 = os.path.join(BASE_DIR, "votacao_candidato_munzona_2024.zip")
try:
    with zipfile.ZipFile(zip_vot24, 'r') as z:
        sp_files = [n for n in z.namelist() if 'SP' in n and n.endswith('.csv')]
        print(f"  SP files found: {sp_files[:3]}")
        if sp_files:
            csv_vot24 = sp_files[0]
            with z.open(csv_vot24) as f:
                reader = csv.DictReader(
                    (line.decode('latin-1') for line in f),
                    delimiter=';',
                    quotechar='"'
                )

                # Aggregate like 2022: by (cd_municipio, nr_zona, nr_turno, cd_cargo, nr_partido, sg_partido)
                from collections import defaultdict
                agg = defaultdict(lambda: {"total_votos": 0, "total_candidatos": 0, "nm_municipio": "", "ds_cargo": "", "nm_partido": ""})

                count = 0
                for r in reader:
                    if r.get('ST_VOTO_EM_TRANSITO', '').strip('"') == 'S':
                        continue
                    key = (
                        r['CD_MUNICIPIO'].strip('"'),
                        r['NR_ZONA'].strip('"'),
                        r['NR_TURNO'].strip('"'),
                        r['CD_CARGO'].strip('"'),
                        r['NR_PARTIDO'].strip('"'),
                        r['SG_PARTIDO'].strip('"'),
                    )
                    votos = int(r['QT_VOTOS_NOMINAIS'].strip('"'))
                    agg[key]["total_votos"] += votos
                    agg[key]["total_candidatos"] += 1
                    agg[key]["nm_municipio"] = r['NM_MUNICIPIO'].strip('"')
                    agg[key]["ds_cargo"] = r['DS_CARGO'].strip('"')
                    agg[key]["nm_partido"] = r['NM_PARTIDO'].strip('"')
                    count += 1

                print(f"  Raw rows: {count}")
                print(f"  Aggregated: {len(agg)}")

                # Generate SQL values
                vot24_values = []
                for (cd_mun, nr_zona, nr_turno, cd_cargo, nr_partido, sg_partido), data in agg.items():
                    val = (
                        f"({cd_mun}, "
                        f"'{escape_sql(data['nm_municipio'])}', "
                        f"{nr_zona}, {nr_turno}, {cd_cargo}, "
                        f"'{escape_sql(data['ds_cargo'])}', "
                        f"{nr_partido}, '{escape_sql(sg_partido)}', "
                        f"'{escape_sql(data['nm_partido'])}', "
                        f"{data['total_votos']}, {data['total_candidatos']}, "
                        f"'SP', 2024)"
                    )
                    vot24_values.append(val)

                vot_cols = [
                    "cd_municipio", "nm_municipio", "nr_zona", "nr_turno",
                    "cd_cargo", "ds_cargo", "nr_partido", "sg_partido",
                    "nm_partido", "total_votos", "total_candidatos",
                    "sg_uf", "ano_eleicao"
                ]
                write_batches(vot24_values, "tse_votacao_zona", vot_cols, "vot24")
        else:
            all_files = z.namelist()[:10]
            print(f"  No SP file. Available: {all_files}")
except Exception as e:
    print(f"  ERRO: {e}")

# ============================================================
# SUMMARY
# ============================================================
print("\n" + "=" * 60)
print("SUMMARY")
print("=" * 60)
batch_files = sorted(os.listdir(SQL_OUT))
print(f"Total batch files: {len(batch_files)}")
for f in batch_files:
    size = os.path.getsize(os.path.join(SQL_OUT, f))
    print(f"  {f}: {size/1024:.0f} KB")
