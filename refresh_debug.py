from radar_secrets import RADAR_DB_PASSWORD
import psycopg2
import sys
import traceback

sys.stdout.reconfigure(encoding='utf-8')
sys.stderr.reconfigure(encoding='utf-8')

try:
    c = psycopg2.connect(
        host="db.oshiovjmopuyrxzborli.supabase.co",
        port=5432, dbname="postgres", user="postgres",
        password=RADAR_DB_PASSWORD, connect_timeout=30
    )
    c.autocommit = True
    cur = c.cursor()

    # Testar query simples na perfil
    print("Testando query simples...")
    cur.execute("SELECT COUNT(*) FROM tse_perfil_eleitorado")
    print(f"  perfil total: {cur.fetchone()[0]:,}")

    # Testar a query da MV diretamente
    print("Testando query da MV (LIMIT 10)...")
    cur.execute("""
        SELECT pe.sg_uf, pe.cd_municipio, pe.nr_zona, pe.ano_eleicao,
            pe.ds_faixa_etaria, pe.ds_genero,
            SUM(pe.qt_eleitores) AS total_eleitores
        FROM tse_perfil_eleitorado pe
        GROUP BY pe.sg_uf, pe.cd_municipio, pe.nr_zona, pe.ano_eleicao, pe.ds_faixa_etaria, pe.ds_genero
        LIMIT 10
    """)
    rows = cur.fetchall()
    print(f"  Retornou {len(rows)} rows")
    for r in rows[:3]:
        print(f"    {r}")

    print("\nRefreshing mv_perfil_zona...")
    cur.execute("REFRESH MATERIALIZED VIEW mv_perfil_zona")
    print("  REFRESH OK!")

    cur.execute("SELECT COUNT(*) FROM mv_perfil_zona")
    print(f"  {cur.fetchone()[0]:,} registros")

    c.close()
    print("DONE")

except psycopg2.Error as e:
    print(f"PSYCOPG2 ERROR: {e.pgerror}")
    print(f"PGCODE: {e.pgcode}")
except Exception as e:
    print(f"EXCEPTION: {type(e).__name__}: {e}")
    traceback.print_exc()
