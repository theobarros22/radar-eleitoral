import sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
import psycopg2
from radar_secrets import RADAR_DB_URL

conn = psycopg2.connect(RADAR_DB_URL)
conn.autocommit = True
with conn.cursor() as cur:
    cur.execute("set statement_timeout='15s'")

    # 0. mata qualquer scan pendurado das minhas tentativas anteriores
    cur.execute("""SELECT pg_terminate_backend(pid) FROM pg_stat_activity
                   WHERE state='active' AND query ILIKE '%tse_votacao_secao%' AND pid <> pg_backend_pid()""")
    print("terminadas:", cur.fetchall())

    print("\n== RJ/PR via pre-agregacao (rapida) ==")
    cur.execute("""SELECT sg_uf, cd_cargo, count(*), sum(tot_votos) FROM tse_votos_zona_candidato
                   WHERE sg_uf IN ('RJ','PR') GROUP BY 1,2 ORDER BY 1,2""")
    for r in cur.fetchall(): print(r)

    print("\n== tse_eleitores_zona RJ/PR ==")
    cur.execute("SELECT sg_uf, count(*), sum(total_eleitores) FROM tse_eleitores_zona WHERE sg_uf IN ('RJ','PR') GROUP BY 1")
    print(cur.fetchall())

    print("\n== municipios_correspondencia RJ/PR/SP ==")
    cur.execute("SELECT sg_uf, count(*) FROM municipios_correspondencia WHERE sg_uf IN ('RJ','PR','SP') GROUP BY 1")
    print(cur.fetchall())

    print("\n== tse_locais_votacao (centroides) RJ/PR/SP ==")
    cur.execute("SELECT sg_uf, count(*), count(DISTINCT cd_municipio) FROM tse_locais_votacao WHERE sg_uf IN ('RJ','PR','SP') GROUP BY 1")
    print(cur.fetchall())

    print("\n== dim_vagas_eletivas RJ/PR/SP (cargo 6) ==")
    cur.execute("SELECT sg_uf, cd_cargo, count(*) FROM dim_vagas_eletivas WHERE sg_uf IN ('RJ','PR','SP') AND cd_cargo=6 GROUP BY 1,2")
    print(cur.fetchall())

    print("\n== ESTADO ATUAL SP (pra saber ponto de partida) ==")
    cur.execute("SELECT count(*) FROM tse_votos_zona_candidato WHERE sg_uf='SP'")
    print("SP pre-agregado:", cur.fetchone())
    cur.execute("SELECT count(*) FROM municipios_correspondencia WHERE sg_uf='SP'")
    print("SP correspondencia:", cur.fetchone())
    cur.execute("SELECT count(*) FROM tse_locais_votacao WHERE sg_uf='SP'")
    print("SP locais votacao:", cur.fetchone())

    print("\n== staleness das stats (ultimo ANALYZE) ==")
    cur.execute("""SELECT relname, last_autoanalyze, last_analyze FROM pg_stat_user_tables
                   WHERE relname IN ('tse_votacao_2022','tse_votacao_2024','tse_votos_zona_candidato')""")
    print(cur.fetchall())
conn.close()
