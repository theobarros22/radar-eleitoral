import sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
import psycopg2
from radar_secrets import RADAR_DB_URL
c = psycopg2.connect(RADAR_DB_URL)
cur = c.cursor()
cur.execute("SELECT matviewname FROM pg_matviews")
print("matviews:", [r[0] for r in cur.fetchall()])
for obj in ("mv_espectro_por_zona", "vw_indice_ideologico_municipio", "vw_indice_ideologico_zona", "vw_municipio_centroide"):
    cur.execute("""SELECT grantee, string_agg(privilege_type, ',') FROM information_schema.role_table_grants
                   WHERE table_name=%s AND grantee IN ('anon','authenticated','service_role') GROUP BY grantee""", (obj,))
    print(obj, "grants:", cur.fetchall())
# invoker?
cur.execute("""SELECT c.relname, c.reloptions FROM pg_class c WHERE c.relname LIKE 'vw_indice_ideologico%' OR c.relname='vw_municipio_centroide'""")
print("reloptions:", cur.fetchall())
c.close()
