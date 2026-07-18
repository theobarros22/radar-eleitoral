import sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
import psycopg2
from radar_secrets import RADAR_DB_URL

CAMP = "520f0a6e-98e2-4f15-bcd2-f474736bd9eb"
conn = psycopg2.connect(RADAR_DB_URL)
with conn.cursor() as cur:
    cur.execute("""
        SELECT classificacao, count(*),
               round(min(score_prioridade)::numeric,1), round(max(score_prioridade)::numeric,1)
        FROM scores_territoriais WHERE campanha_id=%s
        GROUP BY 1 ORDER BY 3 DESC
    """, (CAMP,))
    print("classificacao | qtd | min | max")
    for r in cur.fetchall(): print(r)

    cur.execute("""
        SELECT round(avg(score_prioridade)::numeric,2) media,
               round(stddev(score_prioridade)::numeric,2) desvio,
               count(DISTINCT nr_zona) zonas, count(*) linhas,
               count(*) FILTER (WHERE explicacao->>'fonte' IS NOT NULL) com_fonte,
               max(calculado_em) ultimo
        FROM scores_territoriais WHERE campanha_id=%s
    """, (CAMP,))
    print("\nmedia/desvio/zonas/linhas/com_fonte/ultimo:", cur.fetchone())

    cur.execute("""
        SELECT nr_zona, cd_municipio, score_prioridade, classificacao,
               explicacao->>'votos_total' vt, explicacao->>'votos_candidato' vc
        FROM scores_territoriais WHERE campanha_id=%s
        ORDER BY score_prioridade DESC LIMIT 5
    """, (CAMP,))
    print("\ntop5:")
    for r in cur.fetchall(): print(r)
conn.close()
