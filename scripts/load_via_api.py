"""
Carrega os dados no Supabase via Management API.
Uso: python load_via_api.py <access_token>
O token pode ser obtido do localStorage do Supabase Dashboard.
"""
import json
import os
import sys
import urllib.request
import urllib.error

SQL_DIR = r"D:\PROJETO RADAR ELEITORAL\sql_batches"
PROJECT_REF = "oshiovjmopuyrxzborli"
API_URL = f"https://api.supabase.com/v1/projects/{PROJECT_REF}/database/query"

def execute_sql(token, sql):
    data = json.dumps({"query": sql}).encode("utf-8")
    req = urllib.request.Request(
        API_URL,
        data=data,
        headers={
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            return resp.status, resp.read().decode()
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode()

def main():
    if len(sys.argv) < 2:
        print("Uso: python load_via_api.py <access_token>")
        sys.exit(1)

    token = sys.argv[1].strip()

    # Get sorted batch files
    files = sorted(f for f in os.listdir(SQL_DIR) if f.endswith(".sql"))
    print(f"Total batches: {len(files)}")

    # First check current count
    status, body = execute_sql(token, "SELECT count(*) as n FROM tse_votacao_zona;")
    print(f"Current row count: {body}")

    for i, fname in enumerate(files, 1):
        path = os.path.join(SQL_DIR, fname)
        with open(path, "r", encoding="utf-8") as f:
            sql = f.read()

        status, body = execute_sql(token, sql)
        if status in (200, 201):
            print(f"  [{i}/{len(files)}] {fname} - OK ({status})")
        else:
            print(f"  [{i}/{len(files)}] {fname} - ERRO {status}: {body[:200]}")
            sys.exit(1)

    # Final count
    status, body = execute_sql(token, "SELECT count(*) as n FROM tse_votacao_zona;")
    print(f"\nFinal row count: {body}")
    print("DONE")

if __name__ == "__main__":
    main()
