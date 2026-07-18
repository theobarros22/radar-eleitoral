import sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
import psycopg2
from radar_secrets import RADAR_DB_URL

conn = psycopg2.connect(RADAR_DB_URL)
with conn.cursor() as cur:
    for role in ("anon", "authenticated", "service_role"):
        cur.execute("""
            SELECT has_function_privilege(%s, 'public.fn_refresh_votos_zona_candidato(text)', 'execute'),
                   has_function_privilege(%s, 'public.fn_zonas_com_votacao(character, character varying, character varying)', 'execute')
        """, (role, role))
        r = cur.fetchone()
        print(f"{role:14} refresh={r[0]}  zonas={r[1]}")
conn.close()
