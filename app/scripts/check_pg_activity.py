import sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
import psycopg2
from radar_secrets import RADAR_DB_URL

conn = psycopg2.connect(RADAR_DB_URL)
conn.autocommit = True
with conn.cursor() as cur:
    cur.execute("""SELECT pid, state, wait_event_type, wait_event,
                          now()-query_start as duration, left(query,80)
                   FROM pg_stat_activity
                   WHERE datname = current_database() AND pid <> pg_backend_pid()
                   ORDER BY duration DESC NULLS LAST""")
    rows = cur.fetchall()
    print(f"total conexoes: {len(rows)}")
    for r in rows:
        print(r)

    print("\n== locks bloqueados ==")
    cur.execute("""SELECT blocked_locks.pid AS blocked_pid,
                          blocking_locks.pid AS blocking_pid,
                          blocked_activity.query AS blocked_query
                   FROM pg_catalog.pg_locks blocked_locks
                   JOIN pg_catalog.pg_stat_activity blocked_activity ON blocked_activity.pid = blocked_locks.pid
                   JOIN pg_catalog.pg_locks blocking_locks
                     ON blocking_locks.locktype = blocked_locks.locktype
                    AND blocking_locks.database IS NOT DISTINCT FROM blocked_locks.database
                    AND blocking_locks.relation IS NOT DISTINCT FROM blocked_locks.relation
                    AND blocking_locks.pid != blocked_locks.pid
                   JOIN pg_catalog.pg_stat_activity blocking_activity ON blocking_activity.pid = blocking_locks.pid
                   WHERE NOT blocked_locks.granted""")
    for r in cur.fetchall(): print(r)
conn.close()
