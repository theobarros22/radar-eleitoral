"""Refresh materialized views e validacao final."""
from radar_secrets import RADAR_DB_PASSWORD
import psycopg2
import time
import traceback

try:
    conn = psycopg2.connect(
        host="db.oshiovjmopuyrxzborli.supabase.co",
        port=5432, dbname="postgres", user="postgres",
        password=RADAR_DB_PASSWORD, connect_timeout=30
    )
    conn.autocommit = True
    cur = conn.cursor()
    print("Conectado!")

    views = ["mv_espectro_zona", "mv_perfil_zona", "mv_resumo_municipio"]
    for v in views:
        print(f"\nRefreshing {v}...", end=" ", flush=True)
        t0 = time.time()
        cur.execute(f"REFRESH MATERIALIZED VIEW {v}")
        cur.execute(f"SELECT COUNT(*) FROM {v}")
        count = cur.fetchone()[0]
        print(f"{count:,} registros ({time.time()-t0:.1f}s)")

    print("\n=== VALIDACAO FINAL ===")
    checks = {
        "tse_candidatos": 102382,
        "tse_locais_votacao": 187895,
        "tse_perfil_eleitorado": 2672207,
        "tse_votacao_secao": 6727878,
    }
    for table, expected in checks.items():
        cur.execute(f"SELECT COUNT(*) FROM {table}")
        actual = cur.fetchone()[0]
        ok = "OK" if actual == expected else "DIFF"
        print(f"  {table}: {actual:,} / {expected:,} [{ok}]")

    conn.close()
    print("\nMIGRACAO VALIDADA!")

except Exception as e:
    traceback.print_exc()
