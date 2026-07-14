#!/usr/bin/env python3
"""
Importa dados TSE de novos estados direto para o Supabase.
Baixa CSVs oficiais do repositório TSE (dados.tse.jus.br) e faz upsert.

Uso:
  pip install requests supabase python-dotenv --break-system-packages
  python importar_estados_tse.py --ufs PR MG
  python importar_estados_tse.py --ufs PR MG --tabelas locais candidatos perfil votacao

Variáveis de ambiente necessárias (arquivo .env na mesma pasta ou exportadas):
  SUPABASE_URL=https://oshiovjmopuyrxzborli.supabase.co
  SUPABASE_SERVICE_ROLE_KEY=<pegar em Settings → API → service_role>
"""

import os
import sys
import csv
import io
import zipfile
import argparse
import requests
from pathlib import Path
from datetime import datetime

try:
    from supabase import create_client
    from dotenv import load_dotenv
except ImportError:
    print("Instale: pip install supabase python-dotenv requests --break-system-packages")
    sys.exit(1)

# ---- Config ----
load_dotenv(Path(__file__).parent / ".env")
load_dotenv(Path(__file__).parent.parent / ".env")

SUPABASE_URL = os.getenv("SUPABASE_URL", "https://oshiovjmopuyrxzborli.supabase.co")
SUPABASE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY", "")
ANO = 2024
BATCH = 400

# URLs do repositório de dados TSE (eleições 2024)
TSE_BASE = "https://cdn.tse.jus.br/estatistica/sead/odsele"

URLS = {
    "locais": f"{TSE_BASE}/eleitorado_locais_votacao/eleitorado_local_votacao_2024.zip",
    "candidatos": f"{TSE_BASE}/consulta_cand/consulta_cand_2024.zip",
    "perfil": f"{TSE_BASE}/perfil_eleitorado/perfil_eleitorado_2024.zip",
    "votacao": f"{TSE_BASE}/detalhe_votacao_secao/detalhe_votacao_secao_2024.zip",
}

# Encoding dos CSVs do TSE
TSE_ENCODING = "latin-1"
SEP = ";"

def baixar_zip(url: str, label: str) -> bytes:
    print(f"  Baixando {label}...")
    r = requests.get(url, timeout=120, stream=True)
    r.raise_for_status()
    total = int(r.headers.get("content-length", 0))
    dados = b""
    baixado = 0
    for chunk in r.iter_content(chunk_size=1024 * 256):
        dados += chunk
        baixado += len(chunk)
        if total:
            pct = baixado * 100 // total
            print(f"    {pct}% ({baixado // 1024 // 1024} MB)", end="\r")
    print(f"    Concluído: {len(dados) // 1024 // 1024} MB")
    return dados

def ler_csv_do_zip(zip_bytes: bytes, uf: str, prefixo_arquivo: str) -> list[dict]:
    """Extrai CSV do ZIP e retorna linhas do UF especificado."""
    with zipfile.ZipFile(io.BytesIO(zip_bytes)) as z:
        # Encontra arquivo do UF (ex: perfil_eleitorado_locvot_2024_PR.csv)
        candidatos = [n for n in z.namelist() if n.upper().endswith(f"_{uf.upper()}.CSV") or n.upper().endswith(f"_{uf.upper()}.csv")]
        if not candidatos:
            # Tenta arquivo consolidado Brasil
            candidatos = [n for n in z.namelist() if n.lower().endswith(".csv")]
        if not candidatos:
            print(f"    Nenhum CSV encontrado no ZIP para {uf}")
            return []

        arquivo = candidatos[0]
        print(f"    Lendo {arquivo}...")
        with z.open(arquivo) as f:
            content = f.read().decode(TSE_ENCODING, errors="replace")
            reader = csv.DictReader(io.StringIO(content), delimiter=SEP)
            rows = []
            for row in reader:
                # Filtra UF se arquivo for Brasil completo
                sg_uf = row.get("SG_UF", row.get("sg_uf", ""))
                if sg_uf and sg_uf.upper() != uf.upper():
                    continue
                rows.append({k.lower(): (v.strip() if isinstance(v, str) else v) or None for k, v in row.items()})
            return rows

def upsert_batch(supabase, tabela: str, registros: list[dict], campo_conflito: str = None):
    total = 0
    erros = 0
    start = datetime.now()
    for i in range(0, len(registros), BATCH):
        batch = registros[i:i+BATCH]
        try:
            if campo_conflito:
                supabase.table(tabela).upsert(batch).execute()
            else:
                supabase.table(tabela).upsert(batch).execute()
            total += len(batch)
            elapsed = (datetime.now() - start).total_seconds()
            print(f"    {total:,}/{len(registros):,} ({total/(max(elapsed,1)):.0f}/s)", end="\r")
        except Exception as e:
            erros += 1
            print(f"\n    Erro batch {i}: {e}")
            if erros > 5:
                print("    Muitos erros, abortando.")
                break
    print(f"\n    OK {total:,} inseridos | {erros} erros")
    return total

# ---- Transformadores por tabela ----

def transformar_locais(rows: list[dict], uf: str) -> list[dict]:
    """Normaliza para tse_locais_votacao."""
    result = []
    for r in rows:
        try:
            lat = r.get("latitude") or r.get("lat") or r.get("nr_latitude")
            lon = r.get("longitude") or r.get("lon") or r.get("lng") or r.get("nr_longitude")
            try:
                lat = float(str(lat).replace(",", ".")) if lat else None
                lon = float(str(lon).replace(",", ".")) if lon else None
            except:
                lat = lon = None
            # TSE usa -1 para coordenada ausente; descarta valores fora do Brasil
            if lat is not None and (lat == -1 or not -35 <= lat <= 6):
                lat = None
            if lon is not None and (lon == -1 or not -75 <= lon <= -28):
                lon = None
            if lat is None or lon is None:
                lat = lon = None

            result.append({
                "ano_eleicao": ANO,
                "sg_uf": uf.upper(),
                "cd_municipio": int(r.get("cd_municipio") or r.get("cd_mun", 0) or 0),
                "nm_municipio": r.get("nm_municipio") or r.get("nm_mun") or "",
                "nr_zona": int(r.get("nr_zona") or 0),
                "nr_secao": None,
                "nm_local": r.get("nm_local_votacao") or r.get("nm_local") or "",
                "ds_endereco": r.get("ds_endereco") or "",
                "latitude": lat,
                "longitude": lon,
            })
        except Exception:
            continue
    return result

def transformar_candidatos(rows: list[dict], uf: str) -> list[dict]:
    result = []
    for r in rows:
        try:
            ds_cargo = str(r.get("ds_cargo") or "").upper()
            if "VEREADOR" in ds_cargo:
                cd_cargo = 13
            elif "PREFEITO" in ds_cargo:
                cd_cargo = 11
            elif "DEPUTADO FEDERAL" in ds_cargo:
                cd_cargo = 6
            elif "DEPUTADO ESTADUAL" in ds_cargo:
                cd_cargo = 7
            elif "GOVERNADOR" in ds_cargo:
                cd_cargo = 3
            elif "SENADOR" in ds_cargo:
                cd_cargo = 5
            elif "PRESIDENTE" in ds_cargo:
                cd_cargo = 1
            else:
                cd_cargo = 11

            result.append({
                "ano_eleicao": int(r.get("ano_eleicao") or ANO),
                "sg_uf": uf.upper(),
                "cd_municipio": int(r.get("cd_municipio") or r.get("sq_candidato", 0) or 0),
                "cd_cargo": cd_cargo,
                "ds_cargo": r.get("ds_cargo") or "",
                "nr_candidato": str(r.get("nr_candidato") or ""),
                "nm_candidato": r.get("nm_candidato") or "",
                "nm_urna": r.get("nm_urna_candidato") or r.get("nm_urna") or "",
                "sg_partido": r.get("sg_partido") or "",
                "nr_partido": int(r.get("nr_partido") or 0),
                "ds_sit_tot_turno": r.get("ds_sit_tot_turno") or "",
                "qt_votos_nominais": int(r.get("qt_votos_nominais") or 0),
            })
        except Exception:
            continue
    return result

def transformar_perfil(rows: list[dict], uf: str) -> list[dict]:
    result = []
    for r in rows:
        try:
            result.append({
                "ano_eleicao": int(r.get("ano_eleicao") or ANO),
                "sg_uf": uf.upper(),
                "cd_municipio": int(r.get("cd_municipio") or 0),
                "nr_zona": int(r.get("nr_zona") or 0),
                "nr_secao": int(r.get("nr_secao") or 0) if r.get("nr_secao") else None,
                "ds_faixa_etaria": r.get("ds_faixa_etaria") or "",
                "ds_genero": r.get("ds_genero") or "",
                "ds_grau_escolaridade": r.get("ds_grau_escolaridade") or "",
                "qt_eleitores": int(r.get("qt_eleitores_perfil") or r.get("qt_eleitores") or 0),
            })
        except Exception:
            continue
    return result

def transformar_votacao(rows: list[dict], uf: str) -> list[dict]:
    result = []
    for r in rows:
        try:
            result.append({
                "ano_eleicao": int(r.get("ano_eleicao") or ANO),
                "nr_turno": int(r.get("nr_turno") or 1),
                "sg_uf": uf.upper(),
                "cd_municipio": int(r.get("cd_municipio") or 0),
                "nr_zona": int(r.get("nr_zona") or 0),
                "nr_secao": int(r.get("nr_secao") or 0) if r.get("nr_secao") else None,
                "nr_candidato": str(r.get("nr_votavel") or r.get("nr_candidato") or ""),
                "nm_candidato": r.get("nm_votavel") or r.get("nm_candidato") or "",
                "sg_partido": r.get("sg_partido") or "",
                "qt_votos": int(r.get("qt_votos") or 0),
            })
        except Exception:
            continue
    return result

TABELAS_CONFIG = {
    "locais":      ("tse_locais_votacao",   transformar_locais,     URLS["locais"]),
    "candidatos":  ("tse_candidatos",       transformar_candidatos, URLS["candidatos"]),
    "perfil":      ("tse_perfil_eleitorado",transformar_perfil,     URLS["perfil"]),
    "votacao":     ("tse_votacao_secao",    transformar_votacao,    URLS["votacao"]),
}

def importar(ufs: list[str], tabelas: list[str]):
    if not SUPABASE_KEY or SUPABASE_KEY == "<pegar no Supabase Dashboard → Settings → API → service_role>":
        print("ERRO: SUPABASE_SERVICE_ROLE_KEY nao configurada.")
        print("Crie o arquivo app/scripts/.env com a chave service_role.")
        sys.exit(1)

    supabase = create_client(SUPABASE_URL, SUPABASE_KEY)

    # Cache dos ZIPs já baixados por URL
    cache: dict[str, bytes] = {}

    for tabela_key in tabelas:
        if tabela_key not in TABELAS_CONFIG:
            print(f"Tabela desconhecida: {tabela_key}")
            continue
        tabela_supabase, transformador, url = TABELAS_CONFIG[tabela_key]

        # Baixar ZIP uma vez
        if url not in cache:
            try:
                cache[url] = baixar_zip(url, tabela_key)
            except Exception as e:
                print(f"  Falha ao baixar {url}: {e}")
                continue

        for uf in ufs:
            print(f"\n[{uf.upper()}] -> {tabela_supabase}")
            rows = ler_csv_do_zip(cache[url], uf, tabela_key)
            if not rows:
                print(f"  Nenhum dado encontrado para {uf}")
                continue
            print(f"  {len(rows):,} registros lidos")
            transformados = transformador(rows, uf)
            print(f"  {len(transformados):,} registros transformados")
            upsert_batch(supabase, tabela_supabase, transformados)

def main():
    parser = argparse.ArgumentParser(description="Importa dados TSE para Supabase")
    parser.add_argument("--ufs", nargs="+", default=["PR"], help="Estados ex: PR MG GO RS")
    parser.add_argument("--tabelas", nargs="+", default=["locais", "candidatos", "perfil", "votacao"],
                        help="locais candidatos perfil votacao")
    args = parser.parse_args()
    print(f"UFs: {args.ufs} | Tabelas: {args.tabelas}")
    importar([uf.upper() for uf in args.ufs], args.tabelas)

if __name__ == "__main__":
    main()
