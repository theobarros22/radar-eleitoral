# Coleta noticias do Google News RSS para cada campanha ativa e grava na tabela
# unificada noticias_monitoramento (migration 021). Dedup pela constraint UNIQUE(url).
#
# Este script e o precursor da edge function agendada (Fase 3 do plano);
# ate la, pode ser rodado manualmente ou via agendador local.
#
# Uso:
#   python sync_news.py
import time
from datetime import datetime, timezone

import feedparser
from bs4 import BeautifulSoup

from db import connect


def clean_html(raw_html: str) -> str:
    return BeautifulSoup(raw_html or "", "html.parser").get_text()


def parse_published(entry) -> datetime | None:
    parsed = getattr(entry, "published_parsed", None)
    if not parsed:
        return None
    return datetime.fromtimestamp(time.mktime(parsed), tz=timezone.utc)


def fetch_news(nome_candidato: str, sg_uf: str) -> list[dict]:
    query = f'"{nome_candidato}" {sg_uf}'
    url = f"https://news.google.com/rss/search?q={query}&hl=pt-BR&gl=BR&ceid=BR:pt-419"
    feed = feedparser.parse(url)
    articles = []
    for entry in feed.entries:
        articles.append({
            "titulo": entry.title,
            "url": entry.link,
            "publicado_at": parse_published(entry),
            "fonte": entry.source.title if hasattr(entry, "source") else "Google News",
            "resumo": clean_html(entry.summary) if hasattr(entry, "summary") else "",
        })
    return articles


def sync_all_news():
    conn = connect()
    conn.autocommit = True
    cur = conn.cursor()

    cur.execute(
        "SELECT id, nome_candidato, sg_uf FROM campanhas WHERE status = 'ativa'"
    )
    campanhas = cur.fetchall()

    if not campanhas:
        print("Nenhuma campanha ativa cadastrada.")
        return

    total_inseridas = 0
    for campanha_id, nome_candidato, sg_uf in campanhas:
        print(f"Buscando noticias para: {nome_candidato} ({sg_uf})...")
        for art in fetch_news(nome_candidato, sg_uf):
            cur.execute(
                """
                INSERT INTO noticias_monitoramento
                    (sg_uf, titulo, resumo, url, autor, publicado_at,
                     candidatos_mencionados, tags)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
                ON CONFLICT (url) DO NOTHING
                """,
                (
                    sg_uf,
                    art["titulo"],
                    art["resumo"],
                    art["url"],
                    art["fonte"],
                    art["publicado_at"],
                    [nome_candidato],
                    ["google_news", f"campanha:{campanha_id}"],
                ),
            )
            total_inseridas += cur.rowcount

    print(f"Sincronizacao concluida. {total_inseridas} novas noticias inseridas.")
    cur.close()
    conn.close()


if __name__ == "__main__":
    sync_all_news()
