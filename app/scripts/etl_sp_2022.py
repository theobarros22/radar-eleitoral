"""
ETL PIPELINE - SAO PAULO 2022
Radar Eleitoral | Volare Intelligence

Downloads TSE 2022 data for SP and imports into Supabase:
  1. Candidatos (todos os municipios SP)
  2. Votacao por secao SP
  3. Locais de votacao SP
  4. Perfil do eleitorado por secao SP

Usage:
    python etl_sp_2022.py
"""
from radar_secrets import SUPABASE_SERVICE_ROLE_KEY

import os
import csv
import json
import time
import zipfile
import requests
import tempfile
import shutil
from pathlib import Path
from typing import Generator

# ─── CONFIG ──────────────────────────────────────────────────────────────────

SUPABASE_URL = "https://oshiovjmopuyrxzborli.supabase.co"
SUPABASE_KEY = SUPABASE_SERVICE_ROLE_KEY

HEADERS = {
    "apikey": SUPABASE_KEY,
    "Authorization": f"Bearer {SUPABASE_KEY}",
    "Content-Type": "application/json",
    "Prefer": "resolution=ignore-duplicates",
}

UF = "SP"
ANO = 2022
BATCH_SIZE = 500
WORK_DIR = Path(os.environ.get("RADAR_ETL_SP_2022_WORK_DIR", r"E:\RADAR ELEITORAL\etl_sp_2022"))
WORK_DIR.mkdir(exist_ok=True, parents=True)

URLS = {
    "candidatos":     "https://cdn.tse.jus.br/estatistica/sead/odsele/consulta_cand/consulta_cand_2022.zip",
    "votacao_secao":  "https://cdn.tse.jus.br/estatistica/sead/odsele/votacao_secao/votacao_secao_2022_SP.zip",
    "locais_votacao": "https://cdn.tse.jus.br/estatistica/sead/odsele/eleitorado_locais_votacao/eleitorado_local_votacao_2022.zip",
    "perfil_secao":   "https://cdn.tse.jus.br/estatistica/sead/odsele/perfil_eleitor_secao/perfil_eleitor_secao_2022_SP.zip",
}

CARGO_TEXTO_PARA_CODIGO = {
    "PRESIDENTE": 1,
    "GOVERNADOR": 3,
    "SENADOR": 5,
    "DEPUTADO FEDERAL": 6,
    "DEPUTADO ESTADUAL": 7,
    "DEPUTADO DISTRITAL": 8,
    "PREFEITO": 11,
    "VEREADOR": 13,
}

# ─── HELPERS ─────────────────────────────────────────────────────────────────

def download(name: str, url: str) -> Path:
    dest = WORK_DIR / f"{name}.zip"
    if dest.exists():
        print(f"  [cache] {name}.zip ja existe, pulando download")
        return dest
    print(f"  Baixando {name}... ", end="", flush=True)
    with requests.get(url, stream=True, timeout=600) as r:
        r.raise_for_status()
        total = int(r.headers.get("content-length", 0))
        downloaded = 0
        with open(dest, "wb") as f:
            for chunk in r.iter_content(chunk_size=1024 * 256):
                f.write(chunk)
                downloaded += len(chunk)
                if total:
                    pct = downloaded * 100 // total
                    print(f"\r  Baixando {name}... {pct}%", end="", flush=True)
    print(f"\r  Baixando {name}... OK ({dest.stat().st_size // 1024 // 1024} MB)")
    return dest


def extract_csv(zip_path: Path, uf_filter: str = None) -> Path:
    out_dir = WORK_DIR / zip_path.stem
    out_dir.mkdir(exist_ok=True)
    with zipfile.ZipFile(zip_path) as z:
        csvs = [n for n in z.namelist() if n.lower().endswith(".csv")]
        if uf_filter:
            csvs = [n for n in csvs if f"_{uf_filter}" in n.upper() or f"_{uf_filter.lower()}" in n]
        if not csvs:
            csvs_all = [n for n in z.namelist() if n.lower().endswith(".csv")]
            raise ValueError(f"CSV para {uf_filter} nao encontrado. Disponiveis: {csvs_all[:5]}")
        target = csvs[0]
        dest = out_dir / Path(target).name
        if not dest.exists():
            print(f"  Extraindo {target}...")
            z.extract(target, out_dir)
            extracted = out_dir / target
            if extracted != dest and extracted.exists():
                extracted.rename(dest)
        return dest


def read_csv_tse(path: Path) -> Generator[dict, None, None]:
    with open(path, encoding="latin-1", errors="replace") as f:
        reader = csv.DictReader(f, delimiter=";")
        for row in reader:
            yield {k.strip(): v.strip() for k, v in row.items()}


def upsert_batch(table: str, rows: list) -> int:
    resp = requests.post(
        f"{SUPABASE_URL}/rest/v1/{table}",
        headers=HEADERS,
        json=rows,
        timeout=60,
    )
    if resp.status_code not in (200, 201):
        print(f"\n  ERRO {resp.status_code} em {table}: {resp.text[:200]}")
        return 0
    return len(rows)


def process_in_batches(table: str, generator, transform_fn, label: str):
    batch = []
    total = 0
    skipped = 0
    for raw in generator:
        row = transform_fn(raw)
        if row is None:
            skipped += 1
            continue
        batch.append(row)
        if len(batch) >= BATCH_SIZE:
            total += upsert_batch(table, batch)
            batch = []
            print(f"\r  {label}: {total} registros importados...", end="", flush=True)
            time.sleep(0.05)
    if batch:
        total += upsert_batch(table, batch)
    print(f"\r  {label}: {total} importados, {skipped} ignorados")
    return total


def _resolver_cargo(row: dict):
    ds_cargo_raw = (row.get("DS_CARGO") or row.get("NM_CARGO") or "").strip()
    cd_cargo_raw = row.get("CD_CARGO")

    cd_cargo = None
    if cd_cargo_raw not in (None, ""):
        try:
            cd_cargo = int(cd_cargo_raw)
        except (ValueError, TypeError):
            cd_cargo = None

    if cd_cargo is None and ds_cargo_raw:
        cd_cargo = CARGO_TEXTO_PARA_CODIGO.get(ds_cargo_raw.upper())

    if cd_cargo is not None:
        return cd_cargo, (ds_cargo_raw or None), "validado"
    return None, (ds_cargo_raw or None), "cargo_desconhecido"


# ─── STEP 1: CANDIDATOS SP 2022 ──────────────────────────────────────────────

def transform_candidato(row: dict):
    if row.get("SG_UF", "").upper() != UF:
        return None
    if not row.get("NM_CANDIDATO"):
        return None
    
    # IMPORTANTE: Filtrando apenas Deputado Federal (6)
    try:
        cd_cargo = int(row.get("CD_CARGO", 0) or 0)
    except ValueError:
        cd_cargo = 0
        
    if cd_cargo != 6:
        return None
        
    try:
        votos = int(row.get("QT_VOTOS_NOMINAIS", "0").replace(".", "") or 0)
    except ValueError:
        votos = 0
    try:
        cd_mun = int(row.get("SG_UE") or row.get("CD_MUNICIPIO") or 0) or None
    except ValueError:
        cd_mun = None
    return {
        "ano_eleicao": ANO,
        "sg_uf": UF,
        "cd_municipio": cd_mun,
        "cd_cargo": cd_cargo,
        "ds_cargo": row.get("DS_CARGO", "")[:50],
        "nr_candidato": row.get("NR_CANDIDATO", "")[:10],
        "nm_candidato": row.get("NM_CANDIDATO", "")[:200],
        "nm_urna": row.get("NM_URNA_CANDIDATO", "")[:100],
        "sg_partido": row.get("SG_PARTIDO", "")[:20],
        "nr_partido": int(row.get("NR_PARTIDO", 0) or 0),
        "ds_situacao_candidatura": row.get("DS_SITUACAO_CANDIDATURA", "")[:50],
        "ds_sit_tot_turno": row.get("DS_SIT_TOT_TURNO", "")[:50],
        "qt_votos_nominais": votos,
    }


def etl_candidatos():
    print("\n[1/4] CANDIDATOS SP 2022 (Deputados Federais)")
    zp = download("candidatos", URLS["candidatos"])
    csv_path = extract_csv(zp, UF)
    gen = read_csv_tse(csv_path)
    return process_in_batches("tse_candidatos", gen, transform_candidato, "Candidatos SP")


# ─── STEP 2: VOTACAO POR SECAO SP 2022 ───────────────────────────────────────

def transform_votacao(row: dict):
    cd_cargo, ds_cargo, status_cargo = _resolver_cargo(row)

    sq_candidato = None
    sq_raw = row.get("SQ_CANDIDATO")
    if sq_raw not in (None, ""):
        try:
            sq_candidato = int(sq_raw)
        except (ValueError, TypeError):
            sq_candidato = None

    nr_votavel = row.get("NR_VOTAVEL", row.get("NR_CANDIDATO", "")).strip()
    nm_votavel = row.get("NM_VOTAVEL", row.get("NM_CANDIDATO", "")).strip()
    if not nr_votavel and not nm_votavel:
        return None
    try:
        qt_votos = int(row.get("QT_VOTOS", "0").replace(".", "") or 0)
    except ValueError:
        qt_votos = 0
    if qt_votos == 0:
        return None
    try:
        cd_mun = int(row.get("CD_MUNICIPIO", 0) or 0)
    except ValueError:
        cd_mun = 0
    return {
        "ano_eleicao": ANO,
        "nr_turno": int(row.get("NR_TURNO", 1) or 1),
        "sg_uf": UF,
        "cd_municipio": cd_mun,
        "nr_zona": int(row.get("NR_ZONA", 0) or 0),
        "nr_secao": int(row.get("NR_SECAO", 0) or 0),
        "nr_candidato": nr_votavel[:10],
        "nm_candidato": nm_votavel[:200],
        "sg_partido": row.get("SG_PARTIDO", "")[:20],
        "qt_votos": qt_votos,
        "cd_cargo": cd_cargo,
        "ds_cargo": ds_cargo,
        "sq_candidato": sq_candidato,
        "status_cargo": status_cargo,
    }


def etl_votacao_secao():
    print("\n[2/4] VOTACAO POR SECAO SP 2022 (Deputados Federais)")
    zp = download("votacao_secao", URLS["votacao_secao"])
    out_dir = WORK_DIR / "votacao_secao"
    out_dir.mkdir(exist_ok=True)
    total = 0
    with zipfile.ZipFile(zp) as z:
        csvs = [n for n in z.namelist() if n.lower().endswith(".csv")]
        print(f"  Arquivos no zip: {csvs}")
        for csv_name in csvs:
            csv_dest = out_dir / Path(csv_name).name
            if not csv_dest.exists():
                print(f"  Extraindo {csv_name}...")
                with z.open(csv_name) as src, open(csv_dest, "wb") as dst:
                    shutil.copyfileobj(src, dst)
            total += process_in_batches(
                "tse_votacao_secao",
                read_csv_tse(csv_dest),
                transform_votacao,
                f"Votacao {Path(csv_name).name}"
            )
    return total


# ─── STEP 3: LOCAIS DE VOTACAO SP 2022 ───────────────────────────────────────

def transform_local(row: dict):
    if row.get("SG_UF", "").upper() != UF:
        return None
    try:
        lat = float(row.get("NR_LATITUDE", "").replace(",", ".") or 0) or None
        lon = float(row.get("NR_LONGITUDE", "").replace(",", ".") or 0) or None
    except ValueError:
        lat = lon = None
    try:
        cd_mun = int(row.get("CD_MUNICIPIO", 0) or 0)
    except ValueError:
        cd_mun = 0
    return {
        "ano_eleicao": ANO,
        "sg_uf": UF,
        "cd_municipio": cd_mun,
        "nm_municipio": row.get("NM_MUNICIPIO", "")[:200],
        "nr_zona": int(row.get("NR_ZONA", 0) or 0),
        "nr_secao": int(row.get("NR_SECAO", 0) or 0) or None,
        "nm_local": row.get("NM_LOCAL_VOTACAO", "")[:300],
        "ds_endereco": row.get("DS_ENDERECO", ""),
        "latitude": lat,
        "longitude": lon,
        "qtd_secoes": int(row.get("QT_SECOES", 1) or 1),
    }


def etl_locais():
    print("\n[3/4] LOCAIS DE VOTACAO SP 2022")
    zp = download("locais_votacao", URLS["locais_votacao"])
    csv_path = extract_csv(zp, None)
    gen = read_csv_tse(csv_path)
    return process_in_batches("tse_locais_votacao", gen, transform_local, "Locais SP")


# ─── STEP 4: PERFIL DO ELEITORADO SP 2022 ────────────────────────────────────

def transform_perfil(row: dict):
    try:
        qt = int(row.get("QT_ELEITORES_PERFIL", "0").replace(".", "") or 0)
    except ValueError:
        qt = 0
    try:
        cd_mun = int(row.get("CD_MUNICIPIO", 0) or 0)
    except ValueError:
        cd_mun = 0
    return {
        "ano_eleicao": ANO,
        "sg_uf": UF,
        "cd_municipio": cd_mun,
        "nr_zona": int(row.get("NR_ZONA", 0) or 0),
        "nr_secao": int(row.get("NR_SECAO", 0) or 0) or None,
        "ds_faixa_etaria": row.get("DS_FAIXA_ETARIA", "")[:30],
        "ds_genero": row.get("DS_GENERO", "")[:20],
        "ds_grau_escolaridade": row.get("DS_GRAU_ESCOLARIDADE", "")[:50],
        "qt_eleitores": qt,
    }


def etl_perfil():
    print("\n[4/4] PERFIL DO ELEITORADO SP 2022")
    zp = download("perfil_secao", URLS["perfil_secao"])
    out_dir = WORK_DIR / "perfil_secao"
    out_dir.mkdir(exist_ok=True)
    total = 0
    with zipfile.ZipFile(zp) as z:
        csvs = [n for n in z.namelist() if n.lower().endswith(".csv")]
        for csv_name in csvs:
            csv_dest = out_dir / Path(csv_name).name
            if not csv_dest.exists():
                print(f"  Extraindo {csv_name}...")
                with z.open(csv_name) as src, open(csv_dest, "wb") as dst:
                    shutil.copyfileobj(src, dst)
            total += process_in_batches(
                "tse_perfil_eleitorado",
                read_csv_tse(csv_dest),
                transform_perfil,
                f"Perfil {Path(csv_name).name}"
            )
    return total


# ─── VERIFICACAO FINAL ────────────────────────────────────────────────────────

def verificar():
    print("\n[CHECK] Verificando contagens no banco...")
    tabelas = [
        ("tse_candidatos", f"sg_uf=eq.{UF}&ano_eleicao=eq.{ANO}&cd_cargo=eq.6"),
        ("tse_votacao_secao", f"sg_uf=eq.{UF}&ano_eleicao=eq.{ANO}"),
        ("tse_locais_votacao", f"sg_uf=eq.{UF}&ano_eleicao=eq.{ANO}"),
        ("tse_perfil_eleitorado", f"sg_uf=eq.{UF}&ano_eleicao=eq.{ANO}"),
    ]
    for table, params in tabelas:
        resp = requests.get(
            f"{SUPABASE_URL}/rest/v1/{table}?{params}&limit=1",
            headers={**HEADERS, "Prefer": "count=exact", "Range-Unit": "items", "Range": "0-0"},
        )
        cr = resp.headers.get("Content-Range", "?")
        print(f"  {table}: {cr}")


# ─── MAIN ─────────────────────────────────────────────────────────────────────

if __name__ == "__main__":
    print("=" * 60)
    print(f"  RADAR ELEITORAL — ETL {UF} {ANO}")
    print(f"  Destino: {SUPABASE_URL}")
    print(f"  Work dir: {WORK_DIR}")
    print("=" * 60)

    etl_candidatos()
    etl_votacao_secao()
    etl_locais()
    etl_perfil()
    verificar()

    print("\nPipeline SP 2022 concluido!")
