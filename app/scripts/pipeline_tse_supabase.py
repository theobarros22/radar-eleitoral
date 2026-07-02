#!/usr/bin/env python3
"""
Pipeline: radar_eleitoral.db (SQLite 980MB) -> Supabase PostgreSQL

Uso:
  pip install supabase python-dotenv
  python pipeline_tse_supabase.py --table tse_locais_votacao --batch 500
"""

import sqlite3
import os
import sys
import argparse
from datetime import datetime
from pathlib import Path

try:
    from supabase import create_client, Client
    from dotenv import load_dotenv
except ImportError:
    print("Instale: pip install supabase python-dotenv")
    sys.exit(1)

load_dotenv()

SUPABASE_URL = os.getenv("SUPABASE_URL") or os.getenv("VITE_SUPABASE_URL") or "https://fiukmjkixjdiomkcbdat.supabase.co"
SUPABASE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY", "")
SQLITE_PATH = os.getenv("SQLITE_PATH", str(Path(__file__).parent.parent.parent / "radar_eleitoral.db"))

TABLE_CONFIG = {
    "tse_locais_votacao": {
        "query": "SELECT 2024 as ano_eleicao, sg_uf, cd_municipio, nm_municipio, nr_zona, NULL as nr_secao, nm_local_votacao as nm_local, ds_endereco, latitude, longitude FROM locais_votacao WHERE latitude IS NOT NULL AND cd_municipio IN (58530, 65110)",
        "supabase_table": "tse_locais_votacao",
    },
    "tse_candidatos": {
        "query": "SELECT ano_eleicao, sg_uf, cd_municipio, CASE WHEN ds_cargo LIKE '%VEREADOR%' THEN 13 WHEN ds_cargo LIKE '%PREFEITO%' THEN 11 WHEN ds_cargo LIKE '%DEPUTADO FEDERAL%' THEN 6 WHEN ds_cargo LIKE '%DEPUTADO ESTADUAL%' THEN 7 ELSE 11 END as cd_cargo, ds_cargo, CAST(nr_candidato AS VARCHAR) as nr_candidato, nm_candidato, nm_urna_candidato as nm_urna, sg_partido, nr_partido, ds_sit_tot_turno, qt_votos_nominais FROM candidatos WHERE sg_uf IN ('RJ', 'SP')",
        "supabase_table": "tse_candidatos",
    },
    "tse_votacao_secao": {
        "query": "SELECT ano_eleicao, 1 as nr_turno, sg_uf, cd_municipio, nr_zona, nr_secao, CAST(nr_votavel AS VARCHAR) as nr_candidato, nm_votavel as nm_candidato, sg_partido, qt_votos FROM votacao_secao WHERE cd_municipio IN (58530, 65110) AND nr_secao IS NOT NULL",
        "supabase_table": "tse_votacao_secao",
    },
    "tse_perfil_eleitorado": {
        "query": "SELECT ano_eleicao, sg_uf, cd_municipio, nr_zona, nr_secao, ds_faixa_etaria, ds_genero, ds_grau_escolaridade, qt_eleitores FROM perfil_eleitorado WHERE cd_municipio IN (58530, 65110)",
        "supabase_table": "tse_perfil_eleitorado",
    },
}

def migrate_table(table_key, batch_size, limit, offset):
    if table_key not in TABLE_CONFIG:
        print(f"Tabela desconhecida: {table_key}. Disponiveis: {list(TABLE_CONFIG.keys())}")
        sys.exit(1)

    config = TABLE_CONFIG[table_key]
    supabase = create_client(SUPABASE_URL, SUPABASE_KEY)

    print(f"SQLite: {SQLITE_PATH}")
    # Open in read-only mode to avoid locking issues
    import urllib.parse
    sqlite_uri = f"file:{urllib.parse.quote(SQLITE_PATH)}?mode=ro"
    conn = sqlite3.connect(sqlite_uri, uri=True)
    conn.row_factory = sqlite3.Row

    query = config["query"]
    if limit: query += f" LIMIT {limit}"
    if offset: query += f" OFFSET {offset}"

    print(f"Query: {table_key}...")
    cursor = conn.execute(query)
    columns = [d[0] for d in cursor.description]

    total = 0
    errors = 0
    start = datetime.now()

    while True:
        rows = cursor.fetchmany(batch_size)
        if not rows: break

        records = []
        for row in rows:
            record = {}
            for i, col in enumerate(columns):
                val = row[i]
                if val is None or (isinstance(val, float) and val != val):
                    record[col] = None
                else:
                    record[col] = val
            records.append(record)

        try:
            supabase.table(config["supabase_table"]).upsert(records).execute()
            total += len(records)
            elapsed = (datetime.now() - start).total_seconds()
            rate = total / max(elapsed, 1)
            print(f"  {total:,} rows ({rate:.0f}/s)", end="\r")
        except Exception as e:
            errors += 1
            print(f"\n  Erro batch: {e}")
            if errors > 10:
                print("Muitos erros. Abortando.")
                break

    conn.close()
    elapsed = (datetime.now() - start).total_seconds()
    print(f"\nConcluido: {total:,} rows em {elapsed:.1f}s | Erros: {errors}")

def main():
    parser = argparse.ArgumentParser(description="Pipeline TSE SQLite -> Supabase")
    parser.add_argument("--table", required=True)
    parser.add_argument("--batch", type=int, default=500)
    parser.add_argument("--limit", type=int, default=None)
    parser.add_argument("--offset", type=int, default=0)
    args = parser.parse_args()
    migrate_table(args.table, args.batch, args.limit, args.offset)

if __name__ == "__main__":
    main()
