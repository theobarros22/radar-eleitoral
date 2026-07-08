# Golden queries — gate de qualidade dos dados TSE por UF.
# Roda apos cada importacao; toda checagem deve passar antes de a UF ser
# considerada disponivel no produto.
#
# Uso:
#   python golden_queries.py --uf RJ
#   python golden_queries.py --uf SP --refresh-mvs
import argparse

from db import connect


def run(uf: str, refresh_mvs: bool):
    conn = connect()
    cur = conn.cursor()
    falhas = []

    print(f"--- GOLDEN QUERIES: {uf} ---")

    # 1. Nenhum voto negativo
    cur.execute(
        "SELECT COUNT(*) FROM tse_votacao_secao WHERE sg_uf = %s AND qt_votos < 0", (uf,)
    )
    negativos = cur.fetchone()[0]
    print(f"1. Votos negativos: {negativos}")
    if negativos > 0:
        falhas.append(f"{negativos} votos negativos")

    # 2. Secoes orfas (votacao sem local de votacao correspondente na zona)
    cur.execute(
        """
        SELECT COUNT(DISTINCT v.cd_municipio || '-' || v.nr_zona)
        FROM tse_votacao_secao v
        LEFT JOIN tse_locais_votacao l
          ON v.ano_eleicao = l.ano_eleicao
         AND v.sg_uf = l.sg_uf
         AND v.cd_municipio = l.cd_municipio
         AND v.nr_zona = l.nr_zona
        WHERE v.sg_uf = %s AND l.id IS NULL
        """,
        (uf,),
    )
    orfas = cur.fetchone()[0]
    print(f"2. Zonas orfas (sem local de votacao): {orfas}")
    if orfas > 0:
        falhas.append(f"{orfas} zonas orfas")

    # 3. Estatisticas por ano (votacao e perfil devem existir para os mesmos anos)
    cur.execute(
        """
        SELECT ano_eleicao, COUNT(*), SUM(qt_votos)
        FROM tse_votacao_secao WHERE sg_uf = %s
        GROUP BY ano_eleicao ORDER BY ano_eleicao
        """,
        (uf,),
    )
    anos_votacao = cur.fetchall()
    for ano, regs, votos in anos_votacao:
        print(f"3. Votacao {ano}: {regs:,} registros | {votos:,} votos")
        if not votos or votos <= 0:
            falhas.append(f"soma de votos zerada em {ano}")

    cur.execute(
        """
        SELECT ano_eleicao, SUM(qt_eleitores)
        FROM tse_perfil_eleitorado WHERE sg_uf = %s
        GROUP BY ano_eleicao ORDER BY ano_eleicao
        """,
        (uf,),
    )
    for ano, eleitores in cur.fetchall():
        print(f"   Perfil {ano}: {eleitores:,} eleitores")

    if not anos_votacao:
        falhas.append("nenhum registro de votacao para a UF")

    # 4. Candidatos duplicados por chave natural
    cur.execute(
        """
        SELECT COUNT(*) FROM (
            SELECT 1
            FROM tse_candidatos
            WHERE sg_uf = %s
            GROUP BY ano_eleicao, sg_uf, cd_municipio, cd_cargo, nr_candidato
            HAVING COUNT(*) > 1
        ) d
        """,
        (uf,),
    )
    dups = cur.fetchone()[0]
    print(f"4. Candidatos duplicados (chave natural): {dups}")
    if dups > 0:
        falhas.append(f"{dups} chaves de candidato duplicadas")

    # 5. Refresh opcional das materialized views
    if refresh_mvs:
        try:
            cur.execute("SELECT refresh_all_mvs()")
            conn.commit()
            print("5. refresh_all_mvs() OK")
        except Exception as e:
            conn.rollback()
            print(f"5. refresh_all_mvs() falhou: {e}")
            falhas.append("refresh de MVs falhou")

    conn.close()

    if falhas:
        print(f"\n[FALHOU] {uf}: " + "; ".join(falhas))
        raise SystemExit(1)
    print(f"\n[OK] Golden queries verdes para {uf}.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--uf", required=True)
    parser.add_argument("--refresh-mvs", action="store_true")
    args = parser.parse_args()
    run(args.uf.upper(), args.refresh_mvs)
