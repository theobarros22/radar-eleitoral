import os
import sys
import json
import logging
import csv
from datetime import datetime

try:
    import psycopg2
    from psycopg2 import sql
except ImportError:
    print("ERRO: psycopg2-binary não instalado.")
    sys.exit(1)

try:
    from dotenv import load_dotenv
    base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    load_dotenv(os.path.join(base_dir, "app", "scripts", ".env"))
except ImportError:
    pass

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')

def create_snapshot():
    base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    d1_dir = os.path.join(base_dir, "artifacts", "d1")
    os.makedirs(d1_dir, exist_ok=True)
    
    db_url = os.environ.get("RADAR_DB_URL")
    if not db_url:
        logging.error("RADAR_DB_URL missing")
        sys.exit(1)

    try:
        conn = psycopg2.connect(db_url, sslmode='require')
    except Exception as e:
        logging.error(f"Failed to connect: {e}")
        sys.exit(1)

    schema_sql_path = os.path.join(d1_dir, "schema_before.sql")
    counts_csv_path = os.path.join(d1_dir, "counts_before.csv")
    deps_csv_path = os.path.join(d1_dir, "dependencies_before.csv")

    try:
        with conn.cursor() as cur:
            # 1. Schema Definition (Simplified dump of columns for tse_votacao_secao)
            cur.execute("""
                SELECT column_name, data_type, character_maximum_length, column_default, is_nullable
                FROM information_schema.columns 
                WHERE table_name = 'tse_votacao_secao'
                ORDER BY ordinal_position
            """)
            columns = cur.fetchall()
            
            cur.execute("""
                SELECT indexname, indexdef 
                FROM pg_indexes 
                WHERE tablename = 'tse_votacao_secao'
            """)
            indexes = cur.fetchall()

            with open(schema_sql_path, "w", encoding="utf-8") as f:
                f.write("-- Snapshot of tse_votacao_secao BEFORE Migration 035\n\n")
                f.write("CREATE TABLE IF NOT EXISTS tse_votacao_secao (\n")
                for i, col in enumerate(columns):
                    col_def = f"    {col[0]} {col[1]}"
                    if col[2]: col_def += f"({col[2]})"
                    if col[4] == 'NO': col_def += " NOT NULL"
                    if col[3]: col_def += f" DEFAULT {col[3]}"
                    col_def += ",\n" if i < len(columns)-1 else "\n"
                    f.write(col_def)
                f.write(");\n\n")
                
                for idx in indexes:
                    f.write(f"-- Index: {idx[0]}\n{idx[1]};\n")

            # 2. Counts
            cur.execute("SELECT COUNT(*) FROM tse_votacao_secao")
            total_rows = cur.fetchone()[0]

            cur.execute("SELECT SUM(qt_votos) FROM tse_votacao_secao")
            total_votes = cur.fetchone()[0]

            cur.execute("SELECT ano_eleicao, COUNT(*) as rows, SUM(qt_votos) as votes FROM tse_votacao_secao GROUP BY ano_eleicao")
            counts_by_year = cur.fetchall()

            cur.execute("SELECT sg_uf, COUNT(*) as rows, SUM(qt_votos) as votes FROM tse_votacao_secao GROUP BY sg_uf")
            counts_by_uf = cur.fetchall()

            with open(counts_csv_path, "w", newline="", encoding="utf-8") as f:
                writer = csv.writer(f)
                writer.writerow(["dimension", "value", "rows", "votes"])
                writer.writerow(["total", "all", total_rows, total_votes])
                for row in counts_by_year:
                    writer.writerow(["ano_eleicao", row[0], row[1], row[2]])
                for row in counts_by_uf:
                    writer.writerow(["sg_uf", row[0], row[1], row[2]])

            # 3. Dependencies
            cur.execute("""
                SELECT dependent_ns.nspname as dependent_schema,
                       dependent_view.relname as dependent_view
                FROM pg_depend 
                JOIN pg_rewrite ON pg_depend.objid = pg_rewrite.oid 
                JOIN pg_class as dependent_view ON pg_rewrite.ev_class = dependent_view.oid 
                JOIN pg_class as source_table ON pg_depend.refobjid = source_table.oid 
                JOIN pg_namespace dependent_ns ON dependent_ns.oid = dependent_view.relnamespace
                WHERE source_table.relname = 'tse_votacao_secao'
                AND dependent_view.relname != 'tse_votacao_secao'
            """)
            views = cur.fetchall()

            with open(deps_csv_path, "w", newline="", encoding="utf-8") as f:
                writer = csv.writer(f)
                writer.writerow(["dependency_type", "schema", "name"])
                for row in views:
                    writer.writerow(["VIEW", row[0], row[1]])

        logging.info("Snapshot criado com sucesso.")
    except Exception as e:
        logging.error(f"Erro no snapshot: {e}")
    finally:
        conn.close()

if __name__ == "__main__":
    create_snapshot()
