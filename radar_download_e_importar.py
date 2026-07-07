"""
Radar Eleitoral - Download TSE + Importacao SQLite
Baixa os datasets do TSE (2024 municipais + 2022 gerais) e importa para SQLite
filtrando apenas RJ e SP.
"""

import os
import sys
import zipfile
import sqlite3
import glob
import time
import requests
import pandas as pd

RADAR_BASE = os.environ.get("RADAR_BASE", r"D:\PROJETO RADAR ELEITORAL")
if not os.path.exists(RADAR_BASE):
    print(f"ERRO CRITICO: Disco ou base nao encontrado em {RADAR_BASE}.")
    sys.exit(1)

DADOS_DIR = os.environ.get("DADOS_DIR", r"D:\dados_tse")
DB_PATH = os.path.join(RADAR_BASE, "radar_eleitoral.db")

BASE = "https://cdn.tse.jus.br/estatistica/sead/odsele"
DATASETS = {
    "votacao_2024": f"{BASE}/votacao_candidato_munzona/votacao_candidato_munzona_2024.zip",
    "votacao_2022": f"{BASE}/votacao_candidato_munzona/votacao_candidato_munzona_2022.zip",
    "cand_2024": f"{BASE}/consulta_cand/consulta_cand_2024.zip",
    "cand_2022": f"{BASE}/consulta_cand/consulta_cand_2022.zip",
    "perfil_2024": f"{BASE}/perfil_eleitorado/perfil_eleitorado_2024.zip",
    "perfil_2022": f"{BASE}/perfil_eleitorado/perfil_eleitorado_2022.zip",
    "locais_2024": f"{BASE}/eleitorado_locais_votacao/eleitorado_local_votacao_2024.zip",
}

UFS = ["RJ", "SP"]

SCHEMA = """
CREATE TABLE IF NOT EXISTS candidatos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ano_eleicao INT, sg_uf VARCHAR(2), cd_municipio INT,
    nm_municipio VARCHAR(100), sq_candidato BIGINT,
    nr_candidato INT, nm_urna_candidato VARCHAR(100),
    nm_candidato VARCHAR(200), nr_partido INT, sg_partido VARCHAR(20),
    ds_cargo VARCHAR(50), ds_sit_tot_turno VARCHAR(50), qt_votos_nominais INT
);
CREATE TABLE IF NOT EXISTS votacao_secao (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ano_eleicao INT, sg_uf VARCHAR(2), cd_municipio INT,
    nm_municipio VARCHAR(100), nr_zona INT, nr_secao INT,
    nr_local_votacao INT, sq_candidato BIGINT, nr_votavel INT,
    nm_votavel VARCHAR(100), nr_partido INT, sg_partido VARCHAR(20),
    qt_votos INT, ds_cargo VARCHAR(50)
);
CREATE TABLE IF NOT EXISTS locais_votacao (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sg_uf VARCHAR(2), cd_municipio INT, nm_municipio VARCHAR(100),
    nr_zona INT, nr_local_votacao INT, nm_local_votacao VARCHAR(200),
    ds_endereco VARCHAR(300), nm_bairro VARCHAR(100), nr_cep VARCHAR(10),
    latitude FLOAT, longitude FLOAT, geocodificado BOOLEAN DEFAULT 0
);
CREATE TABLE IF NOT EXISTS perfil_eleitorado (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ano_eleicao INT, sg_uf VARCHAR(2), cd_municipio INT,
    nr_zona INT, nr_secao INT, ds_faixa_etaria VARCHAR(50),
    ds_grau_escolaridade VARCHAR(100), ds_genero VARCHAR(20), qt_eleitores INT
);
CREATE INDEX IF NOT EXISTS idx_votacao_zona ON votacao_secao(nr_zona, nr_secao);
CREATE INDEX IF NOT EXISTS idx_votacao_partido ON votacao_secao(sg_partido);
CREATE INDEX IF NOT EXISTS idx_votacao_municipio ON votacao_secao(cd_municipio);
CREATE INDEX IF NOT EXISTS idx_cand_sq ON candidatos(sq_candidato);
CREATE INDEX IF NOT EXISTS idx_locais_zona ON locais_votacao(nr_zona, nr_local_votacao);
CREATE INDEX IF NOT EXISTS idx_perfil_zona ON perfil_eleitorado(nr_zona, nr_secao);
"""

MAPPINGS = {
    "votacao": {
        "table": "votacao_secao",
        "columns": {
            "ANO_ELEICAO": "ano_eleicao", "SG_UF": "sg_uf",
            "CD_MUNICIPIO": "cd_municipio", "NM_MUNICIPIO": "nm_municipio",
            "NR_ZONA": "nr_zona", "NR_SECAO": "nr_secao",
            "NR_LOCAL_VOTACAO": "nr_local_votacao", "SQ_CANDIDATO": "sq_candidato",
            "NR_VOTAVEL": "nr_votavel", "NM_VOTAVEL": "nm_votavel",
            "NR_PARTIDO": "nr_partido", "SG_PARTIDO": "sg_partido",
            "QT_VOTOS_NOMINAIS": "qt_votos", "DS_CARGO": "ds_cargo",
        },
    },
    "cand": {
        "table": "candidatos",
        "columns": {
            "ANO_ELEICAO": "ano_eleicao", "SG_UF": "sg_uf",
            "CD_MUNICIPIO": "cd_municipio", "NM_MUNICIPIO": "nm_municipio",
            "SQ_CANDIDATO": "sq_candidato", "NR_CANDIDATO": "nr_candidato",
            "NM_URNA_CANDIDATO": "nm_urna_candidato", "NM_CANDIDATO": "nm_candidato",
            "NR_PARTIDO": "nr_partido", "SG_PARTIDO": "sg_partido",
            "DS_CARGO": "ds_cargo", "DS_SIT_TOT_TURNO": "ds_sit_tot_turno",
            "QT_VOTOS_NOMINAIS": "qt_votos_nominais",
        },
    },
    "locais": {
        "table": "locais_votacao",
        "columns": {
            "SG_UF": "sg_uf", "CD_MUNICIPIO": "cd_municipio",
            "NM_MUNICIPIO": "nm_municipio", "NR_ZONA": "nr_zona",
            "NR_LOCAL_VOTACAO": "nr_local_votacao",
            "NM_LOCAL_VOTACAO": "nm_local_votacao",
            "DS_ENDERECO": "ds_endereco", "NM_BAIRRO": "nm_bairro",
            "NR_CEP": "nr_cep",
        },
    },
    "perfil": {
        "table": "perfil_eleitorado",
        "columns": {
            "ANO_ELEICAO": "ano_eleicao", "SG_UF": "sg_uf",
            "CD_MUNICIPIO": "cd_municipio", "NR_ZONA": "nr_zona",
            "NR_SECAO": "nr_secao", "DS_FAIXA_ETARIA": "ds_faixa_etaria",
            "DS_GRAU_ESCOLARIDADE": "ds_grau_escolaridade",
            "DS_GENERO": "ds_genero", "QT_ELEITORES_PERFIL": "qt_eleitores",
        },
    },
}

INT_COLS = {"qt_votos", "qt_votos_nominais", "qt_eleitores", "nr_zona", "nr_secao",
            "nr_local_votacao", "nr_candidato", "nr_partido", "cd_municipio",
            "ano_eleicao", "nr_votavel"}


def download_datasets():
    os.makedirs(DADOS_DIR, exist_ok=True)
    for name, url in DATASETS.items():
        dest_dir = os.path.join(DADOS_DIR, name)
        if os.path.exists(dest_dir) and any(f.endswith(".csv") for f in os.listdir(dest_dir)):
            print(f"  [OK] {name} ja existe, pulando")
            continue
        zip_path = os.path.join(DADOS_DIR, f"{name}.zip")
        print(f"  >> Baixando {name}...")
        t0 = time.time()
        r = requests.get(url, stream=True, timeout=300)
        r.raise_for_status()
        total = int(r.headers.get("content-length", 0))
        downloaded = 0
        last_pct = -10
        with open(zip_path, "wb") as f:
            for chunk in r.iter_content(65536):
                f.write(chunk)
                downloaded += len(chunk)
                if total:
                    pct = downloaded * 100 // total
                    if pct >= last_pct + 10:
                        print(f"    {pct}% ({downloaded // 1024 // 1024}MB)")
                        last_pct = pct
        elapsed = time.time() - t0
        print(f"    Concluido: {downloaded // 1024 // 1024}MB em {elapsed:.0f}s")
        print(f"  >> Extraindo {name}...")
        os.makedirs(dest_dir, exist_ok=True)
        zipfile.ZipFile(zip_path).extractall(dest_dir)
        os.remove(zip_path)
    print()


def detect_mapping(filename):
    fn = filename.lower()
    if "votacao_candidato" in fn:
        return MAPPINGS["votacao"]
    if "consulta_cand" in fn:
        return MAPPINGS["cand"]
    if "local_votacao" in fn or "locais_votacao" in fn or "eleitorado_local" in fn:
        return MAPPINGS["locais"]
    if "perfil_eleitorado" in fn:
        return MAPPINGS["perfil"]
    return None


def import_csv(csv_path, conn, mapping):
    fn = os.path.basename(csv_path)
    try:
        df = pd.read_csv(csv_path, sep=";", encoding="latin-1", dtype=str, on_bad_lines="skip")
    except Exception as e:
        print(f"    [!] Erro lendo {fn}: {e}")
        return 0

    upper_cols = {c.upper().strip(): c for c in df.columns}
    uf_key = upper_cols.get("SG_UF")
    if uf_key:
        df = df[df[uf_key].str.strip().isin(UFS)]
        if df.empty:
            return 0

    available = {}
    for csv_col, db_col in mapping["columns"].items():
        real = upper_cols.get(csv_col.upper())
        if real:
            available[real] = db_col
    if len(available) < 3:
        return 0

    subset = df[list(available.keys())].rename(columns=available)
    for col in subset.columns:
        if col in INT_COLS:
            subset[col] = pd.to_numeric(subset[col], errors="coerce")

    subset.to_sql(mapping["table"], conn, if_exists="append", index=False,
                  method="multi", chunksize=500)
    return len(subset)


def create_views(conn):
    conn.execute("""
        CREATE VIEW IF NOT EXISTS vw_espectro_zona AS
        SELECT ano_eleicao, sg_uf, cd_municipio, nr_zona,
          CASE
            WHEN sg_partido IN ('PL','PP','REPUBLICANOS','UNIAO','PSD','NOVO') THEN 'DIREITA'
            WHEN sg_partido IN ('MDB','PSDB','CIDADANIA','PODEMOS','SOLIDARIEDADE') THEN 'CENTRO'
            WHEN sg_partido IN ('PT','PSOL','PCdoB','PDT','PSB','PV','REDE') THEN 'ESQUERDA'
            ELSE 'OUTRO'
          END as espectro,
          SUM(qt_votos) as total_votos
        FROM votacao_secao GROUP BY 1, 2, 3, 4, 5
    """)
    conn.commit()
    print("  [OK] View vw_espectro_zona criada")


def main():
    print("=" * 60)
    print("RADAR ELEITORAL - Download TSE + Importacao SQLite")
    print("=" * 60)

    print("\n[1/3] DOWNLOAD DOS DATASETS TSE\n")
    download_datasets()

    print("[2/3] CRIANDO BANCO SQLite\n")
    if os.path.exists(DB_PATH):
        size_mb = os.path.getsize(DB_PATH) / 1024 / 1024
        print(f"  [!] Banco ja existe ({size_mb:.1f}MB). Nao sera apagado para evitar perda de dados. Abortando.")
        sys.exit(1)

    conn = sqlite3.connect(DB_PATH)
    conn.executescript(SCHEMA)
    print(f"  [OK] Banco criado em {DB_PATH}")

    print("\n[3/3] IMPORTANDO DADOS (filtro: RJ + SP)\n")
    total_rows = 0
    all_csvs = glob.glob(os.path.join(DADOS_DIR, "**", "*.csv"), recursive=True)
    print(f"  Encontrados {len(all_csvs)} arquivos CSV\n")

    for csv_path in sorted(all_csvs):
        fn = os.path.basename(csv_path)
        mapping = detect_mapping(fn)
        if not mapping:
            continue
        print(f"  {fn} -> {mapping['table']}...", end=" ", flush=True)
        n = import_csv(csv_path, conn, mapping)
        total_rows += n
        print(f"{n:,} linhas")

    try:
        dupes = conn.execute(
            "SELECT sq_candidato, COUNT(*) c FROM candidatos GROUP BY sq_candidato HAVING c > 1"
        ).fetchall()
        if dupes:
            conn.execute(
                "DELETE FROM candidatos WHERE id NOT IN (SELECT MIN(id) FROM candidatos GROUP BY sq_candidato)"
            )
            conn.commit()
            print(f"\n  [OK] {len(dupes)} candidatos duplicados removidos")
    except Exception:
        pass

    print()
    create_views(conn)

    print("\n" + "=" * 60)
    print("RESUMO")
    print("=" * 60)
    for table in ["candidatos", "votacao_secao", "locais_votacao", "perfil_eleitorado"]:
        count = conn.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0]
        print(f"  {table}: {count:,} registros")

    size_mb = os.path.getsize(DB_PATH) / 1024 / 1024
    print(f"\n  Banco: {DB_PATH} ({size_mb:.1f}MB)")
    print(f"  Total importado: {total_rows:,} linhas")

    print("\n  Top 5 partidos RJ (votos 2024):")
    rows = conn.execute("""
        SELECT sg_partido, SUM(qt_votos) as total
        FROM votacao_secao WHERE sg_uf='RJ' AND ano_eleicao=2024
        GROUP BY sg_partido ORDER BY total DESC LIMIT 5
    """).fetchall()
    for p, v in rows:
        print(f"    {p}: {v:,}")

    conn.close()
    print("\n[DONE] Pronto! Proximo passo: geocodificar locais de votacao.")


if __name__ == "__main__":
    main()
