import os
import sys
import logging
from datetime import datetime

try:
    import psycopg2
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

def apply_migration_035():
    base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    migration_path = os.path.join(base_dir, "app", "supabase", "migrations", "035_prepare_electoral_office_dimension.sql")
    
    with open(migration_path, "r", encoding="utf-8") as f:
        lines = f.readlines()

    # Split SQL into DDL and UPDATE
    ddl_lines = []
    in_update = False
    
    for line in lines:
        if "UPDATE tse_votacao_secao" in line.upper():
            in_update = True
        elif in_update and ";" in line:
            in_update = False
            continue
        elif not in_update:
            ddl_lines.append(line)

    ddl_sql = "".join(ddl_lines)
    
    db_url = os.environ.get("RADAR_DB_URL")
    if not db_url:
        logging.error("RADAR_DB_URL missing")
        sys.exit(1)

    logging.info("Conectando ao banco de dados para aplicar 035...")
    conn = psycopg2.connect(db_url, sslmode='require')
    # Set statement_timeout for long operations
    
    try:
        with conn.cursor() as cur:
            logging.info("Iniciando transação DDL...")
            # We want to increase statement timeout just in case
            cur.execute("SET statement_timeout = 600000;")
            cur.execute("BEGIN;")
            
            cur.execute(ddl_sql)
            
            # Now run update in batches
            batch_size = 500000
            total_updated = 0
            
            logging.info("Iniciando UPDATE em lotes...")
            while True:
                cur.execute(f"""
                    UPDATE tse_votacao_secao
                    SET status_cargo = 'cargo_desconhecido'
                    WHERE id IN (
                        SELECT id 
                        FROM tse_votacao_secao 
                        WHERE cd_cargo IS NULL 
                        AND status_cargo IS DISTINCT FROM 'validado'
                        AND status_cargo IS DISTINCT FROM 'cargo_desconhecido'
                        LIMIT {batch_size}
                    );
                """)
                rows_updated = cur.rowcount
                if rows_updated == 0:
                    break
                total_updated += rows_updated
                logging.info(f"Updated {rows_updated} rows. Total: {total_updated}")
                # commit inside the loop? The user said "em falha ROLLBACK", so maybe keep it in one transaction
                # but long transactions can block. Let's keep in one transaction unless we commit per batch.
                # Since the user said "rode dentro de transacao, em falha rollback", we keep one transaction.
            
            cur.execute("SELECT COUNT(*) FROM tse_votacao_secao WHERE status_cargo = 'cargo_desconhecido';")
            count_marked = cur.fetchone()[0]
            
            cur.execute("SELECT COUNT(*) FROM dim_cargo_eleitoral;")
            count_cargos = cur.fetchone()[0]
            
            logging.info("Inserindo log de migração em supabase_migrations...")
            cur.execute("""
                CREATE SCHEMA IF NOT EXISTS supabase_migrations;
                CREATE TABLE IF NOT EXISTS supabase_migrations.schema_migrations (version varchar(255) PRIMARY KEY);
                INSERT INTO supabase_migrations.schema_migrations (version) VALUES ('035') ON CONFLICT DO NOTHING;
            """)
            
            conn.commit()
            logging.info(f"Migration 035 aplicada. {count_cargos} cargos criados. {count_marked} registros antigos marcados como cargo_desconhecido.")
            
    except Exception as e:
        conn.rollback()
        logging.error(f"Falha ao aplicar migration. ROLLBACK executado. Erro: {e}")
        sys.exit(1)
    finally:
        conn.close()

if __name__ == "__main__":
    apply_migration_035()
