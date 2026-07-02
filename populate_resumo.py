"""Popula mv_resumo_municipio por UF via conexao direta."""
from radar_secrets import RADAR_DB_PASSWORD
import psycopg2, time, sys
sys.stdout.reconfigure(encoding='utf-8')

c = psycopg2.connect(
    host="db.oshiovjmopuyrxzborli.supabase.co",
    port=5432, dbname="postgres", user="postgres",
    password=RADAR_DB_PASSWORD, connect_timeout=60
)
c.autocommit = True
cur = c.cursor()

# Verificar se tabela existe
cur.execute("SELECT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name='mv_resumo_municipio' AND table_type='BASE TABLE')")
is_table = cur.fetchone()[0]

if not is_table:
    # Checar se existe como MV
    cur.execute("SELECT EXISTS (SELECT 1 FROM pg_matviews WHERE matviewname='mv_resumo_municipio')")
    is_mv = cur.fetchone()[0]
    if is_mv:
        cur.execute("DROP MATERIALIZED VIEW mv_resumo_municipio CASCADE")
    cur.execute("""CREATE TABLE mv_resumo_municipio (
        sg_uf TEXT, cd_municipio INTEGER, ano_eleicao SMALLINT,
        total_zonas INTEGER, total_secoes INTEGER, total_votos BIGINT, total_candidatos INTEGER
    )""")

# Limpar dados existentes
cur.execute("DELETE FROM mv_resumo_municipio")

# Pegar lista de UFs
cur.execute("SELECT DISTINCT sg_uf FROM tse_votacao_secao ORDER BY 1")
ufs = [r[0] for r in cur.fetchall()]

with open("C:\\temp\\resumo_progress.txt", "w") as f:
    f.write(f"UFs: {ufs}\n")
    f.flush()

    total_rows = 0
    for uf in ufs:
        t0 = time.time()
        cur.execute("""
            INSERT INTO mv_resumo_municipio
            SELECT v.sg_uf, v.cd_municipio, v.ano_eleicao,
                COUNT(DISTINCT v.nr_zona)::INTEGER,
                COUNT(DISTINCT v.nr_secao)::INTEGER,
                SUM(v.qt_votos),
                COUNT(DISTINCT v.nr_candidato)::INTEGER
            FROM tse_votacao_secao v
            WHERE v.sg_uf = %s
            GROUP BY v.sg_uf, v.cd_municipio, v.ano_eleicao
        """, (uf,))
        rows = cur.rowcount
        total_rows += rows
        elapsed = time.time() - t0
        msg = f"  {uf}: +{rows} rows ({elapsed:.1f}s)"
        f.write(msg + "\n")
        f.flush()

    # Index
    f.write("Creating index...\n")
    f.flush()
    cur.execute("CREATE UNIQUE INDEX idx_mv_resumo ON mv_resumo_municipio(sg_uf, cd_municipio, ano_eleicao)")

    cur.execute("SELECT COUNT(*) FROM mv_resumo_municipio")
    final = cur.fetchone()[0]
    f.write(f"TOTAL: {final}\nDONE!\n")

c.close()
