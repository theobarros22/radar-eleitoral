#!/usr/bin/env python3
"""
Import robusto: baixa ZIP para disco, extrai CSV, processa em chunks.
Não carrega tudo na memória de uma vez.
"""
import os, sys, csv, io, zipfile, time, requests, argparse, tempfile
from pathlib import Path
from datetime import datetime
sys.stdout.reconfigure(encoding='utf-8')

try:
    from supabase import create_client
    from dotenv import load_dotenv
except ImportError:
    os.system("pip install supabase python-dotenv --break-system-packages -q")
    from supabase import create_client
    from dotenv import load_dotenv

load_dotenv(Path(__file__).parent / ".env")
SUPABASE_URL = os.getenv("SUPABASE_URL", "https://oshiovjmopuyrxzborli.supabase.co")
SUPABASE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY", "")
BATCH = 300
ANO  = 2024

URLS = {
    "candidatos": "https://cdn.tse.jus.br/estatistica/sead/odsele/consulta_cand/consulta_cand_2024.zip",
    "votacao":    "https://cdn.tse.jus.br/estatistica/sead/odsele/detalhe_votacao_secao/detalhe_votacao_secao_2024.zip",
}

def baixar_para_disco(url, label):
    """Baixa ZIP para arquivo temporário no disco — sem carregar na RAM."""
    tmp = tempfile.NamedTemporaryFile(delete=False, suffix=".zip", prefix=f"tse_{label}_")
    print(f"  Baixando {label} -> {tmp.name}")
    r = requests.get(url, stream=True, timeout=120)
    r.raise_for_status()
    total = int(r.headers.get("content-length", 0))
    baixado = 0
    for chunk in r.iter_content(chunk_size=512 * 1024):  # 512KB chunks
        tmp.write(chunk)
        baixado += len(chunk)
        if total:
            pct = baixado * 100 // total
            print(f"    {pct}% ({baixado // 1024 // 1024}MB / {total // 1024 // 1024}MB)", end="\r")
    tmp.flush()
    tmp.close()
    print(f"\n    Download completo: {baixado // 1024 // 1024}MB")
    return tmp.name

def extrair_csv_do_zip(zip_path, uf):
    """Extrai CSV do UF direto para arquivo temporário."""
    with zipfile.ZipFile(zip_path) as z:
        arquivos = [n for n in z.namelist()
                    if n.upper().endswith(f"_{uf.upper()}.CSV")]
        if not arquivos:
            # Tentar arquivo único Brasil
            arquivos = [n for n in z.namelist() if n.lower().endswith(".csv")]
        if not arquivos:
            return None
        arquivo = arquivos[0]
        print(f"    Extraindo {arquivo}...")
        tmp = tempfile.NamedTemporaryFile(delete=False, suffix=".csv",
                                          prefix=f"tse_{uf}_", mode='wb')
        with z.open(arquivo) as f:
            tmp.write(f.read())
        tmp.close()
        return tmp.name

def processar_candidatos(csv_path, uf, supabase):
    """Lê CSV de candidatos em chunks e faz upsert."""
    total = 0
    erros = 0
    batch = []
    with open(csv_path, encoding='latin-1', errors='replace') as f:
        reader = csv.DictReader(f, delimiter=';')
        for row in reader:
            sg_uf = row.get("SG_UF", "").strip().upper()
            if sg_uf != uf.upper():
                continue
            ds_cargo = str(row.get("DS_CARGO", "")).upper()
            if   "VEREADOR"         in ds_cargo: cd_cargo = 13
            elif "PREFEITO"         in ds_cargo: cd_cargo = 11
            elif "DEPUTADO FEDERAL" in ds_cargo: cd_cargo = 6
            elif "DEPUTADO ESTADUAL"in ds_cargo: cd_cargo = 7
            elif "GOVERNADOR"       in ds_cargo: cd_cargo = 3
            elif "SENADOR"          in ds_cargo: cd_cargo = 5
            else: cd_cargo = 11
            try:
                batch.append({
                    "ano_eleicao":       int(row.get("ANO_ELEICAO") or ANO),
                    "sg_uf":             uf.upper(),
                    "cd_municipio":      int(row.get("CD_MUNICIPIO") or 0),
                    "cd_cargo":          cd_cargo,
                    "ds_cargo":          row.get("DS_CARGO","")[:100],
                    "nr_candidato":      str(row.get("NR_CANDIDATO",""))[:20],
                    "nm_candidato":      row.get("NM_CANDIDATO","")[:200],
                    "nm_urna":           row.get("NM_URNA_CANDIDATO","")[:100],
                    "sg_partido":        row.get("SG_PARTIDO","")[:20],
                    "nr_partido":        int(row.get("NR_PARTIDO") or 0),
                    "ds_sit_tot_turno":  row.get("DS_SIT_TOT_TURNO","")[:100],
                    "qt_votos_nominais": int(row.get("QT_VOTOS_NOMINAIS") or 0),
                })
            except Exception:
                erros += 1
                continue
            if len(batch) >= BATCH:
                try:
                    supabase.table("tse_candidatos").upsert(batch).execute()
                    total += len(batch)
                    print(f"    {total:,} candidatos inseridos", end="\r")
                except Exception as e:
                    print(f"\n    Erro batch: {e}")
                    erros += 1
                batch = []
    if batch:
        try:
            supabase.table("tse_candidatos").upsert(batch).execute()
            total += len(batch)
        except Exception as e:
            erros += 1
    print(f"\n    OK: {total:,} candidatos | {erros} erros")
    return total

def processar_votacao(csv_path, uf, supabase):
    """Lê CSV de votação em chunks e faz upsert."""
    total = 0
    erros = 0
    batch = []
    with open(csv_path, encoding='latin-1', errors='replace') as f:
        reader = csv.DictReader(f, delimiter=';')
        for row in reader:
            sg_uf = row.get("SG_UF", "").strip().upper()
            if sg_uf != uf.upper():
                continue
            try:
                batch.append({
                    "ano_eleicao":  int(row.get("ANO_ELEICAO") or ANO),
                    "nr_turno":     int(row.get("NR_TURNO") or 1),
                    "sg_uf":        uf.upper(),
                    "cd_municipio": int(row.get("CD_MUNICIPIO") or 0),
                    "nr_zona":      int(row.get("NR_ZONA") or 0),
                    "nr_secao":     int(row.get("NR_SECAO") or 0) if row.get("NR_SECAO") else None,
                    "nr_candidato": str(row.get("NR_VOTAVEL",""))[:20],
                    "nm_candidato": row.get("NM_VOTAVEL","")[:200],
                    "sg_partido":   row.get("SG_PARTIDO","")[:20],
                    "qt_votos":     int(row.get("QT_VOTOS") or 0),
                })
            except Exception:
                erros += 1
                continue
            if len(batch) >= BATCH:
                try:
                    supabase.table("tse_votacao_secao").upsert(batch).execute()
                    total += len(batch)
                    print(f"    {total:,} votos inseridos", end="\r")
                except Exception as e:
                    print(f"\n    Erro: {e}")
                    erros += 1
                batch = []
    if batch:
        try:
            supabase.table("tse_votacao_secao").upsert(batch).execute()
            total += len(batch)
        except Exception as e:
            erros += 1
    print(f"\n    OK: {total:,} votos | {erros} erros")
    return total

def importar(ufs, tabelas):
    supabase = create_client(SUPABASE_URL, SUPABASE_KEY)
    cache_zip = {}  # url -> caminho no disco

    for tabela_key in tabelas:
        url = URLS.get(tabela_key)
        if not url:
            print(f"Tabela desconhecida: {tabela_key}")
            continue

        # Download único por URL
        if url not in cache_zip:
            cache_zip[url] = baixar_para_disco(url, tabela_key)

        zip_path = cache_zip[url]

        for uf in ufs:
            print(f"\n[{uf}] -> tse_{tabela_key}")
            csv_path = extrair_csv_do_zip(zip_path, uf)
            if not csv_path:
                print(f"  CSV não encontrado para {uf}")
                continue
            if tabela_key == "candidatos":
                processar_candidatos(csv_path, uf, supabase)
            elif tabela_key == "votacao":
                processar_votacao(csv_path, uf, supabase)
            os.unlink(csv_path)  # libera disco

    # Limpar ZIPs
    for path in cache_zip.values():
        try: os.unlink(path)
        except: pass

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--ufs",     nargs="+", default=["PR"])
    parser.add_argument("--tabelas", nargs="+", default=["candidatos", "votacao"])
    args = parser.parse_args()
    print(f"UFs: {args.ufs} | Tabelas: {args.tabelas}")
    importar([u.upper() for u in args.ufs], args.tabelas)

if __name__ == "__main__":
    main()
