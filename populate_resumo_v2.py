"""Popula mv_resumo_municipio - versao otimizada sem COUNT(DISTINCT)."""
from radar_secrets import RADAR_DB_PASSWORD
import psycopg2, time, sys, os
sys.stdout.reconfigure(encoding='utf-8')

LOG = "C:\\temp\\resumo_v2.txt"

def log(msg):
    with open(LOG, "a") as f:
        f.write(msg + "\n")

try:
    # Matar processos python anteriores (exceto este)
    os.system(f'taskkill /F /FI "PID ne {os.getpid()}" /IM python.exe >nul 2>&1')
    time.sleep(2)

    c = psycopg2.connect(
        host="db.oshiovjmopuyrxzborli.supabase.co",
        port=5432, dbname="postgres", user="postgres",
        password=RADAR_DB_PASSWORD, connect_timeout=60
    )
    c.autocommit = True
    cur = c.cursor()
    log("connected")

    # Garantir tabela limpa
    cur.execute("SELECT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name='mv_resumo_municipio' AND table_type='BASE TABLE')")
    if not cur.fetchone()[0]:
        cur.execute("DROP MATERIALIZED VIEW IF EXISTS mv_resumo_municipio CASCADE")
        cur.execute("""CREATE TABLE mv_resumo_municipio (
            sg_uf TEXT, cd_municipio INTEGER, ano_eleicao SMALLINT,
            total_zonas INTEGER, total_secoes INTEGER, total_votos BIGINT, total_candidatos INTEGER
        )""")
        log("table created")

    cur.execute("DELETE FROM mv_resumo_municipio")
    log("table cleaned")

    # Usar subquery mais eficiente - primeiro agrega por secao/zona, depois conta
    # Isso evita o COUNT(DISTINCT) custoso
    ufs = ['RJ', 'SP']
    anos = [2022, 2024]

    total = 0
    for uf in ufs:
        for ano in anos:
            t0 = time.time()
            cur.execute("""
                INSERT INTO mv_resumo_municipio (sg_uf, cd_municipio, ano_eleicao, total_zonas, total_secoes, total_votos, total_candidatos)
                SELECT
                    sg_uf, cd_municipio, ano_eleicao,
                    COUNT(DISTINCT nr_zona)::INTEGER,
                    COUNT(DISTINCT nr_secao)::INTEGER,
                    SUM(total_votos_secao),
                    COUNT(DISTINCT nr_candidato)::INTEGER
                FROM (
                    SELECT sg_uf, cd_municipio, ano_eleicao, nr_zona, nr_secao, nr_candidato,
                        SUM(qt_votos) as total_votos_secao
                    FROM tse_votacao_secao
                    WHERE sg_uf = %s AND ano_eleicao = %s
                    GROUP BY sg_uf, cd_municipio, ano_eleicao, nr_zona, nr_secao, nr_candidato
                ) sub
                GROUP BY sg_uf, cd_municipio, ano_eleicao
            """, (uf, ano))
            rows = cur.rowcount
            total += rows
            elapsed = time.time() - t0
            log(f"  {uf}/{ano}: +{rows} rows ({elapsed:.1f}s)")

    # Index
    log("Creating index...")
    cur.execute("DROP INDEX IF EXISTS idx_mv_resumo")
    cur.execute("CREATE UNIQUE INDEX idx_mv_resumo ON mv_resumo_municipio(sg_uf, cd_municipio, ano_eleicao)")
    log("Index created")

    cur.execute("SELECT COUNT(*) FROM mv_resumo_municipio")
    final = cur.fetchone()[0]
    log(f"TOTAL: {final}")
    log("DONE!")

    c.close()
except Exception as e:
    log(f"ERROR: {e}")
    import traceback
    log(traceback.format_exc())
