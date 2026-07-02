import os
import sys
import json
import logging
import argparse
from datetime import datetime

try:
    import psycopg2
    from psycopg2 import sql
except ImportError:
    print("ERRO: psycopg2-binary não instalado. Executar: pip install psycopg2-binary")
    sys.exit(1)

try:
    from dotenv import load_dotenv
    # Tenta carregar do app/.env ou scripts/.env
    base_dir = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    load_dotenv(os.path.join(base_dir, "app", ".env"))
    load_dotenv(os.path.join(base_dir, "app", "scripts", ".env"))
except ImportError:
    pass

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')

def mask_db_url(url: str) -> str:
    if not url:
        return "None"
    try:
        # postgresql://user:pass@host:port/db
        parts = url.split("@")
        if len(parts) == 2:
            auth_part, host_part = parts
            auth_prefix = auth_part.split(":")[0] + ":" + auth_part.split(":")[1][:8] + "..." if len(auth_part.split(":")) >= 2 else "postgresql://***:***"
            host_prefix = host_part.split(":")[0]
            port_db = host_part.split(":")[1] if ":" in host_part else "5432/postgres"
            return f"{auth_prefix}@{host_prefix}:{port_db}"
        return "postgresql://***:***@***:5432/postgres"
    except Exception:
        return "postgresql://***:***@***:5432/postgres"

def run_preflight():
    base_dir = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    parity_dir = os.path.join(base_dir, "artifacts", "parity")
    os.makedirs(parity_dir, exist_ok=True)
    
    report = {
        "connection": "failed",
        "database": None,
        "user": None,
        "schemas_accessible": [],
        "tables_found": [],
        "years_found": [],
        "offices_found": [],
        "row_counts": {},
        "write_test": "not_executed",
        "credentials_logged": False
    }

    db_url = os.environ.get("RADAR_DB_URL")
    if not db_url:
        logging.error("RADAR_DB_URL não configurada.")
        report["error_type"] = "ENV_MISSING"
        write_preflight_report(report, base_dir, parity_dir)
        return

    try:
        conn = psycopg2.connect(db_url, sslmode='require')
        conn.autocommit = True
    except psycopg2.OperationalError as e:
        err_msg = str(e).lower()
        if "ssl" in err_msg:
            report["error_type"] = "SSL_FAILURE"
        elif "password" in err_msg or "authentication" in err_msg:
            report["error_type"] = "AUTHENTICATION_FAILED"
        elif "could not translate host name" in err_msg:
            report["error_type"] = "DNS_FAILURE"
        elif "could not connect to server" in err_msg:
            report["error_type"] = "DATABASE_UNREACHABLE"
        else:
            report["error_type"] = "INVALID_CONNECTION_STRING"
        
        logging.error(f"Falha de conexão: {report['error_type']}")
        write_preflight_report(report, base_dir, parity_dir)
        return

    try:
        with conn.cursor() as cur:
            # 1. SELECT 1
            cur.execute("SELECT 1")
            
            # 2. Versão e Usuário
            cur.execute("SELECT version(), current_user, current_database()")
            version, user, db = cur.fetchone()
            report["connection"] = "success"
            report["database"] = db
            report["user"] = "redacted"
            report["postgres_version"] = version.split()[1]

            # 3. Schemas
            cur.execute("SELECT schema_name FROM information_schema.schemata")
            report["schemas_accessible"] = [row[0] for row in cur.fetchall()]

            # 4. Tabelas de Origem (tse_votacao, tse_perfil_eleitorado, etc)
            target_tables = ['tse_votacao', 'tse_perfil_eleitorado', 'tse_locais_votacao', 'ibge_municipios']
            found_tables = []
            for t in target_tables:
                cur.execute("SELECT EXISTS (SELECT FROM information_schema.tables WHERE table_name = %s)", (t,))
                if cur.fetchone()[0]:
                    found_tables.append(t)
            report["tables_found"] = found_tables

            # 5. Anos e Cargos
            if 'tse_votacao' in found_tables:
                cur.execute("SELECT DISTINCT ano FROM tse_votacao")
                report["years_found"] = sorted([r[0] for r in cur.fetchall()])
                
                cur.execute("SELECT DISTINCT cargo FROM tse_votacao")
                report["offices_found"] = sorted([r[0] for r in cur.fetchall()])

                # 6. Contagens Básicas
                cur.execute("SELECT COUNT(*) FROM tse_votacao WHERE uf='SP'")
                report["row_counts"]["tse_votacao_sp"] = cur.fetchone()[0]

    except psycopg2.Error as e:
        report["connection"] = "error"
        report["error_type"] = "PERMISSION_DENIED" if "permission denied" in str(e).lower() else "QUERY_LOGIC"
        logging.error(f"Erro ao consultar DB: {e}")
    finally:
        conn.close()

    if "tse_votacao" not in report["tables_found"]:
        report["error_type"] = "SOURCE_TABLE_MISSING"

    write_preflight_report(report, base_dir, parity_dir)

def write_preflight_report(report, base_dir, parity_dir):
    json_path = os.path.join(parity_dir, "preflight_report.json")
    with open(json_path, "w", encoding="utf-8") as f:
        json.dump(report, f, indent=2, ensure_ascii=False)

    md_path = os.path.join(base_dir, "docs", "PARITY_PREFLIGHT_REPORT.md")
    status = "PREFLIGHT APROVADO" if report["connection"] == "success" and "error_type" not in report else f"PREFLIGHT BLOQUEADO POR {report.get('error_type', 'ERRO')}"
    
    with open(md_path, "w", encoding="utf-8") as f:
        f.write(f"# Relatório de Preflight - Paridade Supabase\n\n")
        f.write(f"**STATUS**: {status}\n\n")
        f.write(f"- Conexão: {report['connection']}\n")
        f.write(f"- Database: {report['database']}\n")
        f.write(f"- Tabelas Encontradas: {', '.join(report['tables_found']) if report['tables_found'] else 'Nenhuma'}\n")
        f.write(f"- Anos Encontrados: {', '.join(map(str, report['years_found'])) if report['years_found'] else 'Nenhum'}\n")
        f.write(f"- Cargos Encontrados: {', '.join(report['offices_found']) if report['offices_found'] else 'Nenhum'}\n")
        f.write(f"- Contagens: {json.dumps(report['row_counts'])}\n")
        f.write(f"\n*As credenciais sensíveis não foram registradas. Teste de escrita: {report['write_test']}*\n")
    
    logging.info(f"Relatório de preflight gravado em {md_path}")

def run_execute():
    logging.error("Execução de backtest isolado abortada: Faltam implementações de allowlist e validação do preflight. Execute o preflight primeiro.")
    sys.exit(1)

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Runner de Paridade SQL x Supabase")
    parser.add_argument("--preflight-only", action="store_true", help="Executa testes read-only de conectividade e contagens")
    parser.add_argument("--execute-isolated-backtest", action="store_true", help="Cria schemas/tabelas e roda agregação")
    
    args = parser.parse_args()

    if args.preflight_only:
        logging.info("Iniciando PREFLIGHT (read-only)...")
        run_preflight()
    elif args.execute_isolated_backtest:
        logging.info("Iniciando EXECUÇÃO ISOLADA...")
        run_execute()
    else:
        logging.error("Forneça uma flag: --preflight-only ou --execute-isolated-backtest")
        sys.exit(1)
