import sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
import psycopg2
from radar_secrets import RADAR_DB_URL

conn = psycopg2.connect(RADAR_DB_URL)
with conn.cursor() as cur:
    cur.execute("""SELECT cd_municipio_ibge, nm_municipio FROM municipios_correspondencia
                   WHERE sg_uf='RJ' AND nm_municipio ILIKE 'niter%'""")
    print("correspondencia:", cur.fetchall())

    cur.execute("SELECT count(*) FROM ibge_indicadores")
    print("ibge_indicadores total:", cur.fetchone())

    cur.execute("""SELECT column_name FROM information_schema.columns
                   WHERE table_name='ibge_indicadores' ORDER BY ordinal_position""")
    print("cols:", [r[0] for r in cur.fetchall()])

    cur.execute("SELECT count(*), count(pib_per_capita), count(renda_media) FROM ibge_indicadores WHERE cd_municipio_ibge::text LIKE '33%'")
    print("indicadores RJ (total, com_pib, com_renda):", cur.fetchone())

    cur.execute("""SELECT * FROM ibge_indicadores WHERE cd_municipio_ibge=3303302 LIMIT 2""")
    print("niteroi rows:", cur.fetchall())

    # RLS policies das tabelas ibge
    cur.execute("""SELECT tablename, policyname, roles FROM pg_policies
                   WHERE tablename IN ('ibge_indicadores','ibge_municipios')""")
    print("policies:", cur.fetchall())
    cur.execute("""SELECT relname, relrowsecurity FROM pg_class
                   WHERE relname IN ('ibge_indicadores','ibge_municipios')""")
    print("rls:", cur.fetchall())
conn.close()
