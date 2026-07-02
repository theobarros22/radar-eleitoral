"""
ETL: Perfil do Eleitorado SP 2024
- Baixa perfil_eleitorado_2024.zip do TSE
- Filtra SP
- Agrega por (cd_municipio, nr_zona)
- Importa direto no Supabase via psycopg2

Work dir: E:\\RADAR ELEITORAL\\etl_perfil
"""
from radar_secrets import RADAR_DB_PASSWORD
import csv, io, os, sys, time, zipfile
from collections import defaultdict
from urllib.request import urlretrieve

import psycopg2
from psycopg2.extras import execute_values

# ── Config ──────────────────────────────────────────────────
WORK_DIR    = r"E:\RADAR ELEITORAL\etl_perfil"
LOG_FILE    = r"E:\RADAR ELEITORAL\etl_perfil\etl_perfil_log.txt"
ZIP_NAME    = "perfil_eleitorado_2024.zip"
CSV_NAME    = "perfil_eleitorado_2024.csv"
URL_TSE     = f"https://cdn.tse.jus.br/estatistica/sead/odsele/perfil_eleitorado/{ZIP_NAME}"
BATCH_SIZE  = 1000
SG_UF       = "SP"
ANO         = 2024

DB_CONN = dict(
    host="db.oshiovjmopuyrxzborli.supabase.co",
    port=5432, dbname="postgres", user="postgres",
    password=RADAR_DB_PASSWORD, connect_timeout=60
)

# ── Faixas etárias ───────────────────────────────────────────
AGE_16_17    = {'16 anos', '17 anos'}
AGE_18_24    = {'18 anos', '19 anos', '20 anos', '21 a 24 anos'}
AGE_25_34    = {'25 a 29 anos', '30 a 34 anos'}
AGE_35_44    = {'35 a 39 anos', '40 a 44 anos'}
AGE_45_59    = {'45 a 49 anos', '50 a 54 anos', '55 a 59 anos'}
AGE_60_PLUS  = {'60 a 64 anos', '65 a 69 anos', '70 a 74 anos',
                '75 a 79 anos', '80 a 84 anos', '85 a 89 anos',
                '90 a 94 anos', '95 a 99 anos', '100 anos ou mais'}

EDU_FUND_INC = {'ANALFABETO', 'LÊ E ESCREVE', 'ENSINO FUNDAMENTAL INCOMPLETO'}
EDU_FUND     = {'ENSINO FUNDAMENTAL COMPLETO'}
EDU_MEDIO    = {'ENSINO MÉDIO INCOMPLETO', 'ENSINO MÉDIO COMPLETO'}
EDU_SUPERIOR = {'SUPERIOR INCOMPLETO', 'SUPERIOR COMPLETO'}

# ── Helpers ──────────────────────────────────────────────────
os.makedirs(WORK_DIR, exist_ok=True)
sys.stdout.reconfigure(encoding='utf-8')

def log(msg):
    ts = time.strftime("%H:%M:%S")
    line = f"[{ts}] {msg}"
    print(line, flush=True)
    with open(LOG_FILE, "a", encoding="utf-8") as f:
        f.write(line + "\n")

def download_with_progress(url, dest):
    def hook(count, block, total):
        if total > 0:
            pct = min(int(count * block * 100 / total), 100)
            print(f"\r  Baixando... {pct}%", end="", flush=True)
    urlretrieve(url, dest, reporthook=hook)
    print()

# ── MAIN ─────────────────────────────────────────────────────
def main():
    log("=" * 55)
    log("ETL PERFIL ELEITORADO SP 2024")
    log("=" * 55)

    zip_path = os.path.join(WORK_DIR, ZIP_NAME)
    csv_path = os.path.join(WORK_DIR, CSV_NAME)

    # 1. Download
    if not os.path.exists(zip_path):
        log(f"Baixando {ZIP_NAME}...")
        download_with_progress(URL_TSE, zip_path)
        size_mb = os.path.getsize(zip_path) / 1024 / 1024
        log(f"  Download OK ({size_mb:.0f} MB)")
    else:
        log(f"ZIP já existe: {zip_path}")

    # 2. Extrair
    if not os.path.exists(csv_path):
        log("Extraindo CSV...")
        with zipfile.ZipFile(zip_path, 'r') as z:
            members = z.namelist()
            log(f"  Arquivos no ZIP: {members}")
            csv_member = next((m for m in members if m.endswith('.csv')), None)
            if not csv_member:
                raise Exception("CSV não encontrado no ZIP")
            z.extract(csv_member, WORK_DIR)
            extracted = os.path.join(WORK_DIR, csv_member)
            if extracted != csv_path:
                os.rename(extracted, csv_path)
        log(f"  Extraído: {csv_path}")
    else:
        log(f"CSV já existe: {csv_path}")

    # 3. Processar SP
    log(f"Processando {SG_UF}...")
    zones = defaultdict(lambda: {
        "nm_municipio": "",
        "total": 0, "masculino": 0, "feminino": 0,
        "age_16_17": 0, "age_18_24": 0, "age_25_34": 0,
        "age_35_44": 0, "age_45_59": 0, "age_60_plus": 0,
        "edu_fund_inc": 0, "edu_fund": 0, "edu_medio": 0, "edu_superior": 0,
        "biometria": 0, "deficiencia": 0,
    })

    sp_rows = 0
    with open(csv_path, encoding='latin-1') as f:
        reader = csv.DictReader(f, delimiter=';', quotechar='"')
        for r in reader:
            uf = r.get('SG_UF', r.get('SG_UF_NASCIMENTO', '')).strip().strip('"')
            if uf != SG_UF:
                continue
            sp_rows += 1

            cd_mun  = r['CD_MUNICIPIO'].strip().strip('"')
            nr_zona = r['NR_ZONA'].strip().strip('"')
            key = (cd_mun, nr_zona)

            qt      = int(r.get('QT_ELEITORES_PERFIL', '0').strip().strip('"') or 0)
            qt_bio  = int(r.get('QT_ELEITORES_BIOMETRIA', '0').strip().strip('"') or 0)
            qt_def  = int(r.get('QT_ELEITORES_DEFICIENCIA', '0').strip().strip('"') or 0)
            genero  = r.get('DS_GENERO', '').strip().strip('"')
            faixa   = r.get('DS_FAIXA_ETARIA', '').strip().strip('"')
            escol   = r.get('DS_GRAU_ESCOLARIDADE', '').strip().strip('"').upper()

            d = zones[key]
            d["nm_municipio"] = r.get('NM_MUNICIPIO', '').strip().strip('"')
            d["total"]        += qt
            d["biometria"]    += qt_bio
            d["deficiencia"]  += qt_def

            if genero == 'MASCULINO': d["masculino"] += qt
            elif genero == 'FEMININO': d["feminino"] += qt

            if faixa in AGE_16_17:      d["age_16_17"]  += qt
            elif faixa in AGE_18_24:    d["age_18_24"]   += qt
            elif faixa in AGE_25_34:    d["age_25_34"]   += qt
            elif faixa in AGE_35_44:    d["age_35_44"]   += qt
            elif faixa in AGE_45_59:    d["age_45_59"]   += qt
            elif faixa in AGE_60_PLUS:  d["age_60_plus"] += qt

            if escol in EDU_FUND_INC:   d["edu_fund_inc"] += qt
            elif escol in EDU_FUND:     d["edu_fund"]      += qt
            elif escol in EDU_MEDIO:    d["edu_medio"]     += qt
            elif escol in EDU_SUPERIOR: d["edu_superior"]  += qt

            if sp_rows % 100000 == 0:
                log(f"  {sp_rows:,} linhas processadas ({len(zones)} zonas)...")

    log(f"  SP: {sp_rows:,} linhas → {len(zones)} zonas únicas")

    # 4. Importar no Supabase
    log("Conectando ao Supabase...")
    conn = psycopg2.connect(**DB_CONN)
    conn.autocommit = False
    cur = conn.cursor()
    log("  Conectado!")

    # Limpar dados anteriores SP 2024
    cur.execute("DELETE FROM tse_perfil_zona WHERE sg_uf = %s AND ano_eleicao = %s", (SG_UF, ANO))
    deleted = cur.rowcount
    log(f"  Deletados {deleted} registros anteriores SP 2024")

    # Preparar registros
    rows = []
    for (cd_mun, nr_zona), d in sorted(zones.items()):
        rows.append((
            int(cd_mun), d["nm_municipio"], int(nr_zona), SG_UF, ANO,
            d["total"], d["masculino"], d["feminino"],
            d["age_16_17"], d["age_18_24"], d["age_25_34"],
            d["age_35_44"], d["age_45_59"], d["age_60_plus"],
            d["edu_fund_inc"], d["edu_fund"], d["edu_medio"], d["edu_superior"],
            d["biometria"], d["deficiencia"],
        ))

    cols = """
        cd_municipio, nm_municipio, nr_zona, sg_uf, ano_eleicao,
        qt_eleitores, qt_masculino, qt_feminino,
        qt_age_16_17, qt_age_18_24, qt_age_25_34,
        qt_age_35_44, qt_age_45_59, qt_age_60_plus,
        qt_edu_fund_inc, qt_edu_fund, qt_edu_medio, qt_edu_superior,
        qt_biometria, qt_deficiencia
    """

    total = len(rows)
    imported = 0
    t0 = time.time()
    for i in range(0, total, BATCH_SIZE):
        batch = rows[i:i+BATCH_SIZE]
        execute_values(cur, f"INSERT INTO tse_perfil_zona ({cols}) VALUES %s ON CONFLICT (cd_municipio, nr_zona, sg_uf, ano_eleicao) DO UPDATE SET qt_eleitores = EXCLUDED.qt_eleitores", batch)
        imported += len(batch)
        log(f"  {imported}/{total} zonas importadas... ({time.time()-t0:.1f}s)")

    conn.commit()
    log(f"  COMMIT OK — {imported} zonas inseridas em {time.time()-t0:.1f}s")

    # Verificação final
    cur.execute("SELECT COUNT(*), SUM(qt_eleitores) FROM tse_perfil_zona WHERE sg_uf = %s AND ano_eleicao = %s", (SG_UF, ANO))
    count, total_eleit = cur.fetchone()
    log(f"\n=== RESULTADO ===")
    log(f"Zonas importadas: {count}")
    log(f"Total eleitores SP: {total_eleit:,}")

    conn.close()
    log("DONE!")

if __name__ == "__main__":
    main()
