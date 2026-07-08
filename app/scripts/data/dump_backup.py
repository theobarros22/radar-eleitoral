# Exporta as tabelas TSE para CSV (backup local).
#
# Uso:
#   python dump_backup.py --out "E:\_BACKUP\radar\2026-07-07\supabase_dump"
import argparse
import os

from db import connect

TABLES = [
    "tse_candidatos",
    "tse_votacao_secao",
    "tse_locais_votacao",
    "tse_perfil_eleitorado",
]

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", required=True, help="Diretorio de destino dos CSVs")
    args = parser.parse_args()
    os.makedirs(args.out, exist_ok=True)

    print("Conectando ao Supabase...")
    conn = connect()
    cur = conn.cursor()
    for table in TABLES:
        out_path = os.path.join(args.out, f"{table}.csv")
        print(f"Exportando {table} para {out_path}...")
        with open(out_path, "w", encoding="utf-8") as f:
            cur.copy_expert(f"COPY (SELECT * FROM {table}) TO STDOUT WITH CSV HEADER", f)
        print(f"  {table} concluido!")
    conn.close()
    print("Dump concluido com sucesso!")
