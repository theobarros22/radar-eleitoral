"""
Processa perfil_eleitorado 2022 SP:
- Filtra SP do arquivo Brasil
- Agrega por (cd_municipio, nr_zona) com resumo demográfico
- Gera SQL INSERT batches
"""
import csv
import os
import zipfile
from collections import defaultdict

BASE_DIR = r"D:\PROJETO RADAR ELEITORAL"
SQL_OUT = os.path.join(BASE_DIR, "sql_batches_perfil")
os.makedirs(SQL_OUT, exist_ok=True)

def escape_sql(s):
    return s.replace("'", "''").replace('"', '')

# Age range mapping
AGE_YOUNG = {'16 anos', '17 anos', '18 anos', '19 anos', '20 anos'}
AGE_18_24 = {'18 anos', '19 anos', '20 anos', '21 a 24 anos'}
AGE_25_34 = {'25 a 29 anos', '30 a 34 anos'}
AGE_35_44 = {'35 a 39 anos', '40 a 44 anos'}
AGE_45_59 = {'45 a 49 anos', '50 a 54 anos', '55 a 59 anos'}
AGE_60_PLUS = {'60 a 64 anos', '65 a 69 anos', '70 a 74 anos', '75 a 79 anos', '80 a 84 anos', '85 a 89 anos', '90 a 94 anos', '95 a 99 anos', '100 anos ou mais'}

# Education mapping
EDU_FUNDAMENTAL_INC = {'ANALFABETO', 'LÊ E ESCREVE', 'ENSINO FUNDAMENTAL INCOMPLETO'}
EDU_FUNDAMENTAL = {'ENSINO FUNDAMENTAL COMPLETO'}
EDU_MEDIO = {'ENSINO MÉDIO INCOMPLETO', 'ENSINO MÉDIO COMPLETO'}
EDU_SUPERIOR = {'SUPERIOR INCOMPLETO', 'SUPERIOR COMPLETO'}

print("Processing perfil_eleitorado_2022.zip (SP only)...")

zip_path = os.path.join(BASE_DIR, "perfil_eleitorado_2022.zip")

# Aggregate by (cd_municipio, nr_zona)
zones = defaultdict(lambda: {
    "nm_municipio": "",
    "total": 0,
    "masculino": 0, "feminino": 0,
    "age_16_17": 0, "age_18_24": 0, "age_25_34": 0,
    "age_35_44": 0, "age_45_59": 0, "age_60_plus": 0,
    "edu_fund_inc": 0, "edu_fund": 0, "edu_medio": 0, "edu_superior": 0,
    "biometria": 0, "deficiencia": 0,
})

with zipfile.ZipFile(zip_path, 'r') as z:
    with z.open('perfil_eleitorado_2022.csv') as f:
        reader = csv.DictReader(
            (line.decode('latin-1') for line in f),
            delimiter=';',
            quotechar='"'
        )
        sp_count = 0
        for r in reader:
            if r.get('SG_UF', '').strip('"') != 'SP':
                continue
            sp_count += 1

            cd_mun = r['CD_MUNICIPIO'].strip('"')
            nr_zona = r['NR_ZONA'].strip('"')
            key = (cd_mun, nr_zona)

            qt = int(r['QT_ELEITORES_PERFIL'].strip('"'))
            qt_bio = int(r['QT_ELEITORES_BIOMETRIA'].strip('"'))
            qt_def = int(r['QT_ELEITORES_DEFICIENCIA'].strip('"'))
            genero = r['DS_GENERO'].strip('"')
            faixa = r['DS_FAIXA_ETARIA'].strip('"')
            escol = r['DS_GRAU_ESCOLARIDADE'].strip('"')

            z_data = zones[key]
            z_data["nm_municipio"] = r['NM_MUNICIPIO'].strip('"')
            z_data["total"] += qt
            z_data["biometria"] += qt_bio
            z_data["deficiencia"] += qt_def

            # Gender
            if genero == 'MASCULINO':
                z_data["masculino"] += qt
            elif genero == 'FEMININO':
                z_data["feminino"] += qt

            # Age
            if faixa in ('16 anos', '17 anos'):
                z_data["age_16_17"] += qt
            elif faixa in AGE_18_24:
                z_data["age_18_24"] += qt
            elif faixa in AGE_25_34:
                z_data["age_25_34"] += qt
            elif faixa in AGE_35_44:
                z_data["age_35_44"] += qt
            elif faixa in AGE_45_59:
                z_data["age_45_59"] += qt
            elif faixa in AGE_60_PLUS:
                z_data["age_60_plus"] += qt

            # Education
            if escol in EDU_FUNDAMENTAL_INC:
                z_data["edu_fund_inc"] += qt
            elif escol in EDU_FUNDAMENTAL:
                z_data["edu_fund"] += qt
            elif escol in EDU_MEDIO:
                z_data["edu_medio"] += qt
            elif escol in EDU_SUPERIOR:
                z_data["edu_superior"] += qt

print(f"  SP rows processed: {sp_count}")
print(f"  Unique zones: {len(zones)}")

# Generate SQL
columns = [
    "cd_municipio", "nm_municipio", "nr_zona",
    "qt_eleitores", "qt_masculino", "qt_feminino",
    "qt_age_16_17", "qt_age_18_24", "qt_age_25_34",
    "qt_age_35_44", "qt_age_45_59", "qt_age_60_plus",
    "qt_edu_fund_inc", "qt_edu_fund", "qt_edu_medio", "qt_edu_superior",
    "qt_biometria", "qt_deficiencia",
    "sg_uf", "ano_eleicao"
]

values = []
for (cd_mun, nr_zona), d in sorted(zones.items()):
    val = (
        f"({cd_mun}, '{escape_sql(d['nm_municipio'])}', {nr_zona}, "
        f"{d['total']}, {d['masculino']}, {d['feminino']}, "
        f"{d['age_16_17']}, {d['age_18_24']}, {d['age_25_34']}, "
        f"{d['age_35_44']}, {d['age_45_59']}, {d['age_60_plus']}, "
        f"{d['edu_fund_inc']}, {d['edu_fund']}, {d['edu_medio']}, {d['edu_superior']}, "
        f"{d['biometria']}, {d['deficiencia']}, "
        f"'SP', 2022)"
    )
    values.append(val)

# Write batches
batch_size = 2000
batches = []
for i in range(0, len(values), batch_size):
    batch = values[i:i+batch_size]
    vals_str = ",\n".join(batch)
    sql = f"INSERT INTO tse_perfil_zona ({', '.join(columns)}) VALUES\n{vals_str};"
    batches.append(sql)

for i, sql in enumerate(batches, 1):
    path = os.path.join(SQL_OUT, f"perfil22_{i:03d}.sql")
    with open(path, "w", encoding="utf-8") as fout:
        fout.write(sql)

print(f"  Batches written: {len(batches)}")
for f in sorted(os.listdir(SQL_OUT)):
    size = os.path.getsize(os.path.join(SQL_OUT, f))
    print(f"    {f}: {size/1024:.0f} KB")
