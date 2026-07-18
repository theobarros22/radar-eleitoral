# Diagnostico 18/07 — discrepancia ranking 91 vs 183 zonas (Beny)
import sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
import psycopg2
from radar_secrets import RADAR_DB_URL

CAMP = "520f0a6e-98e2-4f15-bcd2-f474736bd9eb"

conn = psycopg2.connect(RADAR_DB_URL)
with conn.cursor() as cur:
    print("== 1. scores por modelo_versao ==")
    cur.execute("""
        SELECT modelo_versao, count(*), min(calculado_em)::date, max(calculado_em)::date,
               count(DISTINCT nr_zona) zonas_distintas,
               round(avg(score_prioridade)::numeric,2) media
        FROM scores_territoriais WHERE campanha_id=%s
        GROUP BY modelo_versao ORDER BY 1
    """, (CAMP,))
    for r in cur.fetchall(): print(r)

    print("\n== 2. classificacao por modelo ==")
    cur.execute("""
        SELECT modelo_versao, classificacao, count(*)
        FROM scores_territoriais WHERE campanha_id=%s
        GROUP BY 1,2 ORDER BY 1,2
    """, (CAMP,))
    for r in cur.fetchall(): print(r)

    print("\n== 3. nr_zona nos modelos ==")
    cur.execute("""
        SELECT modelo_versao, nr_zona, count(*)
        FROM scores_territoriais WHERE campanha_id=%s
        GROUP BY 1,2 ORDER BY 1,3 DESC LIMIT 15
    """, (CAMP,))
    for r in cur.fetchall(): print(r)

    print("\n== 4. explicacao->fonte por modelo ==")
    cur.execute("""
        SELECT modelo_versao, explicacao->>'fonte' fonte, count(*)
        FROM scores_territoriais WHERE campanha_id=%s
        GROUP BY 1,2 ORDER BY 1,3 DESC
    """, (CAMP,))
    for r in cur.fetchall(): print(r)

    print("\n== 5. cargos na pre-agregacao tse_votos_zona_candidato (deveria ter cd_cargo? colunas) ==")
    cur.execute("""
        SELECT column_name, data_type FROM information_schema.columns
        WHERE table_name='tse_votos_zona_candidato' ORDER BY ordinal_position
    """)
    for r in cur.fetchall(): print(r)

    print("\n== 6. cargos reais em tse_votacao_secao RJ ==")
    cur.execute("""
        SELECT ano_eleicao, cd_cargo, ds_cargo, count(*)
        FROM tse_votacao_secao WHERE sg_uf='RJ'
        GROUP BY 1,2,3 ORDER BY 1,2
    """)
    for r in cur.fetchall(): print(r)

conn.close()
