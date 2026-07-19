import sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
import psycopg2
from radar_secrets import RADAR_DB_URL

conn = psycopg2.connect(RADAR_DB_URL)
with conn.cursor() as cur:
    cur.execute("set statement_timeout='120s'")

    print("== 1. Cobertura bruta tse_votacao_secao por UF/ano ==")
    cur.execute("""SELECT sg_uf, ano_eleicao, count(*), count(DISTINCT cd_municipio)
                   FROM tse_votacao_secao WHERE sg_uf IN ('RJ','PR') GROUP BY 1,2 ORDER BY 1,2""")
    for r in cur.fetchall(): print(r)

    print("\n== 2. cd_cargo nulo (não deveria existir) ==")
    cur.execute("""SELECT sg_uf, count(*) FROM tse_votacao_secao
                   WHERE sg_uf IN ('RJ','PR') AND cd_cargo IS NULL GROUP BY 1""")
    print(cur.fetchall())

    print("\n== 3. sg_partido nulo/vazio (branco/nulo esperado, não erro de import) ==")
    cur.execute("""SELECT sg_uf, count(*) FROM tse_votacao_secao
                   WHERE sg_uf IN ('RJ','PR') AND (sg_partido IS NULL OR sg_partido='') GROUP BY 1""")
    print(cur.fetchall())

    print("\n== 4. Pré-agregação tse_votos_zona_candidato (M-066) atualizada e íntegra ==")
    cur.execute("""SELECT sg_uf, cd_cargo, count(*), sum(tot_votos) FROM tse_votos_zona_candidato
                   WHERE sg_uf IN ('RJ','PR') GROUP BY 1,2 ORDER BY 1,2""")
    for r in cur.fetchall(): print(r)

    print("\n== 5. Sanidade: soma agregada == soma fonte (cargo 6) ==")
    for uf in ("RJ","PR"):
        cur.execute("SELECT sum(qt_votos) FROM tse_votacao_secao WHERE sg_uf=%s AND cd_cargo=6", (uf,))
        fonte = cur.fetchone()[0]
        cur.execute("SELECT sum(tot_votos) FROM tse_votos_zona_candidato WHERE sg_uf=%s AND cd_cargo=6", (uf,))
        agg = cur.fetchone()[0]
        print(uf, "fonte:", fonte, "agregado:", agg, "OK" if fonte==agg else "DIVERGENTE!!")

    print("\n== 6. tse_eleitores_zona (M-061) cobertura ==")
    cur.execute("""SELECT sg_uf, count(*), sum(total_eleitores) FROM tse_eleitores_zona
                   WHERE sg_uf IN ('RJ','PR') GROUP BY 1""")
    print(cur.fetchall())

    print("\n== 7. municipios_correspondencia cobertura ==")
    cur.execute("""SELECT sg_uf, count(*) FROM municipios_correspondencia WHERE sg_uf IN ('RJ','PR','SP') GROUP BY 1""")
    print(cur.fetchall())

    print("\n== 8. tse_locais_votacao (centroides M-070) ==")
    cur.execute("""SELECT sg_uf, count(*), count(DISTINCT cd_municipio), count(latitude) FROM tse_locais_votacao
                   WHERE sg_uf IN ('RJ','PR','SP') GROUP BY 1""")
    print(cur.fetchall())

    print("\n== 9. dim_vagas_eletivas (M-065 Codex) cargo 6/8/13 cobertura RJ/PR/SP ==")
    cur.execute("""SELECT sg_uf, cd_cargo, count(*) FROM dim_vagas_eletivas WHERE sg_uf IN ('RJ','PR','SP') GROUP BY 1,2 ORDER BY 1,2""")
    print(cur.fetchall())

    print("\n== 10. Estado ATUAL de SP (pra saber o ponto de partida se destravar) ==")
    cur.execute("""SELECT sg_uf, ano_eleicao, count(*) FROM tse_votacao_secao WHERE sg_uf='SP' GROUP BY 1,2""")
    print("SP votacao_secao:", cur.fetchall())
    cur.execute("""SELECT count(*) FROM tse_votos_zona_candidato WHERE sg_uf='SP'""")
    print("SP pre-agregado:", cur.fetchone())
    cur.execute("""SELECT count(*) FROM municipios_correspondencia WHERE sg_uf='SP'""")
    print("SP correspondencia:", cur.fetchone())
conn.close()
