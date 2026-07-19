import psycopg2, os
from radar_secrets import RADAR_DB_PASSWORD
conn = psycopg2.connect(f'postgresql://postgres:{RADAR_DB_PASSWORD}@db.oshiovjmopuyrxzborli.supabase.co:5432/postgres')
cur = conn.cursor()
cur.execute("""
          SELECT c.sg_partido, SUM(vs.qt_votos) AS votos
          FROM tse_votacao_secao vs
          JOIN tse_candidatos c ON (vs.nr_candidato = c.nr_candidato AND c.ano_eleicao = vs.ano_eleicao AND c.sg_uf = vs.sg_uf AND c.cd_cargo = vs.cd_cargo)
          WHERE vs.sg_uf='SP' AND vs.ano_eleicao=2022 AND vs.cd_cargo=6 AND vs.qt_votos>0
          GROUP BY c.sg_partido LIMIT 5
""")
print(cur.fetchall())
