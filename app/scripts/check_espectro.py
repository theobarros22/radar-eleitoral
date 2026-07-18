import sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
import psycopg2
from radar_secrets import RADAR_DB_URL

conn = psycopg2.connect(RADAR_DB_URL)
with conn.cursor() as cur:
    # 1. view existe? que tipo? colunas?
    cur.execute("""SELECT table_name, table_type FROM information_schema.tables
                   WHERE table_name LIKE '%indice_ideologico%'""")
    print("tables/views:", cur.fetchall())
    cur.execute("""SELECT matviewname FROM pg_matviews WHERE matviewname LIKE '%ideologico%'""")
    print("matviews:", cur.fetchall())

    cur.execute("""SELECT column_name FROM information_schema.columns
                   WHERE table_name='vw_indice_ideologico_municipio' ORDER BY ordinal_position""")
    print("cols mun:", [r[0] for r in cur.fetchall()])

    # 2. dados por UF
    try:
        cur.execute("SELECT sg_uf, count(*), count(indice_ideologico) FROM vw_indice_ideologico_municipio GROUP BY 1")
        print("mun por UF:", cur.fetchall())
    except Exception as e:
        print("err mun:", e); conn.rollback()

    # 3. grants da view pra authenticated
    cur.execute("""SELECT grantee, privilege_type FROM information_schema.role_table_grants
                   WHERE table_name='vw_indice_ideologico_municipio'""")
    print("grants:", cur.fetchall())

    # 4. fonte de centroides: ibge_municipios tem lat/lon?
    cur.execute("""SELECT column_name FROM information_schema.columns
                   WHERE table_name='ibge_municipios' ORDER BY ordinal_position""")
    print("cols ibge_municipios:", [r[0] for r in cur.fetchall()])

    # 5. locais de votacao geocodados por municipio (centroide medio) — RJ
    cur.execute("""SELECT table_name FROM information_schema.tables
                   WHERE table_name ILIKE '%local%vota%' OR table_name ILIKE '%locais%'""")
    print("tabelas locais:", cur.fetchall())
conn.close()
