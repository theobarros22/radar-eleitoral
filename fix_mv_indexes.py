"""Fix MV indexes and refresh."""
from radar_secrets import RADAR_DB_PASSWORD
import psycopg2
import time
import traceback

try:
    c = psycopg2.connect(
        host="db.oshiovjmopuyrxzborli.supabase.co",
        port=5432, dbname="postgres", user="postgres",
        password=RADAR_DB_PASSWORD, connect_timeout=30
    )
    c.autocommit = True
    cur = c.cursor()
    print("Conectado!")

    # Fix 1: mv_perfil_zona - index precisa incluir cd_municipio
    print("\n1. Recriando mv_perfil_zona com indice corrigido...")
    cur.execute("DROP INDEX IF EXISTS idx_mv_perfil")
    cur.execute("REFRESH MATERIALIZED VIEW mv_perfil_zona")
    cur.execute("CREATE UNIQUE INDEX idx_mv_perfil ON mv_perfil_zona(sg_uf, cd_municipio, nr_zona, ano_eleicao, ds_faixa_etaria, ds_genero)")
    cur.execute("SELECT COUNT(*) FROM mv_perfil_zona")
    print(f"  mv_perfil_zona: {cur.fetchone()[0]:,} registros")

    # Fix 2: mv_resumo_municipio
    print("\n2. Refreshing mv_resumo_municipio...")
    t0 = time.time()
    cur.execute("REFRESH MATERIALIZED VIEW mv_resumo_municipio")
    cur.execute("SELECT COUNT(*) FROM mv_resumo_municipio")
    print(f"  mv_resumo_municipio: {cur.fetchone()[0]:,} registros ({time.time()-t0:.1f}s)")

    # Validacao
    print("\n=== ESTADO FINAL ===")
    tables = {
        "tse_candidatos": 102382,
        "tse_locais_votacao": 187895,
        "tse_perfil_eleitorado": 2672207,
        "tse_votacao_secao": 6727878,
    }
    all_ok = True
    for t, expected in tables.items():
        cur.execute(f"SELECT COUNT(*) FROM {t}")
        actual = cur.fetchone()[0]
        ok = "OK" if actual == expected else "DIFF"
        if actual != expected:
            all_ok = False
        print(f"  {t}: {actual:,} / {expected:,} [{ok}]")

    mvs = ["mv_espectro_zona", "mv_perfil_zona", "mv_resumo_municipio"]
    for mv in mvs:
        cur.execute(f"SELECT COUNT(*) FROM {mv}")
        print(f"  {mv}: {cur.fetchone()[0]:,}")

    c.close()
    print(f"\n{'MIGRACAO VALIDADA!' if all_ok else 'ERROS ENCONTRADOS'}")

except psycopg2.Error as e:
    print(f"DB ERROR: {e.pgerror}")
except Exception as e:
    traceback.print_exc()
