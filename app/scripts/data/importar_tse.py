# Importador de dados abertos do TSE (candidatos, locais de votacao, perfil do
# eleitorado e votacao por secao) para o banco do Radar Eleitoral.
#
# Versao "mem safe": baixa o ZIP para disco e le o CSV em chunks — funciona com
# arquivos de votacao grandes (SP ~2GB) sem estourar memoria.
#
# Uso:
#   python importar_tse.py --ufs RJ SP MG --anos 2022 2024
#
# Requer DATABASE_URL no ambiente ou em .env (ver db.py).
import os
import csv
import io
import zipfile
import argparse
import tempfile

import requests
from psycopg2.extras import execute_values

from db import connect

# Diretorio de temporarios configuravel (ZIPs do TSE chegam a 2GB)
_tmp_override = os.environ.get("RADAR_TMP_DIR")
if _tmp_override:
    os.makedirs(_tmp_override, exist_ok=True)
    tempfile.tempdir = _tmp_override

TSE_BASE = "https://cdn.tse.jus.br/estatistica/sead/odsele"
TSE_ENCODING = "latin-1"
SEP = ";"


def get_url(tabela: str, ano: int, uf: str) -> str:
    if tabela == "locais":
        return f"{TSE_BASE}/eleitorado_locais_votacao/eleitorado_local_votacao_{ano}.zip"
    if tabela == "candidatos":
        return f"{TSE_BASE}/consulta_cand/consulta_cand_{ano}.zip"
    if tabela == "perfil":
        return f"{TSE_BASE}/perfil_eleitorado/perfil_eleitorado_{ano}.zip"
    if tabela == "votacao":
        # votacao_secao (por UF) tem os votos nominais de fato;
        # detalhe_votacao_secao NAO tem — foi a causa do bug de votos zerados.
        return f"{TSE_BASE}/votacao_secao/votacao_secao_{ano}_{uf.upper()}.zip"
    return ""


def baixar_zip_para_disco(url: str, label: str) -> str:
    print(f"  Baixando {label} de {url}...")
    r = requests.get(url, timeout=120, stream=True)
    r.raise_for_status()

    fd, path = tempfile.mkstemp(suffix=".zip")
    with os.fdopen(fd, "wb") as f:
        for chunk in r.iter_content(chunk_size=1024 * 1024 * 5):
            f.write(chunk)
    return path


def yield_csv_batches_do_zip(zip_path: str, uf: str, batch_size=10000):
    with zipfile.ZipFile(zip_path) as z:
        candidatos = [n for n in z.namelist() if n.upper().endswith(f"_{uf.upper()}.CSV")]
        if not candidatos:
            candidatos = [n for n in z.namelist() if n.lower().endswith(".csv")]
        if not candidatos:
            print("    Nenhum CSV encontrado no ZIP.")
            return

        arquivo = candidatos[0]
        print(f"    Lendo {arquivo} em chunks...")
        with z.open(arquivo) as f:
            text_stream = io.TextIOWrapper(f, encoding=TSE_ENCODING, errors="replace")
            reader = csv.DictReader(text_stream, delimiter=SEP)
            batch = []
            for row in reader:
                row_lower = {
                    k.lower(): (v.strip() if isinstance(v, str) else v) or None
                    for k, v in row.items()
                }
                sg_uf = row_lower.get("sg_uf", "")
                if sg_uf and sg_uf.upper() != uf.upper():
                    continue

                batch.append(row_lower)
                if len(batch) >= batch_size:
                    yield batch
                    batch = []
            if batch:
                yield batch


def fast_insert(conn, tabela: str, registros: list[dict]):
    if not registros:
        return 0
    keys = list(registros[0].keys())
    columns = ",".join(keys)
    values = [tuple(r[k] for k in keys) for r in registros]
    query = f"INSERT INTO {tabela} ({columns}) VALUES %s"
    with conn.cursor() as cur:
        execute_values(cur, query, values, page_size=10000)
    return len(registros)


def transformar_locais(rows: list[dict], uf: str, ano: int) -> list[dict]:
    result = []
    for r in rows:
        try:
            lat = r.get("latitude") or r.get("lat")
            lon = r.get("longitude") or r.get("lon") or r.get("lng")
            try:
                lat = float(str(lat).replace(",", ".")) if lat else None
                lon = float(str(lon).replace(",", ".")) if lon else None
            except (ValueError, TypeError):
                lat = lon = None

            result.append({
                "ano_eleicao": ano,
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
        except (ValueError, TypeError):
            continue
    return result


def transformar_candidatos(rows: list[dict], uf: str, ano: int) -> list[dict]:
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

            cd_mun = 0
            if "cd_municipio" in r and r["cd_municipio"]:
                cd_mun = int(r["cd_municipio"])

            result.append({
                "ano_eleicao": ano,
                "sg_uf": uf.upper(),
                "cd_municipio": cd_mun,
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
        except (ValueError, TypeError):
            continue
    return result


def transformar_perfil(rows: list[dict], uf: str, ano: int) -> list[dict]:
    result = []
    for r in rows:
        try:
            result.append({
                "ano_eleicao": ano,
                "sg_uf": uf.upper(),
                "cd_municipio": int(r.get("cd_municipio") or 0),
                "nr_zona": int(r.get("nr_zona") or 0),
                "nr_secao": int(r.get("nr_secao") or 0) if r.get("nr_secao") else None,
                "ds_faixa_etaria": r.get("ds_faixa_etaria") or "",
                "ds_genero": r.get("ds_genero") or "",
                "ds_grau_escolaridade": r.get("ds_grau_escolaridade") or "",
                "qt_eleitores": int(r.get("qt_eleitores_perfil") or r.get("qt_eleitores") or 0),
            })
        except (ValueError, TypeError):
            continue
    return result


def transformar_votacao(rows: list[dict], uf: str, ano: int) -> list[dict]:
    result = []
    for r in rows:
        try:
            result.append({
                "ano_eleicao": ano,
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
        except (ValueError, TypeError):
            continue
    return result


TABELAS_CONFIG = {
    "locais": ("tse_locais_votacao", transformar_locais),
    "candidatos": ("tse_candidatos", transformar_candidatos),
    "perfil": ("tse_perfil_eleitorado", transformar_perfil),
    "votacao": ("tse_votacao_secao", transformar_votacao),
}


def importar(ufs: list[str], anos: list[int]):
    conn = connect()
    conn.autocommit = True
    cur = conn.cursor()

    for ano in anos:
        for uf in ufs:
            print(f"\n====== {uf} - {ano} ======")

            for tab_key in ["candidatos", "locais", "perfil", "votacao"]:
                tab_name = TABELAS_CONFIG[tab_key][0]
                print(f"[{uf}-{ano}] Limpando tabela {tab_name}...", end="", flush=True)
                cur.execute(
                    f"DELETE FROM {tab_name} WHERE sg_uf=%s AND ano_eleicao=%s", (uf, ano)
                )
                print(f" {cur.rowcount} deletados.")

            for tabela_key in ["candidatos", "locais", "perfil", "votacao"]:
                tabela_supabase, transformador = TABELAS_CONFIG[tabela_key]
                url = get_url(tabela_key, ano, uf)

                try:
                    zip_path = baixar_zip_para_disco(url, tabela_key)

                    total_lidos = 0
                    total_inseridos = 0

                    for batch_rows in yield_csv_batches_do_zip(zip_path, uf, batch_size=20000):
                        total_lidos += len(batch_rows)
                        transformados = transformador(batch_rows, uf, ano)
                        inseridos = fast_insert(conn, tabela_supabase, transformados)
                        total_inseridos += inseridos
                        print(f"    ... inserido chunk: lidos {total_lidos:,} | no DB: {total_inseridos:,}")

                    print(f"  -> Concluido {tabela_key}! Total inserido: {total_inseridos:,}")

                    os.remove(zip_path)
                except requests.exceptions.HTTPError as e:
                    if e.response is not None and e.response.status_code == 404:
                        print(f"  -> Arquivo nao encontrado (404) para {tabela_key} {uf} {ano}.")
                    else:
                        print(f"  ERRO HTTP: {e}")
                except Exception as e:
                    print(f"  ERRO GERAL: {e}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--ufs", nargs="+", required=True, help="UFs a importar, ex.: RJ SP MG")
    parser.add_argument("--anos", nargs="+", type=int, default=[2022, 2024])
    args = parser.parse_args()
    importar([uf.upper() for uf in args.ufs], args.anos)
