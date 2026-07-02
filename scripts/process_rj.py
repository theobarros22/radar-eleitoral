"""
Processa TODOS os datasets TSE para RJ e gera SQL de carga:
1. votacao_candidato_munzona 2022 RJ -> tse_votacao_zona
2. detalhe_votacao_munzona 2022 RJ -> tse_detalhe_zona
3. detalhe_votacao_munzona 2024 RJ -> tse_detalhe_zona
4. perfil_eleitorado 2022 RJ -> tse_perfil_zona
5. votacao_candidato_munzona 2024 RJ -> tse_votacao_zona
"""
import csv
import os
import zipfile
from collections import defaultdict

BASE_DIR = r"D:\PROJETO RADAR ELEITORAL"
SQL_OUT = os.path.join(BASE_DIR, "sql_batches_rj")
os.makedirs(SQL_OUT, exist_ok=True)

UF = "RJ"

def escape_sql(s):
    return s.replace("'", "''").replace('"', '')

def write_batches(rows, table, columns, prefix, batch_size=2000):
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
    print(f"  {len(batches)} batch(es) -> {prefix}_001.sql")
    return len(batches)

# ============================================================
# 1. VOTACAO CANDIDATO MUNZONA 2022 (RJ)
# ============================================================
print("=" * 60)
print("1. VOTACAO CANDIDATO MUNZONA 2022 RJ")
print("=" * 60)

zip_vot22 = os.path.join(BASE_DIR, "votacao_candidato_munzona_2022.zip")
try:
    with zipfile.ZipFile(zip_vot22, 'r') as z:
        rj_files = [n for n in z.namelist() if f'_{UF}.' in n and n.endswith('.csv')]
        if not rj_files:
            rj_files = [n for n in z.namelist() if UF in n and n.endswith('.csv')]
        print(f"  Files found: {rj_files[:3]}")
        if rj_files:
            csv_name = rj_files[0]
            with z.open(csv_name) as f:
                reader = csv.DictReader(
                    (line.decode('latin-1') for line in f),
                    delimiter=';', quotechar='"'
                )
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
                print(f"  Raw rows: {count}, Aggregated: {len(agg)}")

                vot_values = []
                for (cd_mun, nr_zona, nr_turno, cd_cargo, nr_partido, sg_partido), data in agg.items():
                    val = (
                        f"({cd_mun}, '{escape_sql(data['nm_municipio'])}', "
                        f"{nr_zona}, {nr_turno}, {cd_cargo}, "
                        f"'{escape_sql(data['ds_cargo'])}', "
                        f"{nr_partido}, '{escape_sql(sg_partido)}', "
                        f"'{escape_sql(data['nm_partido'])}', "
                        f"{data['total_votos']}, {data['total_candidatos']}, "
                        f"'{UF}', 2022)"
                    )
                    vot_values.append(val)

                vot_cols = [
                    "cd_municipio", "nm_municipio", "nr_zona", "nr_turno",
                    "cd_cargo", "ds_cargo", "nr_partido", "sg_partido",
                    "nm_partido", "total_votos", "total_candidatos",
                    "sg_uf", "ano_eleicao"
                ]
                write_batches(vot_values, "tse_votacao_zona", vot_cols, "rj_vot22")
except Exception as e:
    print(f"  ERRO: {e}")

# ============================================================
# 2. DETALHE VOTACAO MUNZONA 2022 (RJ)
# ============================================================
print("\n" + "=" * 60)
print("2. DETALHE VOTACAO MUNZONA 2022 RJ")
print("=" * 60)

detalhe_cols = [
    "cd_municipio", "nm_municipio", "nr_zona", "nr_turno",
    "cd_cargo", "ds_cargo", "qt_aptos", "qt_comparecimento",
    "qt_abstencoes", "qt_votos_brancos", "qt_votos_nulos",
    "qt_votos_validos", "qt_votos_nominais_validos",
    "qt_votos_legenda_validos", "qt_votos_anulados",
    "qt_secoes", "sg_uf", "ano_eleicao"
]

zip_det22 = os.path.join(BASE_DIR, "detalhe_votacao_munzona_2022.zip")
try:
    with zipfile.ZipFile(zip_det22, 'r') as z:
        rj_files = [n for n in z.namelist() if f'_{UF}.' in n and n.endswith('.csv')]
        if not rj_files:
            rj_files = [n for n in z.namelist() if UF in n and n.endswith('.csv')]
        print(f"  Files found: {rj_files[:3]}")
        if rj_files:
            with z.open(rj_files[0]) as f:
                reader = csv.DictReader(
                    (line.decode('latin-1') for line in f),
                    delimiter=';', quotechar='"'
                )
                det_values = []
                for r in reader:
                    if r.get('ST_VOTO_EM_TRANSITO', '').strip('"') == 'S':
                        continue
                    val = (
                        f"({r['CD_MUNICIPIO'].strip(chr(34))}, "
                        f"'{escape_sql(r['NM_MUNICIPIO'].strip(chr(34)))}', "
                        f"{r['NR_ZONA'].strip(chr(34))}, "
                        f"{r['NR_TURNO'].strip(chr(34))}, "
                        f"{r['CD_CARGO'].strip(chr(34))}, "
                        f"'{escape_sql(r['DS_CARGO'].strip(chr(34)))}', "
                        f"{r['QT_APTOS'].strip(chr(34))}, "
                        f"{r['QT_COMPARECIMENTO'].strip(chr(34))}, "
                        f"{r['QT_ABSTENCOES'].strip(chr(34))}, "
                        f"{r['QT_VOTOS_BRANCOS'].strip(chr(34))}, "
                        f"{r['QT_TOTAL_VOTOS_NULOS'].strip(chr(34))}, "
                        f"{r['QT_TOTAL_VOTOS_VALIDOS'].strip(chr(34))}, "
                        f"{r['QT_VOTOS_NOMINAIS_VALIDOS'].strip(chr(34))}, "
                        f"{r['QT_TOTAL_VOTOS_LEG_VALIDOS'].strip(chr(34))}, "
                        f"{r['QT_TOTAL_VOTOS_ANULADOS'].strip(chr(34))}, "
                        f"{r['QT_TOTAL_SECOES'].strip(chr(34))}, "
                        f"'{UF}', 2022)"
                    )
                    det_values.append(val)
                print(f"  Rows (excl. transit): {len(det_values)}")
                write_batches(det_values, "tse_detalhe_zona", detalhe_cols, "rj_det22")
except Exception as e:
    print(f"  ERRO: {e}")

# ============================================================
# 3. DETALHE VOTACAO MUNZONA 2024 (RJ)
# ============================================================
print("\n" + "=" * 60)
print("3. DETALHE VOTACAO MUNZONA 2024 RJ")
print("=" * 60)

zip_det24 = os.path.join(BASE_DIR, "detalhe_votacao_munzona_2024.zip")
try:
    with zipfile.ZipFile(zip_det24, 'r') as z:
        rj_files = [n for n in z.namelist() if f'_{UF}.' in n and n.endswith('.csv')]
        if not rj_files:
            rj_files = [n for n in z.namelist() if UF in n and n.endswith('.csv')]
        print(f"  Files found: {rj_files[:3]}")
        if rj_files:
            with z.open(rj_files[0]) as f:
                reader = csv.DictReader(
                    (line.decode('latin-1') for line in f),
                    delimiter=';', quotechar='"'
                )
                det24_values = []
                for r in reader:
                    if r.get('ST_VOTO_EM_TRANSITO', '').strip('"') == 'S':
                        continue
                    val = (
                        f"({r['CD_MUNICIPIO'].strip(chr(34))}, "
                        f"'{escape_sql(r['NM_MUNICIPIO'].strip(chr(34)))}', "
                        f"{r['NR_ZONA'].strip(chr(34))}, "
                        f"{r['NR_TURNO'].strip(chr(34))}, "
                        f"{r['CD_CARGO'].strip(chr(34))}, "
                        f"'{escape_sql(r['DS_CARGO'].strip(chr(34)))}', "
                        f"{r['QT_APTOS'].strip(chr(34))}, "
                        f"{r['QT_COMPARECIMENTO'].strip(chr(34))}, "
                        f"{r['QT_ABSTENCOES'].strip(chr(34))}, "
                        f"{r['QT_VOTOS_BRANCOS'].strip(chr(34))}, "
                        f"{r['QT_TOTAL_VOTOS_NULOS'].strip(chr(34))}, "
                        f"{r['QT_TOTAL_VOTOS_VALIDOS'].strip(chr(34))}, "
                        f"{r['QT_VOTOS_NOMINAIS_VALIDOS'].strip(chr(34))}, "
                        f"{r['QT_TOTAL_VOTOS_LEG_VALIDOS'].strip(chr(34))}, "
                        f"{r['QT_TOTAL_VOTOS_ANULADOS'].strip(chr(34))}, "
                        f"{r['QT_TOTAL_SECOES'].strip(chr(34))}, "
                        f"'{UF}', 2024)"
                    )
                    det24_values.append(val)
                print(f"  Rows (excl. transit): {len(det24_values)}")
                write_batches(det24_values, "tse_detalhe_zona", detalhe_cols, "rj_det24")
except Exception as e:
    print(f"  ERRO: {e}")

# ============================================================
# 4. PERFIL ELEITORADO 2022 (RJ)
# ============================================================
print("\n" + "=" * 60)
print("4. PERFIL ELEITORADO 2022 RJ")
print("=" * 60)

# Age range mapping
AGE_YOUNG = {'16 anos', '17 anos'}
AGE_18_24 = {'18 anos', '19 anos', '20 anos', '21 a 24 anos'}
AGE_25_34 = {'25 a 29 anos', '30 a 34 anos'}
AGE_35_44 = {'35 a 39 anos', '40 a 44 anos'}
AGE_45_59 = {'45 a 49 anos', '50 a 54 anos', '55 a 59 anos'}
AGE_60_PLUS = {'60 a 64 anos', '65 a 69 anos', '70 a 74 anos', '75 a 79 anos', '80 a 84 anos', '85 a 89 anos', '90 a 94 anos', '95 a 99 anos', '100 anos ou mais'}

EDU_FUNDAMENTAL_INC = {'ANALFABETO', 'LE E ESCREVE', 'ENSINO FUNDAMENTAL INCOMPLETO',
                        'LÊ E ESCREVE'}
EDU_FUNDAMENTAL = {'ENSINO FUNDAMENTAL COMPLETO'}
EDU_MEDIO = {'ENSINO MEDIO INCOMPLETO', 'ENSINO MEDIO COMPLETO',
              'ENSINO MÉDIO INCOMPLETO', 'ENSINO MÉDIO COMPLETO'}
EDU_SUPERIOR = {'SUPERIOR INCOMPLETO', 'SUPERIOR COMPLETO'}

zip_perfil = os.path.join(BASE_DIR, "perfil_eleitorado_2022.zip")
try:
    zones = defaultdict(lambda: {
        "nm_municipio": "", "total": 0, "masculino": 0, "feminino": 0,
        "age_16_17": 0, "age_18_24": 0, "age_25_34": 0,
        "age_35_44": 0, "age_45_59": 0, "age_60_plus": 0,
        "edu_fund_inc": 0, "edu_fund": 0, "edu_medio": 0, "edu_superior": 0,
        "biometria": 0, "deficiencia": 0,
    })
    with zipfile.ZipFile(zip_perfil, 'r') as z:
        with z.open('perfil_eleitorado_2022.csv') as f:
            reader = csv.DictReader(
                (line.decode('latin-1') for line in f),
                delimiter=';', quotechar='"'
            )
            rj_count = 0
            for r in reader:
                if r.get('SG_UF', '').strip('"') != UF:
                    continue
                rj_count += 1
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

                if genero == 'MASCULINO': z_data["masculino"] += qt
                elif genero == 'FEMININO': z_data["feminino"] += qt

                if faixa in AGE_YOUNG: z_data["age_16_17"] += qt
                elif faixa in AGE_18_24: z_data["age_18_24"] += qt
                elif faixa in AGE_25_34: z_data["age_25_34"] += qt
                elif faixa in AGE_35_44: z_data["age_35_44"] += qt
                elif faixa in AGE_45_59: z_data["age_45_59"] += qt
                elif faixa in AGE_60_PLUS: z_data["age_60_plus"] += qt

                if escol in EDU_FUNDAMENTAL_INC: z_data["edu_fund_inc"] += qt
                elif escol in EDU_FUNDAMENTAL: z_data["edu_fund"] += qt
                elif escol in EDU_MEDIO: z_data["edu_medio"] += qt
                elif escol in EDU_SUPERIOR: z_data["edu_superior"] += qt

    print(f"  RJ rows: {rj_count}, Zones: {len(zones)}")

    perfil_cols = [
        "cd_municipio", "nm_municipio", "nr_zona",
        "qt_eleitores", "qt_masculino", "qt_feminino",
        "qt_age_16_17", "qt_age_18_24", "qt_age_25_34",
        "qt_age_35_44", "qt_age_45_59", "qt_age_60_plus",
        "qt_edu_fund_inc", "qt_edu_fund", "qt_edu_medio", "qt_edu_superior",
        "qt_biometria", "qt_deficiencia",
        "sg_uf", "ano_eleicao"
    ]
    perfil_values = []
    for (cd_mun, nr_zona), d in sorted(zones.items()):
        val = (
            f"({cd_mun}, '{escape_sql(d['nm_municipio'])}', {nr_zona}, "
            f"{d['total']}, {d['masculino']}, {d['feminino']}, "
            f"{d['age_16_17']}, {d['age_18_24']}, {d['age_25_34']}, "
            f"{d['age_35_44']}, {d['age_45_59']}, {d['age_60_plus']}, "
            f"{d['edu_fund_inc']}, {d['edu_fund']}, {d['edu_medio']}, {d['edu_superior']}, "
            f"{d['biometria']}, {d['deficiencia']}, "
            f"'{UF}', 2022)"
        )
        perfil_values.append(val)
    write_batches(perfil_values, "tse_perfil_zona", perfil_cols, "rj_perfil22")
except Exception as e:
    print(f"  ERRO: {e}")

# ============================================================
# 5. VOTACAO CANDIDATO MUNZONA 2024 (RJ)
# ============================================================
print("\n" + "=" * 60)
print("5. VOTACAO CANDIDATO MUNZONA 2024 RJ")
print("=" * 60)

zip_vot24 = os.path.join(BASE_DIR, "votacao_candidato_munzona_2024.zip")
try:
    with zipfile.ZipFile(zip_vot24, 'r') as z:
        rj_files = [n for n in z.namelist() if f'_{UF}.' in n and n.endswith('.csv')]
        if not rj_files:
            rj_files = [n for n in z.namelist() if UF in n and n.endswith('.csv')]
        print(f"  Files found: {rj_files[:3]}")
        if rj_files:
            with z.open(rj_files[0]) as f:
                reader = csv.DictReader(
                    (line.decode('latin-1') for line in f),
                    delimiter=';', quotechar='"'
                )
                agg24 = defaultdict(lambda: {"total_votos": 0, "total_candidatos": 0, "nm_municipio": "", "ds_cargo": "", "nm_partido": ""})
                count24 = 0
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
                    agg24[key]["total_votos"] += votos
                    agg24[key]["total_candidatos"] += 1
                    agg24[key]["nm_municipio"] = r['NM_MUNICIPIO'].strip('"')
                    agg24[key]["ds_cargo"] = r['DS_CARGO'].strip('"')
                    agg24[key]["nm_partido"] = r['NM_PARTIDO'].strip('"')
                    count24 += 1
                print(f"  Raw rows: {count24}, Aggregated: {len(agg24)}")

                vot24_values = []
                for (cd_mun, nr_zona, nr_turno, cd_cargo, nr_partido, sg_partido), data in agg24.items():
                    val = (
                        f"({cd_mun}, '{escape_sql(data['nm_municipio'])}', "
                        f"{nr_zona}, {nr_turno}, {cd_cargo}, "
                        f"'{escape_sql(data['ds_cargo'])}', "
                        f"{nr_partido}, '{escape_sql(sg_partido)}', "
                        f"'{escape_sql(data['nm_partido'])}', "
                        f"{data['total_votos']}, {data['total_candidatos']}, "
                        f"'{UF}', 2024)"
                    )
                    vot24_values.append(val)

                vot_cols = [
                    "cd_municipio", "nm_municipio", "nr_zona", "nr_turno",
                    "cd_cargo", "ds_cargo", "nr_partido", "sg_partido",
                    "nm_partido", "total_votos", "total_candidatos",
                    "sg_uf", "ano_eleicao"
                ]
                write_batches(vot24_values, "tse_votacao_zona", vot_cols, "rj_vot24")
except Exception as e:
    print(f"  ERRO: {e}")

# ============================================================
# SUMMARY
# ============================================================
print("\n" + "=" * 60)
print("SUMMARY - RJ Batch Files")
print("=" * 60)
batch_files = sorted(os.listdir(SQL_OUT))
print(f"Total batch files: {len(batch_files)}")
total_size = 0
for f in batch_files:
    size = os.path.getsize(os.path.join(SQL_OUT, f))
    total_size += size
    print(f"  {f}: {size/1024:.0f} KB")
print(f"Total size: {total_size/1024/1024:.1f} MB")
