#!/usr/bin/env python3
"""
Coletor automático de notícias RSS para o Radar Eleitoral PR.
Executa a cada invocação — agendar via Task Scheduler ou cron.

Uso:
  python coletar_noticias.py              # coleta todas as fontes RSS
  python coletar_noticias.py --force      # reinsere mesmo se URL já existe
"""
import os, sys, re, argparse
from datetime import datetime, timezone
from pathlib import Path

sys.stdout.reconfigure(encoding='utf-8')

try:
    import feedparser
    from supabase import create_client
    from dotenv import load_dotenv
except ImportError:
    os.system("pip install feedparser supabase python-dotenv --break-system-packages -q")
    import feedparser
    from supabase import create_client
    from dotenv import load_dotenv

load_dotenv(Path(__file__).parent / ".env")
SUPABASE_URL = os.getenv("SUPABASE_URL", "https://oshiovjmopuyrxzborli.supabase.co")
SUPABASE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY", "")

# ── Municípios de interesse (PR) ──────────────────────────────
MUNICIPIOS_PR = [
    "paranaguá", "curitiba", "são josé dos pinhais", "são josé",
    "londrina", "maringá", "cascavel", "foz do iguaçu", "ponta grossa",
    "guarapuava", "campo mourão", "araucária", "colombo", "almirante tamandaré",
    "umuarama", "apucarana", "pinhais", "piraquara", "fazenda rio grande",
    "matinhos", "pontal", "pontal do paraná",
]

# Palavras-chave políticas / eleitorais
PALAVRAS_POLITICAS = [
    "candidato", "candidata", "eleição", "eleições", "vereador", "vereadora",
    "prefeito", "prefeita", "deputado", "deputada", "partido", "TSE",
    "campanha", "urna", "voto", "votos", "eleitorado", "coligação",
    "PT", "PL", "MDB", "PP", "PSB", "Republicanos", "PSDB", "PDT",
    "Solidariedade", "Avante", "Podemos", "PSD", "União Brasil",
]

def detectar_municipios(texto: str) -> list[str]:
    texto_low = texto.lower()
    return [m for m in MUNICIPIOS_PR if m in texto_low]

def detectar_sentimento(texto: str) -> str:
    texto_low = texto.lower()
    neg = ["escândalo", "denúncia", "crime", "fraude", "corrupção", "irregularidade",
           "investigado", "operação policial", "prisão", "irregularidades", "abuso",
           "assassinato", "morte", "tragédia", "colapso", "crise", "caos"]
    pos = ["inauguração", "obra entregue", "aprovado", "conquista", "crescimento",
           "investimento", "melhoria", "avanço", "progresso", "benefício"]
    alerta = ["manifesto", "protesto", "greve", "paralisação", "bloqueio",
              "interdição", "desabamento", "enchente", "alagamento", "emergência"]

    if any(w in texto_low for w in alerta): return "alerta"
    if any(w in texto_low for w in neg):    return "negativo"
    if any(w in texto_low for w in pos):    return "positivo"
    return "neutro"

def is_relevante(titulo: str, resumo: str) -> bool:
    texto = (titulo + " " + (resumo or "")).lower()
    # Relevante se menciona município PR ou palavra política
    return (
        any(m in texto for m in MUNICIPIOS_PR) or
        any(p.lower() in texto for p in PALAVRAS_POLITICAS)
    )

def parse_data(entry) -> str | None:
    for attr in ("published_parsed", "updated_parsed", "created_parsed"):
        val = getattr(entry, attr, None)
        if val:
            try:
                dt = datetime(*val[:6], tzinfo=timezone.utc)
                return dt.isoformat()
            except Exception:
                pass
    return None

def coletar(force=False):
    sb = create_client(SUPABASE_URL, SUPABASE_KEY)

    # Buscar fontes com RSS ativas
    r = sb.table("fontes_monitoramento").select("id,nome,rss_url,sg_uf").eq("ativo", True).not_.is_("rss_url", "null").execute()
    fontes = r.data or []
    print(f"Fontes RSS ativas: {len(fontes)}")

    total_novas = 0
    total_ignoradas = 0

    for fonte in fontes:
        rss_url = fonte["rss_url"]
        nome    = fonte["nome"]
        fonte_id = fonte["id"]
        uf      = fonte.get("sg_uf", "BR")

        print(f"\n  [{uf}] {nome} → {rss_url}")

        try:
            feed = feedparser.parse(rss_url, request_headers={"User-Agent": "RadarEleitoral/1.0"})
            entries = feed.entries[:30]  # Máximo 30 por feed
            print(f"    {len(entries)} entradas")
        except Exception as e:
            print(f"    ERRO feed: {e}")
            continue

        batch = []
        for entry in entries:
            titulo  = getattr(entry, "title", "").strip()[:500]
            resumo  = getattr(entry, "summary", "") or ""
            resumo  = re.sub(r"<[^>]+>", "", resumo).strip()[:1000]
            url     = getattr(entry, "link", None)
            autor   = getattr(entry, "author", None)
            pub_at  = parse_data(entry)

            if not titulo: continue
            if not is_relevante(titulo, resumo): continue

            municipios = detectar_municipios(titulo + " " + resumo)
            sentimento = detectar_sentimento(titulo + " " + resumo)
            candidatos = []  # será preenchido por Gemini posteriormente

            batch.append({
                "fonte_id":               fonte_id,
                "sg_uf":                  uf if uf != "BR" else "PR",
                "titulo":                 titulo,
                "resumo":                 resumo or None,
                "url":                    url,
                "autor":                  autor,
                "publicado_at":           pub_at,
                "tags":                   [],
                "municipios_mencionados": municipios,
                "candidatos_mencionados": candidatos,
                "sentimento":             sentimento,
                "relevancia_score":       7 if municipios else 5,
                "processado_ia":          False,
            })

        if not batch:
            print("    Nenhum artigo relevante")
            continue

        prefer = "resolution=merge-duplicates,return=minimal" if force else "resolution=ignore-duplicates,return=minimal"
        try:
            res = sb.table("noticias_monitoramento").upsert(
                batch,
                on_conflict="url",
                ignore_duplicates=not force,
            ).execute()
            novas = len(batch)
            total_novas += novas
            print(f"    +{novas} notícias inseridas")
        except Exception as e:
            print(f"    ERRO insert: {e}")
            total_ignoradas += len(batch)

    print(f"\n✅ Coleta concluída: {total_novas} novas | {total_ignoradas} ignoradas")
    return total_novas

def main():
    parser = argparse.ArgumentParser(description="Coletor RSS — Radar Eleitoral PR")
    parser.add_argument("--force", action="store_true", help="Reinsere mesmo se URL existir")
    args = parser.parse_args()

    print(f"=== RADAR ELEITORAL · COLETA RSS · {datetime.now().strftime('%d/%m/%Y %H:%M:%S')} ===")
    coletar(force=args.force)

if __name__ == "__main__":
    main()
