import os
import csv
import io
import zipfile
import argparse
import tempfile
import time
from pathlib import Path
import requests
import psycopg2
from psycopg2.extras import execute_values
from psycopg2.errors import QueryCanceled
from psycopg2 import OperationalError, InterfaceError
import csv as _csv
from radar_secrets import RADAR_DB_URL

# Configurações globais
TSE_BASE = "https://cdn.tse.jus.br/estatistica/sead/odsele"
TSE_ENCODING = "latin-1"
SEP = ";"
MAX_BATCH_SIZE = 50000
SLEEP_TIME = 3
TIMEOUT_SLEEP_TIME = 300  # 5 minutos
LOCAL_ZIP_DIR = os.environ.get("RADAR_LOCAL_ZIP_DIR", r"D:\PROJETO RADAR ELEITORAL\dados\tse_zips")

CARGO_TEXTO_PARA_CODIGO = {
    "PRESIDENTE": 1, "GOVERNADOR": 3, "SENADOR": 5, "DEPUTADO FEDERAL": 6,
    "DEPUTADO ESTADUAL": 7, "DEPUTADO DISTRITAL": 8, "PREFEITO": 11, "VEREADOR": 13,
}

_tmp_override = os.environ.get("RADAR_TMP_DIR")
if _tmp_override:
    os.makedirs(_tmp_override, exist_ok=True)
    tempfile.tempdir = _tmp_override

def connect():
    conn = psycopg2.connect(
        RADAR_DB_URL,
        keepalives=1,
        keepalives_idle=60,
        keepalives_interval=10,
        keepalives_count=5
    )
    # Autocommit FALSE pois nós gerenciaremos os commits explicitamente
    conn.autocommit = False 
    with conn.cursor() as cur:
        # Define um timeout alto como precaução, se der timeout, nosso try/except pega
        cur.execute("SET statement_timeout = '15min';")
    conn.commit()
    return conn

def baixar_zip_para_disco(url: str, label: str) -> str:
    filename = Path(url).name
    if LOCAL_ZIP_DIR:
        os.makedirs(LOCAL_ZIP_DIR, exist_ok=True)
        local_path = os.path.join(LOCAL_ZIP_DIR, filename)
        if os.path.exists(local_path) and os.path.getsize(local_path) > 0:
            print(f"  Reutilizando zip local: {local_path}")
            return local_path
        print(f"  Baixando {label} para cache local: {local_path}")
        r = requests.get(url, timeout=120, stream=True)
        r.raise_for_status()
        tmp_path = f"{local_path}.part"
        with open(tmp_path, "wb") as f:
            for chunk in r.iter_content(chunk_size=1024 * 1024 * 5):
                f.write(chunk)
        os.replace(tmp_path, local_path)
        return local_path

    print(f"  Baixando {label} de {url}...")
    r = requests.get(url, timeout=120, stream=True)
    r.raise_for_status()

    fd, path = tempfile.mkstemp(suffix=".zip")
    with os.fdopen(fd, "wb") as f:
        for chunk in r.iter_content(chunk_size=1024 * 1024 * 5):
            f.write(chunk)
    return path

def pre_load_maps(conn, uf: str, ano: int):
    print("  [INIT] Pre-carregando mapeamento de candidatos/partidos da base...")
    candidatos_map = {}
    partidos_map = {}
    
    with conn.cursor() as cur:
        cur.execute(
            "SELECT cd_municipio, cd_cargo, nr_candidato, sg_partido FROM tse_candidatos WHERE sg_uf = %s AND ano_eleicao = %s AND nr_candidato IS NOT NULL",
            (uf, ano)
        )
        for row in cur.fetchall():
            cd_mun, cd_car, nr_cand, sg = row
            candidatos_map[(cd_mun, cd_car, str(nr_cand))] = sg
            
        cur.execute(
            "SELECT DISTINCT nr_partido, sg_partido FROM tse_candidatos WHERE sg_uf = %s AND ano_eleicao = %s AND nr_partido IS NOT NULL",
            (uf, ano)
        )
        for nr, sg in cur.fetchall():
            partidos_map[nr] = sg
            
    return candidatos_map, partidos_map

def _resolver_cargo(r: dict) -> tuple:
    ds_cargo_raw = (r.get("ds_cargo") or r.get("nm_cargo") or "").strip()
    cd_cargo_raw = r.get("cd_cargo")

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

def transformar_linha(r: dict, uf: str, ano: int, candidatos_map: dict, partidos_map: dict):
    cd_cargo, ds_cargo, status_cargo = _resolver_cargo(r)
    
    sq_candidato = None
    sq_raw = r.get("sq_candidato")
    if sq_raw not in (None, ""):
        try:
            sq_candidato = int(sq_raw)
        except (ValueError, TypeError):
            sq_candidato = None
            
    # Resolução do partido para Votação (correção do bug do Paraná)
    sg_partido = (r.get("sg_partido") or "").strip()
    nr_votavel = str(r.get("nr_votavel") or r.get("nr_candidato") or "")
    if not sg_partido:
        cd_municipio = int(r.get("cd_municipio") or 0)
        cand_key = (cd_municipio, cd_cargo, nr_votavel)
        
        if cand_key in candidatos_map:
            sg_partido = candidatos_map[cand_key]
        else:
            try:
                if nr_votavel:
                    nr_partido = int(nr_votavel[:2])
                    if nr_partido in partidos_map:
                        sg_partido = partidos_map[nr_partido]
            except ValueError:
                pass

    return {
        "ano_eleicao": ano,
        "nr_turno": int(r.get("nr_turno") or 1),
        "sg_uf": uf.upper(),
        "cd_municipio": int(r.get("cd_municipio") or 0),
        "nr_zona": int(r.get("nr_zona") or 0),
        "nr_secao": int(r.get("nr_secao") or 0) if r.get("nr_secao") else None,
        "nr_candidato": str(r.get("nr_votavel") or r.get("nr_candidato") or ""),
        "nm_candidato": r.get("nm_votavel") or r.get("nm_candidato") or "",
        "sg_partido": sg_partido,
        "qt_votos": int(r.get("qt_votos") or 0),
        "cd_cargo": cd_cargo,
        "ds_cargo": ds_cargo,
        "sq_candidato": sq_candidato,
        "status_cargo": status_cargo,
    }

def get_existing_count(conn, uf, ano, cargo_filter=None):
    with conn.cursor() as cur:
        if cargo_filter:
            cur.execute("SELECT count(*) FROM tse_votacao_secao WHERE sg_uf=%s AND ano_eleicao=%s AND cd_cargo=%s", (uf, ano, cargo_filter))
        else:
            cur.execute("SELECT count(*) FROM tse_votacao_secao WHERE sg_uf=%s AND ano_eleicao=%s", (uf, ano))
        return cur.fetchone()[0]

def iniciar_etl_run(conn, uf, ano, cargo_filter, arquivo_origem):
    with conn.cursor() as cur:
        cur.execute(
            """INSERT INTO etl_runs (
                   fonte, ano_eleicao, sg_uf, cargo_alvo, arquivo_origem, status, iniciado_em
               ) VALUES (%s, %s, %s, %s, %s, 'running', NOW())
               RETURNING id""",
            ("tse_votacao_secao", ano, uf, str(cargo_filter) if cargo_filter else None, arquivo_origem),
        )
        run_id = cur.fetchone()[0]
    conn.commit()
    return run_id

def finalizar_etl_run(conn, run_id, linhas_lidas, linhas_inseridas, status):
    with conn.cursor() as cur:
        cur.execute(
            """UPDATE etl_runs
               SET linhas_lidas = %s,
                   linhas_inseridas = %s,
                   linhas_rejeitadas = %s,
                   status = %s,
                   finalizado_em = NOW()
               WHERE id = %s""",
            (linhas_lidas, linhas_inseridas, 0, status, run_id),
        )
    conn.commit()

def load_data(conn, uf, ano, cargo_filter=None):
    url = f"{TSE_BASE}/votacao_secao/votacao_secao_{ano}_{uf.upper()}.zip"
    run_id = iniciar_etl_run(conn, uf, ano, cargo_filter, url)
    valid_rows_processed = 0
    total_inserted = 0
    try:
        zip_path = baixar_zip_para_disco(url, f"Votacao {uf} {ano}")

        candidatos_map, partidos_map = pre_load_maps(conn, uf, ano)
        existing_count = get_existing_count(conn, uf, ano, cargo_filter)

        if existing_count > 0:
            print(f"  [RESUME] Encontradas {existing_count} linhas já existentes para {uf} {ano}. Iremos pular estas linhas.")

        with zipfile.ZipFile(zip_path) as z:
            csvs = [n for n in z.namelist() if n.lower().endswith(".csv")]
            if not csvs:
                raise ValueError(f"Nenhum CSV encontrado em {zip_path}")

            # Consideramos 1 CSV (comum no TSE)
            arquivo = csvs[0]
            print(f"  [PROCESSANDO] Lendo {arquivo}...")

            batch = []
            current_batch_size = MAX_BATCH_SIZE

            with z.open(arquivo) as f:
                text_stream = io.TextIOWrapper(f, encoding=TSE_ENCODING, errors="replace")
                reader = csv.DictReader(text_stream, delimiter=SEP)

                for raw_row in reader:
                    row_lower = {
                        k.lower(): (v.strip() if isinstance(v, str) else v) or None
                        for k, v in raw_row.items()
                    }

                    # Regra de filtro
                    sg_uf = row_lower.get("sg_uf", "")
                    if sg_uf and sg_uf.upper() != uf.upper():
                        continue

                    processed = transformar_linha(row_lower, uf, ano, candidatos_map, partidos_map)

                    if cargo_filter and processed["cd_cargo"] != cargo_filter:
                        continue

                    valid_rows_processed += 1

                    if valid_rows_processed <= existing_count:
                        continue # Resume skip

                    processed["arquivo_origem"] = url
                    processed["etl_run_id"] = run_id
                    batch.append(processed)

                    if len(batch) >= current_batch_size:
                        current_batch_size = insert_batch_with_retry(conn, batch, current_batch_size, total_inserted)
                        total_inserted += len(batch)
                        batch = []

                if batch:
                    insert_batch_with_retry(conn, batch, current_batch_size, total_inserted)
                    total_inserted += len(batch)

        finalizar_etl_run(conn, run_id, valid_rows_processed, total_inserted, "success")
        print(f"  [CONCLUÍDO] Total de {total_inserted} novas linhas inseridas com sucesso para {uf} {ano}.")
        if not (LOCAL_ZIP_DIR and os.path.abspath(zip_path).startswith(os.path.abspath(LOCAL_ZIP_DIR))):
            os.remove(zip_path)
    except Exception:
        try:
            finalizar_etl_run(conn, run_id, valid_rows_processed, total_inserted, "error")
        except (OperationalError, InterfaceError):
            error_conn = connect()
            try:
                finalizar_etl_run(error_conn, run_id, valid_rows_processed, total_inserted, "error")
            finally:
                error_conn.close()
        raise

def _copy_batch(conn, batch, keys):
    buf = io.StringIO()
    w = _csv.writer(buf)
    for r in batch:
        w.writerow([r[k] if r[k] is not None else '' for k in keys])
    buf.seek(0)
    cols = ",".join(keys)
    with conn.cursor() as cur:
        cur.copy_expert(
            f"COPY tse_votacao_secao ({cols}) FROM STDIN WITH (FORMAT csv, NULL '')",
            buf
        )
    conn.commit()

def insert_batch_with_retry(conn, batch, current_batch_size, total_inserted, attempt=1):
    while True:
        try:
            keys = list(batch[0].keys())
            _copy_batch(conn, batch, keys)
            
            # Log a cada 10 lotes (Regra 6)
            if (total_inserted // current_batch_size) % 10 == 0:
                print(f"  [LOG] Inseridos {total_inserted + len(batch):,} registros (tamanho do lote atual: {current_batch_size})")
                
            # Regra 2: Sleep obrigatório
            time.sleep(SLEEP_TIME)
            return current_batch_size # retorna o batch size com sucesso
            
        except QueryCanceled as e:
            # Fallback Timeout IO (Regra 6)
            conn.rollback()
            novo_tamanho = current_batch_size // 2
            
            if attempt >= 5:
                print(f"  [FATAL] Falha de timeout na tentativa {attempt}. Limite de 5 tentativas atingido. Abortando.")
                raise Exception("Estouro do limite de 5 retries consecutivos de timeout no lote.")
            
            # Limite mínimo de fallback preventivo
            if novo_tamanho < 1000:
                print("  [FATAL] Tamanho do lote atingiu o mínimo de 1000 após timeouts sucessivos. Abortando para evitar loop infinito.")
                raise Exception("Lote atingiu o limite mínimo por sucessivos timeouts de banco de dados.")
                
            current_batch_size = novo_tamanho
            print(f"  [TIMEOUT] Query cancelada (I/O) [Tentativa {attempt}/5]. Aguardando {TIMEOUT_SLEEP_TIME}s. Novo tamanho de lote: {current_batch_size}")
            time.sleep(TIMEOUT_SLEEP_TIME)
            
            if len(batch) > current_batch_size:
                print("  [RETRY] Dividindo lote grande e reprocessando...")
                for i in range(0, len(batch), current_batch_size):
                    insert_batch_with_retry(conn, batch[i:i+current_batch_size], current_batch_size, total_inserted + i, attempt + 1)
                return current_batch_size
                
        except Exception as e:
            conn.rollback()
            print(f"  [ERRO] Falha ao inserir lote: {e}")
            raise e

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--ufs", nargs="+", required=True, help="UFs a importar, ex.: PR SP")
    parser.add_argument("--anos", nargs="+", type=int, default=[2024])
    parser.add_argument("--cargo", type=int, default=None, help="Filtrar por cargo, ex: 13 (Vereador)")
    args = parser.parse_args()
    
    tentativas = 0
    while tentativas < 10:
        try:
            conn = connect()
            for ano in args.anos:
                for uf in args.ufs:
                    print(f"\n{'='*50}\n=== CARGA SEGURA TSE: {uf} {ano} ===\n{'='*50}")
                    load_data(conn, uf.upper(), ano, args.cargo)
            break
        except (OperationalError, InterfaceError):
            tentativas += 1
            print(f"[RECONNECT] Conexão caiu ({tentativas}/10). Aguardando 60s e retomando...")
            time.sleep(60)
            
    print("\n  [VACUUM] Rodando VACUUM ANALYZE na tabela tse_votacao_secao (Regra 7)...")
    try:
        conn = connect() # Precisamos garantir que está conectado para o vacuum
        conn.autocommit = True
        with conn.cursor() as cur:
            cur.execute("VACUUM ANALYZE tse_votacao_secao;")
        conn.autocommit = False
    except Exception as e:
        print(f"  [AVISO] Não foi possível rodar o VACUUM ANALYZE: {e}")
        
    print("  [SUCESSO] Operação de carga finalizada com segurança.")
