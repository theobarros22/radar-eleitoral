import sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
import psycopg2
from radar_secrets import RADAR_DB_URL

conn = psycopg2.connect(RADAR_DB_URL)
conn.autocommit = True
with conn.cursor() as cur:
    print("== indices em tse_votacao_secao ==")
    cur.execute("""SELECT indexname, indexdef FROM pg_indexes WHERE tablename='tse_votacao_secao'""")
    for r in cur.fetchall(): print(r[0]); print("   ", r[1])

    print("\n== tamanho da tabela e das particoes (se houver) ==")
    cur.execute("""SELECT relname, pg_size_pretty(pg_total_relation_size(oid))
                   FROM pg_class WHERE relname LIKE 'tse_votacao_secao%' ORDER BY relname""")
    for r in cur.fetchall(): print(r)

    print("\n== e' particionada? ==")
    cur.execute("""SELECT count(*) FROM pg_partitioned_table pt
                   JOIN pg_class c ON c.oid=pt.partrelid WHERE c.relname='tse_votacao_secao'""")
    print("particionada:", cur.fetchone())

    print("\n== plano real da query lenta (RJ, mais rapido de testar) ==")
    cur.execute("set statement_timeout='30s'")
    try:
        cur.execute("""EXPLAIN (ANALYZE, BUFFERS, FORMAT TEXT)
                       SELECT sum(qt_votos) FROM tse_votacao_secao WHERE sg_uf='RJ' AND cd_cargo=6""")
        for r in cur.fetchall(): print(r[0])
    except Exception as e:
        print("timeout/erro:", e)

    print("\n== outros indices grandes/redundantes no schema (visao geral) ==")
    cur.execute("""SELECT schemaname, relname, indexrelname, pg_size_pretty(pg_relation_size(indexrelid)) sz,
                          idx_scan
                   FROM pg_stat_user_indexes
                   WHERE schemaname='public'
                   ORDER BY pg_relation_size(indexrelid) DESC LIMIT 15""")
    for r in cur.fetchall(): print(r)

    print("\n== tabelas maiores do banco (candidatas a vacuum/otimizacao) ==")
    cur.execute("""SELECT relname, pg_size_pretty(pg_total_relation_size(relid)) total,
                          n_live_tup, n_dead_tup, last_autovacuum, last_autoanalyze
                   FROM pg_stat_user_tables ORDER BY pg_total_relation_size(relid) DESC LIMIT 12""")
    for r in cur.fetchall(): print(r)
conn.close()
