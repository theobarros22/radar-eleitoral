import sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
import psycopg2
from radar_secrets import RADAR_DB_URL

conn = psycopg2.connect(RADAR_DB_URL)
conn.autocommit = True
with conn.cursor() as cur:
    cur.execute("set statement_timeout='30s'")

    print("== 1. Partidos hoje mapeados em partidos_espectro ==")
    cur.execute("SELECT sg_partido, espectro, score FROM partidos_espectro ORDER BY sg_partido")
    mapeados = cur.fetchall()
    for r in mapeados: print(r)
    sg_mapeados = {r[0] for r in mapeados}

    print("\n== 2. sg_partido distintos em tse_votacao_secao (via pre-agregacao RJ/PR, rapido) ==")
    cur.execute("SELECT DISTINCT sg_partido FROM tse_votos_zona_candidato WHERE sg_uf IN ('RJ','PR') ORDER BY 1")
    reais = [r[0] for r in cur.fetchall()]
    print(reais)

    print("\n== 3. Partidos com votos que NAO estao mapeados (excluidos hoje do indice, silenciosamente) ==")
    faltando = [p for p in reais if p not in sg_mapeados]
    print(faltando)

    print("\n== 4. Volume de votos perdido por partido nao mapeado (RJ, cargo 6 amostra) ==")
    if faltando:
        cur.execute(f"""SELECT sg_partido, sum(tot_votos) FROM tse_votos_zona_candidato
                        WHERE sg_uf='RJ' AND sg_partido = ANY(%s) GROUP BY 1 ORDER BY 2 DESC""", (faltando,))
        for r in cur.fetchall(): print(r)

    print("\n== 5. Maricá hoje: indice atual + breakdown por cargo (pra provar a diluicao) ==")
    cur.execute("SELECT cd_municipio_tse FROM municipios_correspondencia WHERE sg_uf='RJ' AND nm_municipio ILIKE 'marica'")
    cd = cur.fetchone()
    print("cd_municipio Marica:", cd)
    if cd:
        cd_mun = cd[0]
        cur.execute("""SELECT cd_cargo, sg_partido, sum(tot_votos) FROM tse_votos_zona_candidato
                       WHERE sg_uf='RJ' AND cd_municipio=%s GROUP BY 1,2 ORDER BY 1, 3 DESC""", (cd_mun,))
        for r in cur.fetchall(): print(r)
conn.close()
