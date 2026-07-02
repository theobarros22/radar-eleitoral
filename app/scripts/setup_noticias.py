#!/usr/bin/env python3
"""
Cria tabela noticias_monitoramento e roda primeira varredura de RSS.
"""
from radar_secrets import SUPABASE_SERVICE_ROLE_KEY
import requests, sys, json, feedparser, hashlib
from datetime import datetime, timezone
sys.stdout.reconfigure(encoding='utf-8')

BASE = "https://oshiovjmopuyrxzborli.supabase.co"
KEY  = SUPABASE_SERVICE_ROLE_KEY
H    = {"apikey": KEY, "Authorization": f"Bearer {KEY}", "Content-Type": "application/json"}

# ── 1. Criar tabela via Management API ──────────────────────────────────────
def criar_tabela():
    token = json.loads(open("mgmt_token.txt").read().strip()) if __import__("os").path.exists("mgmt_token.txt") else None
    sql = """
    CREATE TABLE IF NOT EXISTS noticias_monitoramento (
      id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      fonte_id              UUID REFERENCES fontes_monitoramento(id) ON DELETE SET NULL,
      sg_uf                 TEXT NOT NULL DEFAULT 'PR',
      titulo                TEXT NOT NULL,
      resumo                TEXT,
      url                   TEXT UNIQUE,
      url_imagem            TEXT,
      autor                 TEXT,
      publicado_at          TIMESTAMPTZ,
      coletado_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      tags                  TEXT[] DEFAULT '{}',
      municipios_mencionados TEXT[] DEFAULT '{}',
      candidatos_mencionados TEXT[] DEFAULT '{}',
      sentimento            TEXT CHECK (sentimento IN ('positivo','neutro','negativo','alerta')),
      relevancia_score      INTEGER DEFAULT 5 CHECK (relevancia_score BETWEEN 1 AND 10),
      processado_ia         BOOLEAN NOT NULL DEFAULT FALSE,
      resumo_ia             TEXT,
      created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS noticias_publicado_idx   ON noticias_monitoramento(publicado_at DESC);
    CREATE INDEX IF NOT EXISTS noticias_sentimento_idx  ON noticias_monitoramento(sentimento);
    CREATE INDEX IF NOT EXISTS noticias_municipios_idx  ON noticias_monitoramento USING gin(municipios_mencionados);
    CREATE INDEX IF NOT EXISTS noticias_candidatos_idx  ON noticias_monitoramento USING gin(candidatos_mencionados);
    ALTER TABLE noticias_monitoramento ENABLE ROW LEVEL SECURITY;
    ALTER TABLE noticias_monitoramento FORCE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "noticias_read" ON noticias_monitoramento;
    CREATE POLICY "noticias_read" ON noticias_monitoramento FOR SELECT TO authenticated USING (TRUE);
    """
    if token:
        r = requests.post(
            "https://api.supabase.com/v1/projects/oshiovjmopuyrxzborli/database/query",
            headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json"},
            json={"query": sql}
        )
        print(f"Tabela criada via mgmt API: {r.status_code}")
    else:
        # Checar se já existe
        r = requests.get(f"{BASE}/rest/v1/noticias_monitoramento?limit=1", headers=H)
        if r.status_code == 200:
            print("Tabela ja existe.")
        else:
            print("AVISO: tabela nao existe. Aplique 021_noticias_monitoramento.sql no SQL Editor.")

# ── 2. Buscar fontes com RSS ─────────────────────────────────────────────────
def buscar_fontes_rss():
    r = requests.get(
        f"{BASE}/rest/v1/fontes_monitoramento?rss_url=not.is.null&ativo=eq.true&select=id,nome,sg_uf,rss_url,tags",
        headers=H
    )
    fontes = r.json()
    print(f"\n{len(fontes)} fontes com RSS encontradas")
    return fontes

# ── 3. Palavras-chave para detectar municípios PR ───────────────────────────
MUNICIPIOS_PR = {
    "paranagua": "Paranaguá", "curitiba": "Curitiba", "sao jose dos pinhais": "São José dos Pinhais",
    "londrina": "Londrina", "maringa": "Maringá", "cascavel": "Cascavel",
    "foz do iguacu": "Foz do Iguaçu", "ponta grossa": "Ponta Grossa",
    "sao jose pinhais": "São José dos Pinhais", "sjp": "São José dos Pinhais",
    "guaratuba": "Guaratuba", "matinhos": "Matinhos", "antonina": "Antonina",
    "morretes": "Morretes", "pontal do parana": "Pontal do Paraná",
}

KEYWORDS_ALERTA = ["denuncia", "denúncia", "escandalo", "escândalo", "corrupcao", "corrupção",
                   "preso", "investigado", "operacao", "operação", "cpi", "fraude", "improbidade"]

def detectar_municipios(texto):
    texto_lower = texto.lower()
    return list({v for k, v in MUNICIPIOS_PR.items() if k in texto_lower})

def detectar_sentimento(titulo, resumo):
    texto = (titulo + " " + (resumo or "")).lower()
    if any(k in texto for k in KEYWORDS_ALERTA):
        return "alerta"
    keywords_neg = ["crise", "problema", "queda", "falha", "acidente", "morte", "violencia"]
    keywords_pos = ["inaugurou", "aprovado", "vitoria", "crescimento", "investimento", "obra entregue"]
    if any(k in texto for k in keywords_neg):
        return "negativo"
    if any(k in texto for k in keywords_pos):
        return "positivo"
    return "neutro"

# ── 4. Varrer RSS e inserir notícias ────────────────────────────────────────
def varrer_rss(fontes):
    total_inseridas = 0
    for fonte in fontes:
        rss_url = fonte["rss_url"]
        nome    = fonte["nome"]
        try:
            feed = feedparser.parse(rss_url)
            entries = feed.entries[:20]  # últimas 20 por fonte
            print(f"  [{nome}] {len(entries)} itens", end=" ")

            noticias = []
            for entry in entries:
                titulo  = entry.get("title", "").strip()
                url     = entry.get("link", "").strip()
                resumo  = entry.get("summary", entry.get("description", "")).strip()
                autor   = entry.get("author", "")
                pub     = entry.get("published_parsed") or entry.get("updated_parsed")
                pub_dt  = datetime(*pub[:6], tzinfo=timezone.utc).isoformat() if pub else None

                if not titulo or not url:
                    continue

                municipios = detectar_municipios(titulo + " " + resumo)
                sentimento = detectar_sentimento(titulo, resumo)

                noticias.append({
                    "fonte_id":              fonte["id"],
                    "sg_uf":                 fonte["sg_uf"],
                    "titulo":                titulo[:500],
                    "resumo":                resumo[:2000] if resumo else None,
                    "url":                   url,
                    "autor":                 autor[:200] if autor else None,
                    "publicado_at":          pub_dt,
                    "tags":                  fonte.get("tags", []),
                    "municipios_mencionados": municipios,
                    "sentimento":            sentimento,
                    "relevancia_score":      8 if municipios else 5,
                })

            if noticias:
                r = requests.post(
                    f"{BASE}/rest/v1/noticias_monitoramento",
                    headers={**H, "Prefer": "resolution=ignore-duplicates,return=minimal"},
                    json=noticias
                )
                if r.status_code in (200, 201):
                    total_inseridas += len(noticias)
                    print(f"-> {len(noticias)} inseridas")
                else:
                    print(f"-> ERRO {r.status_code}: {r.text[:150]}")
            else:
                print("-> 0 válidas")

        except Exception as e:
            print(f"-> FALHA: {e}")

    return total_inseridas

# ── 5. Contar resultado ─────────────────────────────────────────────────────
def contar_noticias():
    r = requests.get(
        f"{BASE}/rest/v1/noticias_monitoramento?select=count",
        headers={**H, "Prefer": "count=exact"}
    )
    return r.headers.get("content-range", "?")

# ── MAIN ────────────────────────────────────────────────────────────────────
if __name__ == "__main__":
    criar_tabela()
    fontes = buscar_fontes_rss()
    if fontes:
        print("\nVarrendo RSS...")
        total = varrer_rss(fontes)
        print(f"\nTotal inserido: {total}")
    print(f"Total no banco: {contar_noticias()}")
