#!/usr/bin/env python3
"""
PEDIDO 06-A — Coleta de noticias reais via Firecrawl Search.
Grava em noticias_monitoramento com dedupe por url. Economia: limit=5/query, max 6 queries. Recencia via tbs=qdr:w + rotacao diaria de queries.
Uso: py app/scripts/coletar_noticias_firecrawl.py [--uf RJ]
"""
import sys, time, argparse, datetime
from pathlib import Path
import requests
import psycopg2
from radar_secrets import RADAR_DB_URL, FIRECRAWL_API_KEY  # loader do projeto (PEP 562)

sys.stdout.reconfigure(encoding="utf-8")

QUERIES_BASE_RJ = [
    "política Rio de Janeiro eleições 2026",
    "Maricá prefeitura política notícias",
    "deputado federal Rio de Janeiro 2026 pré-candidatos",
    "governo estado Rio de Janeiro Cláudio Castro",
    "câmara municipal Maricá vereadores",
    "Alerj deputados estaduais Rio de Janeiro",
    "eleições 2026 Rio de Janeiro pesquisa",
    "Região dos Lagos política Niterói São Gonçalo",
    "royalties petróleo Maricá investimento",
    "PL PT Rio de Janeiro candidatos 2026",
    "segurança pública Rio de Janeiro política",
    "Baixada Fluminense prefeitos política",
    "orçamento Maricá programas sociais",
    "senador Rio de Janeiro 2026 eleição",
    "Congresso deputados Rio de Janeiro votação",
]

def firecrawl_search(key, query, limit=5):
    r = requests.post(
        "https://api.firecrawl.dev/v2/search",
        headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json"},
        json={"query": query, "limit": limit, "sources": ["news"],
              "location": "Brazil", "tbs": "qdr:w"},
        timeout=60,
    )
    r.raise_for_status()
    data = r.json().get("data", {})
    itens = []
    if isinstance(data, dict):
        for chave in ("news", "web"):
            itens.extend(data.get(chave) or [])
    elif isinstance(data, list):
        itens = data
    return itens

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--uf", default="RJ")
    args = ap.parse_args()
    uf = args.uf.upper()
    key = FIRECRAWL_API_KEY

    conn = psycopg2.connect(RADAR_DB_URL)
    cur = conn.cursor()

    # fonte 'Firecrawl Search' (cria se nao existir)
    cur.execute("SELECT id FROM fontes_monitoramento WHERE nome='Firecrawl Search' AND sg_uf=%s", (uf,))
    row = cur.fetchone()
    if row:
        fonte_id = row[0]
    else:
        cur.execute(
            "INSERT INTO fontes_monitoramento (sg_uf, tipo, nome, url, relevancia, ativo, observacoes) "
            "VALUES (%s,'portal','Firecrawl Search','https://api.firecrawl.dev',5,TRUE,'PEDIDO 06-A') RETURNING id",
            (uf,))
        fonte_id = cur.fetchone()[0]
        conn.commit()

    # termos monitorados ativos (candidatos cadastrados) tem PRIORIDADE
    cur.execute("SELECT DISTINCT term FROM monitored_terms LIMIT 3")
    extras = [f"{t[0]} {uf}" for t in cur.fetchall() if t and t[0]]
    # Rotacao diaria: janela deslizante de 5 queries base pelo dia do ano (traz angulos novos a cada dia)
    doy = datetime.date.today().timetuple().tm_yday
    pool = QUERIES_BASE_RJ
    n = len(pool)
    inicio = (doy * 5) % n
    rotacionadas = [pool[(inicio + i) % n] for i in range(5)]
    queries = (extras + rotacionadas)[:6]

    cur.execute("SELECT url FROM noticias_monitoramento WHERE url IS NOT NULL")
    vistas = {r[0] for r in cur.fetchall()}

    novas, total_resultados = 0, 0
    for q in queries:
        print(f"[query] {q}")
        try:
            itens = firecrawl_search(key, q)
        except Exception as e:
            print(f"  ERRO na busca: {e}")
            continue
        total_resultados += len(itens)
        for it in itens:
            url = it.get("url")
            if not url or url in vistas:
                continue
            vistas.add(url)
            titulo = (it.get("title") or "")[:500]
            resumo = (it.get("description") or it.get("snippet") or "")[:2000]
            pub = it.get("date") or it.get("publishedDate")
            # Firecrawl pode mandar data relativa ('1 day ago') — so aceita ISO
            if pub and not (isinstance(pub, str) and len(pub) >= 10 and pub[4] == '-' and pub[7] == '-'):
                pub = None
            cur.execute(
                """INSERT INTO noticias_monitoramento
                   (fonte_id, sg_uf, titulo, resumo, url, publicado_at, coletado_at,
                    processado_ia, origem, autor, url_imagem)
                   VALUES (%s,%s,%s,%s,%s,%s,now(),FALSE,'scraping',%s,%s)""",
                (fonte_id, uf, titulo, resumo, url, pub,
                 (it.get("source") or None), (it.get("imageUrl") or None)))
            novas += 1
        conn.commit()
        time.sleep(1)

    print(f"CONCLUIDO: {total_resultados} resultados, {novas} noticias novas gravadas ({uf}).")
    cur.close(); conn.close()

if __name__ == "__main__":
    main()
