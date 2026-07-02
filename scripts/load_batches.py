"""
Carrega batches SQL no Supabase via Management API.
Le o token de D:\\PROJETO RADAR ELEITORAL\\.sb_token
"""
import json
import os
import sys
import urllib.request
import urllib.error
import time

SQL_DIR = r"D:\PROJETO RADAR ELEITORAL\sql_batches"
TOKEN_FILE = r"D:\PROJETO RADAR ELEITORAL\.sb_token"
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
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36",
            "Accept": "application/json",
            "Origin": "https://supabase.com",
            "Referer": "https://supabase.com/",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=120) as resp:
            return resp.status, resp.read().decode()
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode()
    except Exception as e:
        return 0, str(e)

def main():
    if not os.path.exists(TOKEN_FILE):
        print(f"ERRO: Token file not found: {TOKEN_FILE}")
        print("Salve o token do Supabase nesse arquivo primeiro.")
        sys.exit(1)

    with open(TOKEN_FILE, "r") as f:
        token = f.read().strip()

    if len(token) < 100:
        print(f"ERRO: Token parece invalido (len={len(token)})")
        sys.exit(1)

    files = sorted(f for f in os.listdir(SQL_DIR) if f.endswith(".sql"))
    print(f"Batches: {len(files)}")

    # Check current count
    status, body = execute_sql(token, "SELECT count(*) as n FROM tse_votacao_zona;")
    print(f"Rows antes: {body}")

    success = 0
    errors = 0
    for i, fname in enumerate(files, 1):
        path = os.path.join(SQL_DIR, fname)
        with open(path, "r", encoding="utf-8") as f:
            sql = f.read()

        t0 = time.time()
        status, body = execute_sql(token, sql)
        elapsed = time.time() - t0

        if status in (200, 201):
            success += 1
            print(f"  [{i}/{len(files)}] {fname} OK ({elapsed:.1f}s)")
        else:
            errors += 1
            print(f"  [{i}/{len(files)}] {fname} ERRO {status}: {body[:200]}")
            if errors >= 3:
                print("Muitos erros, abortando.")
                break

    # Final count
    status, body = execute_sql(token, "SELECT count(*) as n FROM tse_votacao_zona;")
    print(f"\nRows depois: {body}")
    print(f"Sucesso: {success}, Erros: {errors}")

if __name__ == "__main__":
    main()
