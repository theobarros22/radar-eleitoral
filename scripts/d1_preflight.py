"""
D1 PREFLIGHT (somente leitura) - Radar Eleitoral.
Valida conexao, projeto correto, schema e contagens ANTES de qualquer migration.
Nao executa CREATE/ALTER/INSERT/UPDATE/DELETE/DROP/TRUNCATE.
Regra: se conexao/permissao falhar, parar e reportar.
"""
import os
import sys
import json
import logging

try:
    import psycopg2
except ImportError:
    print("ERRO: psycopg2-binary nao instalado. pip install psycopg2-binary")
    sys.exit(1)

try:
    from dotenv import load_dotenv
    _base = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    load_dotenv(os.path.join(_base, "app", "scripts", ".env"))
    load_dotenv(os.path.join(_base, "app", "scripts", ".env.local"))
except ImportError:
    pass

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(levelname)s - %(message)s")

EXPECTED_REF = "oshiovjmopuyrxzborli"
TARGET_TABLES = ["tse_votacao_secao", "tse_perfil_eleitorado", "campanhas",
                 "scores_territoriais", "dim_cargo_eleitoral"]


def run_preflight():
    base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    d1_dir = os.path.join(base_dir, "artifacts", "d1")
    os.makedirs(d1_dir, exist_ok=True)

    report = {
        "connection": "failed", "database": None, "user": "redacted",
        "project_ref": None, "schemas_accessible": [], "tables_found": [],
        "years_found": [], "offices_found": [], "row_counts": {},
        "write_test": "not_executed", "credentials_logged": False,
    }

    db_url = os.environ.get("RADAR_DB_URL")
    if not db_url:
        logging.error("RADAR_DB_URL nao configurada.")
        report["error_type"] = "ENV_MISSING"
        write_report(report, base_dir, d1_dir)
        return

    # Regra: projeto conectado deve ser o esperado. O ref aparece no HOST, nunca
    # em current_database() (sempre 'postgres'). Checar antes de conectar.
    if EXPECTED_REF not in db_url:
        logging.error("Projeto na connection string difere do esperado. Abortando.")
        report["error_type"] = "WRONG_PROJECT"
        report["expected_project"] = EXPECTED_REF
        write_report(report, base_dir, d1_dir)
        return
    report["project_ref"] = EXPECTED_REF

    try:
        conn = psycopg2.connect(db_url, sslmode="require")
        conn.autocommit = True
    except psycopg2.OperationalError as e:
        msg = str(e).lower()
        if "password" in msg or "authentication" in msg:
            report["error_type"] = "AUTHENTICATION_FAILED"
        elif "could not translate host name" in msg or "name or service not known" in msg:
            report["error_type"] = "DNS_FAILURE"
        elif "could not connect" in msg or "connection refused" in msg or "timeout" in msg:
            report["error_type"] = "DATABASE_UNREACHABLE"
        elif "ssl" in msg:
            report["error_type"] = "SSL_FAILURE"
        else:
            report["error_type"] = "INVALID_CONNECTION_STRING"
        logging.error("Falha de conexao: %s", report["error_type"])
        write_report(report, base_dir, d1_dir)
        return

    try:
        with conn.cursor() as cur:
            cur.execute("SELECT 1")
            cur.execute("SELECT current_database()")
            report["database"] = cur.fetchone()[0]
            report["connection"] = "success"

            cur.execute("SELECT schema_name FROM information_schema.schemata")
            report["schemas_accessible"] = sorted(r[0] for r in cur.fetchall())

            found = []
            for t in TARGET_TABLES:
                cur.execute(
                    "SELECT EXISTS (SELECT 1 FROM information_schema.tables "
                    "WHERE table_schema='public' AND table_name=%s)", (t,))
                if cur.fetchone()[0]:
                    found.append(t)
            report["tables_found"] = found

            if "tse_votacao_secao" in found:
                cur.execute(
                    "SELECT column_name FROM information_schema.columns "
                    "WHERE table_schema='public' AND table_name='tse_votacao_secao'")
                cols = [r[0] for r in cur.fetchall()]
                report["tse_votacao_secao_columns"] = cols

                cur.execute("SELECT DISTINCT ano_eleicao FROM tse_votacao_secao "
                            "WHERE ano_eleicao IS NOT NULL")
                report["years_found"] = sorted(r[0] for r in cur.fetchall())

                if "cd_cargo" in cols:
                    cur.execute("SELECT DISTINCT cd_cargo FROM tse_votacao_secao "
                                "WHERE cd_cargo IS NOT NULL")
                    report["offices_found"] = sorted(r[0] for r in cur.fetchall())

                cur.execute("SELECT COUNT(*) FROM tse_votacao_secao")
                report["row_counts"]["total_tse_votacao_secao"] = cur.fetchone()[0]
    except psycopg2.Error as e:
        report["connection"] = "error"
        report["error_type"] = ("PERMISSION_DENIED"
                                if "permission denied" in str(e).lower() else "QUERY_LOGIC")
        logging.error("Erro ao consultar DB: %s", report["error_type"])
    finally:
        conn.close()

    write_report(report, base_dir, d1_dir)


def write_report(report, base_dir, d1_dir):
    with open(os.path.join(d1_dir, "preflight.json"), "w", encoding="utf-8") as f:
        json.dump(report, f, indent=2, ensure_ascii=False)

    ok = report["connection"] == "success" and "error_type" not in report
    status = "PREFLIGHT APROVADO" if ok else ("PREFLIGHT BLOQUEADO POR "
                                              + str(report.get("error_type", "ERRO")))
    tabelas = ", ".join(report["tables_found"]) if report["tables_found"] else "Nenhuma"
    anos = ", ".join(map(str, report["years_found"])) if report["years_found"] else "Nenhum"
    cargos = ", ".join(map(str, report["offices_found"])) if report["offices_found"] else "Nenhum"
    linhas = [
        "# D1 PREFLIGHT REPORT", "",
        "**STATUS**: " + status, "",
        "- Projeto: " + str(report.get("project_ref")),
        "- Conexao: " + str(report["connection"]),
        "- Banco: " + str(report["database"]),
        "- Schemas: " + ", ".join(report["schemas_accessible"]),
        "- Tabelas: " + tabelas,
        "- Anos: " + anos,
        "- Cargos (cd): " + cargos,
        "- Contagens: " + json.dumps(report["row_counts"]),
        "", "_Read-only. Credenciais sanitizadas e nao armazenadas._",
    ]
    md_path = os.path.join(base_dir, "docs", "D1_PREFLIGHT_REPORT.md")
    with open(md_path, "w", encoding="utf-8") as f:
        f.write("\n".join(linhas) + "\n")
    logging.info("Preflight concluido. Status: %s", status)


if __name__ == "__main__":
    run_preflight()
