#!/usr/bin/env python3
"""
Radar Eleitoral - coleta de inteligencia territorial.

Worker externo ao produto:
- coleta RSS local
- coleta resultados publicos do YouTube
- coleta paginas web opcionais via Jina Reader
- classifica via Gemini para o schema real de inteligencia_territorial
- insere no Supabase via REST com deduplicacao antes do insert

Uso:
  python coletar_intel_social.py --campanha <uuid> --municipios "Indaiatuba,Campinas"
  python coletar_intel_social.py --campanha <uuid> --fontes "rss,youtube,web" --web-urls "https://site1.com,https://site2.com"
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import subprocess
import sys
from datetime import date, datetime
from pathlib import Path
from typing import Any
from urllib.parse import quote_plus

import feedparser
import requests

sys.stdout.reconfigure(encoding="utf-8")

ENV_PATH = Path(__file__).with_name(".env")
TIMEOUT = 30
ALLOWED_THEMES = {
    "educacao",
    "saude",
    "seguranca",
    "saneamento",
    "transporte",
    "economia",
    "meio_ambiente",
    "habitacao",
    "cultura_lazer",
    "politica",
}
ALLOWED_SENTIMENTS = {"positivo", "negativo", "neutro"}

TEMAS_BUSCA = [
    "saude",
    "hospital",
    "seguranca",
    "crime",
    "infraestrutura",
    "buraco",
    "agua",
    "saneamento",
    "enchente",
    "moradia",
    "transporte",
    "onibus",
    "educacao",
    "escola",
]

FONTES_RSS = {
    "Indaiatuba": [
        "https://www.indaiatuba.sp.gov.br/comunicacao/imprensa/noticias/rss",
        "https://indaiatuba.portaldacidade.com/rss",
    ],
    "Campinas": [
        "https://correio.rac.com.br/feed",
        "https://cbncampinas.com.br/feed",
        "https://www.campinas.sp.gov.br/rss/noticias.xml",
    ],
    "Jundiai": [
        "https://tribunadejundiai.com.br/feed",
        "https://www.jundiai.sp.gov.br/noticias/feed",
    ],
}

KEYWORDS_BY_THEME = {
    "saude": ["saude", "upa", "hospital", "medico", "doenca", "vacina", "fila"],
    "seguranca": ["crime", "violencia", "homicidio", "furto", "roubo", "policia", "seguranca"],
    "saneamento": ["esgoto", "agua", "saneamento", "abastecimento", "sabesp", "drenagem"],
    "transporte": ["onibus", "transito", "acidente", "via", "mobilidade", "terminal"],
    "educacao": ["escola", "educacao", "professor", "aluno", "creche", "ensino"],
    "habitacao": ["moradia", "habitacao", "sem-teto", "imovel", "casa popular"],
    "meio_ambiente": ["enchente", "alagamento", "chuva", "ambiental", "lixo", "poluicao"],
    "economia": ["emprego", "comercio", "industria", "renda", "imposto", "empreendedor"],
    "cultura_lazer": ["festival", "show", "teatro", "parque", "esporte", "cultura", "lazer"],
    "politica": ["camara", "prefeitura", "vereador", "prefeito", "partido", "eleicao"],
}

NEGATIVE_HINTS = [
    "crime", "violencia", "denuncia", "reclamacao", "revolt", "morte",
    "alagamento", "colapso", "falta", "caos", "crise", "fila",
]
POSITIVE_HINTS = [
    "entrega", "inaugura", "melhoria", "avanco", "crescimento",
    "investimento", "reforma", "beneficio",
]
URGENT_HINTS = [
    "urgente", "emergencia", "morte", "crime", "violencia",
    "crise", "colapso", "sem agua", "sem luz", "alagamento",
]


def log(message: str) -> None:
    print(f"[{datetime.now().strftime('%H:%M:%S')}] {message}", flush=True)


def read_env(path: Path) -> dict[str, str]:
    values: dict[str, str] = {}
    if not path.exists():
        return values

    raw = path.read_bytes()
    for encoding in ("utf-8-sig", "utf-16", "latin-1"):
        try:
            text = raw.decode(encoding)
            break
        except UnicodeDecodeError:
            continue
    else:
        raise RuntimeError("Nao foi possivel ler o arquivo .env dos scripts")

    for line in text.splitlines():
        clean = line.strip()
        if not clean or clean.startswith("#") or "=" not in clean:
            continue
        key, value = clean.split("=", 1)
        values[key.strip()] = value.strip().strip('"').strip("'")
    return values


FILE_ENV = read_env(ENV_PATH)


def get_env(name: str, default: str = "") -> str:
    return os.getenv(name) or FILE_ENV.get(name, default)


SUPABASE_URL = get_env("SUPABASE_URL", "").rstrip("/")
SUPABASE_SERVICE_ROLE_KEY = get_env("SUPABASE_SERVICE_ROLE_KEY", "")
GEMINI_API_KEY = get_env("GEMINI_API_KEY", "")
JINA_PREFIX = get_env("JINA_READER_PREFIX", "https://r.jina.ai/http://")

HEADERS = {
    "apikey": SUPABASE_SERVICE_ROLE_KEY,
    "Authorization": f"Bearer {SUPABASE_SERVICE_ROLE_KEY}",
    "Content-Type": "application/json",
}


def require_env() -> None:
    missing = [
        name
        for name, value in (
            ("SUPABASE_URL", SUPABASE_URL),
            ("SUPABASE_SERVICE_ROLE_KEY", SUPABASE_SERVICE_ROLE_KEY),
            ("GEMINI_API_KEY", GEMINI_API_KEY),
        )
        if not value
    ]
    if missing:
        raise RuntimeError(
            "Variaveis obrigatorias ausentes: " + ", ".join(missing)
        )


def strip_html(text: str) -> str:
    return (
        text.replace("<br>", " ")
        .replace("<br/>", " ")
        .replace("<br />", " ")
        .replace("&nbsp;", " ")
    )


def normalize_text(text: str) -> str:
    return " ".join(strip_html(text).replace("\n", " ").replace("\r", " ").split())


def sha1_token(*parts: str) -> str:
    joined = "||".join(parts)
    return hashlib.sha1(joined.encode("utf-8", errors="ignore")).hexdigest()[:12]


def run_cmd(cmd: list[str], timeout: int = TIMEOUT) -> str:
    try:
        result = subprocess.run(
            cmd,
            capture_output=True,
            text=True,
            timeout=timeout,
            encoding="utf-8",
            errors="replace",
        )
        return result.stdout.strip()
    except Exception:
        return ""


def fallback_theme(text: str) -> str:
    lower = text.lower()
    for theme, keywords in KEYWORDS_BY_THEME.items():
        if any(keyword in lower for keyword in keywords):
            return theme
    return "politica"


def fallback_sentiment(text: str) -> str:
    lower = text.lower()
    if any(token in lower for token in NEGATIVE_HINTS):
        return "negativo"
    if any(token in lower for token in POSITIVE_HINTS):
        return "positivo"
    return "neutro"


def fallback_urgency(text: str) -> int:
    lower = text.lower()
    if any(token in lower for token in URGENT_HINTS):
        return 8
    if "problema" in lower or "denuncia" in lower:
        return 6
    return 4


def jina_read(url: str) -> str:
    try:
        clean_url = url if url.startswith("http") else f"https://{url}"
        prefix = JINA_PREFIX if JINA_PREFIX.endswith("/") else JINA_PREFIX + "/"
        target = clean_url.replace("https://", "").replace("http://", "")
        response = requests.get(
            f"{prefix}{target}",
            headers={"Accept": "text/plain"},
            timeout=20,
        )
        if response.ok:
            return normalize_text(response.text[:5000])
    except Exception:
        pass
    return ""


def classify_with_gemini(text: str, municipio: str, titulo: str, fonte: str) -> dict[str, Any]:
    fallback = {
        "tema": fallback_theme(f"{titulo} {text}"),
        "sentimento": fallback_sentiment(f"{titulo} {text}"),
        "urgencia": fallback_urgency(f"{titulo} {text}"),
        "resumo": normalize_text(text[:280]) or titulo[:280],
    }

    prompt = f"""
Voce classifica sinais territoriais do Radar Eleitoral.

Municipio: {municipio}
Fonte: {fonte}
Titulo: {titulo}
Texto: {text[:2000]}

Retorne SOMENTE JSON valido com este schema:
{{
  "tema": "educacao|saude|seguranca|saneamento|transporte|economia|meio_ambiente|habitacao|cultura_lazer|politica",
  "sentimento": "positivo|negativo|neutro",
  "urgencia": 1-10,
  "resumo": "maximo 280 caracteres"
}}

Regras:
- Nunca invente fatos.
- Escolha obrigatoriamente um tema permitido.
- Se houver problema publico, denuncia, risco ou reclamacao, a urgencia tende a subir.
""".strip()

    try:
        response = requests.post(
            "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent",
            params={"key": GEMINI_API_KEY},
            headers={"Content-Type": "application/json"},
            json={
                "contents": [{"parts": [{"text": prompt}]}],
                "generationConfig": {
                    "temperature": 0.1,
                    "responseMimeType": "application/json",
                },
            },
            timeout=TIMEOUT,
        )
        response.raise_for_status()
        data = response.json()
        raw = data.get("candidates", [{}])[0].get("content", {}).get("parts", [{}])[0].get("text", "{}")
        parsed = json.loads(raw)
        tema = parsed.get("tema", fallback["tema"])
        sentimento = parsed.get("sentimento", fallback["sentimento"])
        urgencia = int(parsed.get("urgencia", fallback["urgencia"]))
        resumo = normalize_text(parsed.get("resumo", fallback["resumo"]))

        if tema not in ALLOWED_THEMES:
            tema = fallback["tema"]
        if sentimento not in ALLOWED_SENTIMENTS:
            sentimento = fallback["sentimento"]
        urgencia = max(1, min(10, urgencia))
        resumo = resumo[:280] or fallback["resumo"]

        return {
            "tema": tema,
            "sentimento": sentimento,
            "urgencia": urgencia,
            "resumo": resumo,
        }
    except Exception:
        return fallback


def existing_record(campanha_id: str, url_fonte: str) -> bool:
    if not url_fonte:
        return False

    response = requests.get(
        f"{SUPABASE_URL}/rest/v1/inteligencia_territorial",
        headers=HEADERS,
        params={
            "select": "id",
            "campanha_id": f"eq.{campanha_id}",
            "url_fonte": f"eq.{url_fonte}",
            "limit": "1",
        },
        timeout=TIMEOUT,
    )
    response.raise_for_status()
    return bool(response.json())


def insert_record(payload: dict[str, Any]) -> bool:
    response = requests.post(
        f"{SUPABASE_URL}/rest/v1/inteligencia_territorial",
        headers={**HEADERS, "Prefer": "return=representation"},
        data=json.dumps(payload, ensure_ascii=False),
        timeout=TIMEOUT,
    )
    response.raise_for_status()
    data = response.json()
    return bool(data)


def collect_rss(municipio: str) -> list[dict[str, Any]]:
    log(f"  RSS: coletando feeds de '{municipio}'...")
    items: list[dict[str, Any]] = []
    for url in FONTES_RSS.get(municipio, []):
        try:
            feed = feedparser.parse(url)
            source_name = feed.feed.get("title", url)
            for entry in feed.entries[:5]:
                titulo = normalize_text(entry.get("title", ""))[:200]
                resumo = normalize_text(entry.get("summary", entry.get("description", "")))[:1000]
                link = entry.get("link", url)
                published = entry.get("published", str(date.today()))
                if not titulo:
                    continue
                items.append(
                    {
                        "titulo": titulo,
                        "texto_base": f"{titulo}. {resumo}",
                        "fonte": source_name[:100],
                        "url_fonte": link[:500],
                        "municipio": municipio,
                        "data_publicacao": published[:10] if published else str(date.today()),
                    }
                )
        except Exception as exc:
            log(f"    RSS erro {url}: {exc}")
    log(f"  RSS: {len(items)} itens coletados")
    return items


def collect_twitter(municipio: str, max_results: int = 10) -> list[dict[str, Any]]:
    log(f"  Twitter: buscando '{municipio}'...")
    items: list[dict[str, Any]] = []
    for tema in TEMAS_BUSCA[:5]:
        query = f'"{municipio}" {tema} lang:pt'
        output = run_cmd(["twitter", "search", query, "--limit", "5"], timeout=20)
        if not output:
            continue
        for line in output.splitlines():
            texto = normalize_text(line)
            if len(texto) < 30:
                continue
            hash_id = sha1_token("twitter", municipio, tema, texto)
            items.append(
                {
                    "titulo": f"[Twitter] {municipio}: {tema}"[:200],
                    "texto_base": texto,
                    "fonte": "Twitter/X",
                    "url_fonte": f"https://twitter.com/search?q={quote_plus(query)}#{hash_id}",
                    "municipio": municipio,
                    "data_publicacao": str(date.today()),
                }
            )
            if len(items) >= max_results:
                break
        if len(items) >= max_results:
            break
    log(f"  Twitter: {len(items)} itens coletados")
    return items


def collect_youtube(municipio: str, max_results: int = 3) -> list[dict[str, Any]]:
    log(f"  YouTube: buscando '{municipio}'...")
    items: list[dict[str, Any]] = []
    query = f"{municipio} noticias 2026"
    output = run_cmd(
        ["yt-dlp", f"ytsearch{max_results}:{query}", "--dump-json", "--flat-playlist", "--no-warnings"],
        timeout=30,
    )
    if not output:
        return items

    for line in output.splitlines():
        try:
            video = json.loads(line)
        except json.JSONDecodeError:
            continue
        titulo = normalize_text(video.get("title", ""))[:180]
        descricao = normalize_text(video.get("description", ""))[:500]
        video_id = video.get("id", "")
        if not titulo or not video_id:
            continue
        url = f"https://youtube.com/watch?v={video_id}"
        items.append(
            {
                "titulo": f"[YouTube] {titulo}"[:200],
                "texto_base": descricao or titulo,
                "fonte": normalize_text(video.get("uploader", "YouTube"))[:100],
                "url_fonte": url,
                "municipio": municipio,
                "data_publicacao": str(date.today()),
            }
        )
    log(f"  YouTube: {len(items)} itens coletados")
    return items


def collect_web(municipio: str, urls: list[str]) -> list[dict[str, Any]]:
    log(f"  Web: lendo {len(urls)} urls para '{municipio}'...")
    items: list[dict[str, Any]] = []
    for url in urls:
        content = jina_read(url)
        if len(content) < 100:
            continue
        host = url.split("/")[2] if "://" in url else url
        items.append(
            {
                "titulo": f"[Web] {municipio}: {host}"[:200],
                "texto_base": content[:2000],
                "fonte": host[:100],
                "url_fonte": url[:500],
                "municipio": municipio,
                "data_publicacao": str(date.today()),
            }
        )
    log(f"  Web: {len(items)} itens coletados")
    return items


def enrich_and_insert(campanha_id: str, sg_uf: str, item: dict[str, Any]) -> str:
    url_fonte = item.get("url_fonte", "")
    if existing_record(campanha_id, url_fonte):
        return "duplicado"

    classified = classify_with_gemini(
        text=item.get("texto_base", ""),
        municipio=item.get("municipio", ""),
        titulo=item.get("titulo", ""),
        fonte=item.get("fonte", ""),
    )

    payload = {
        "campanha_id": campanha_id,
        "titulo": item.get("titulo", "")[:200],
        "resumo": classified["resumo"][:500],
        "fonte": item.get("fonte", "")[:100],
        "url_fonte": url_fonte[:500] or None,
        "data_publicacao": item.get("data_publicacao", str(date.today())),
        "tema": classified["tema"],
        "sentimento": classified["sentimento"],
        "urgencia": classified["urgencia"],
        "municipio": item.get("municipio", ""),
        "sg_uf": sg_uf,
        "processado_por": "gemini-3.5-flash",
        "confianca": 0.8,
        "ativo": True,
    }

    if insert_record(payload):
        return "inserido"
    return "erro"


def parse_csv_arg(raw: str) -> list[str]:
    return [item.strip() for item in raw.split(",") if item.strip()]


def main() -> None:
    parser = argparse.ArgumentParser(description="Coleta inteligencia territorial para o Radar Eleitoral")
    parser.add_argument("--campanha", required=True, help="UUID da campanha")
    parser.add_argument("--uf", default="SP", help="UF da campanha")
    parser.add_argument("--municipios", default="Indaiatuba,Campinas,Jundiai", help="Municipios separados por virgula")
    parser.add_argument("--fontes", default="rss,youtube", help="rss,twitter,youtube,web")
    parser.add_argument("--web-urls", default="", help="URLs adicionais separadas por virgula")
    args = parser.parse_args()

    require_env()

    municipios = parse_csv_arg(args.municipios)
    fontes = set(parse_csv_arg(args.fontes))
    web_urls = parse_csv_arg(args.web_urls)

    log("=" * 55)
    log("RADAR ELEITORAL - COLETA DE INTELIGENCIA TERRITORIAL")
    log(f"Campanha: {args.campanha}")
    log(f"Municipios: {municipios}")
    log(f"Fontes: {sorted(fontes)}")
    log("=" * 55)

    inserted = 0
    duplicates = 0
    errors = 0

    for municipio in municipios:
        log(f"\n[{municipio}]")
        collected: list[dict[str, Any]] = []

        if "rss" in fontes:
            collected.extend(collect_rss(municipio))
        if "twitter" in fontes:
            collected.extend(collect_twitter(municipio))
        if "youtube" in fontes:
            collected.extend(collect_youtube(municipio))
        if "web" in fontes and web_urls:
            collected.extend(collect_web(municipio, web_urls))

        if not collected:
            log("  -> Nenhum item coletado")
            continue

        for item in collected:
            try:
                result = enrich_and_insert(args.campanha, args.uf, item)
            except Exception as exc:
                log(f"  -> erro ao inserir '{item.get('titulo', '')[:80]}': {exc}")
                errors += 1
                continue

            if result == "inserido":
                inserted += 1
            elif result == "duplicado":
                duplicates += 1
            else:
                errors += 1

        log(f"  -> inseridos={inserted} duplicados={duplicates} erros={errors}")

    log(f"\n=== TOTAL: inseridos={inserted} duplicados={duplicates} erros={errors} ===")
    log("DONE!")


if __name__ == "__main__":
    main()
