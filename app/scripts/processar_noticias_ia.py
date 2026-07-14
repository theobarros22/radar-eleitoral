#!/usr/bin/env python3
"""
PEDIDO 06-A (cerebro) — Processa noticias cruas com Gemini.
Preenche: resumo_ia, sentimento, relevancia_score, municipios_mencionados, candidatos_mencionados.
Marca processado_ia=true. Lotes pequenos p/ nao estourar cota do free tier.
Uso: py app/scripts/processar_noticias_ia.py [--uf RJ] [--limite 20]
"""
import sys, json, time, argparse
import requests
import psycopg2
from psycopg2.extras import RealDictCursor
from radar_secrets import RADAR_DB_URL, GEMINI_API_KEY

sys.stdout.reconfigure(encoding="utf-8")
MODEL = "gemini-flash-latest"
URL = f"https://generativelanguage.googleapis.com/v1beta/models/{MODEL}:generateContent"

PROMPT = """Você é analista de inteligência eleitoral. Analise a notícia e responda SÓ com JSON válido, sem markdown.
Campos:
- "sentimento": "positivo", "negativo" ou "neutro" (do ponto de vista do interesse político local)
- "resumo": 1 frase objetiva (máx 200 caracteres)
- "relevancia": inteiro de 1 a 10 (1=irrelevante, 10=crítico para estratégia eleitoral no RJ)
- "municipios": lista de municípios do RJ citados (nomes), [] se nenhum
- "candidatos": lista de políticos/candidatos citados por nome, [] se nenhum

TÍTULO: {titulo}
RESUMO: {resumo}"""

def analisar(titulo, resumo):
    body = {"contents": [{"parts": [{"text": PROMPT.format(titulo=titulo or "", resumo=resumo or "")}]}],
            "generationConfig": {"temperature": 0.2, "responseMimeType": "application/json"}}
    for tentativa in range(3):
        r = requests.post(URL, headers={"x-goog-api-key": GEMINI_API_KEY, "Content-Type": "application/json"},
                          json=body, timeout=40)
        if r.status_code == 429:
            return "RATE_LIMIT"
        if r.status_code in (500, 503):  # transitorio do Gemini
            time.sleep(5 * (tentativa + 1)); continue
        r.raise_for_status()
        txt = r.json()["candidates"][0]["content"]["parts"][0]["text"]
        return json.loads(txt)
    raise Exception("Gemini 503 persistente apos 3 tentativas")

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--uf", default="RJ")
    ap.add_argument("--limite", type=int, default=20)
    args = ap.parse_args()

    conn = psycopg2.connect(RADAR_DB_URL)
    cur = conn.cursor(cursor_factory=RealDictCursor)
    cur.execute("""SELECT id, titulo, resumo FROM noticias_monitoramento
                   WHERE sg_uf=%s AND processado_ia=FALSE
                   ORDER BY coletado_at DESC LIMIT %s""", (args.uf.upper(), args.limite))
    linhas = cur.fetchall()
    print(f"{len(linhas)} noticias a processar")

    ok, falhas = 0, 0
    for n in linhas:
        try:
            a = analisar(n["titulo"], n["resumo"])
            if a == "RATE_LIMIT":
                print("  cota atingida — parando, retoma na proxima execucao")
                break
            cur.execute("""UPDATE noticias_monitoramento SET
                           resumo_ia=%s, sentimento=%s, relevancia_score=%s,
                           municipios_mencionados=%s, candidatos_mencionados=%s, processado_ia=TRUE
                           WHERE id=%s""",
                        (a.get("resumo","")[:500], a.get("sentimento","neutro"),
                         max(1, min(10, int(a.get("relevancia",5) or 5))),
                         a.get("municipios",[]), a.get("candidatos",[]), n["id"]))
            conn.commit()
            ok += 1
            print(f"  [{a.get('sentimento','?'):8}] rel={a.get('relevancia',0):3} {(n['titulo'] or '')[:55]}")
            time.sleep(4)  # respeita free tier (~15 req/min)
        except Exception as e:
            falhas += 1
            print(f"  FALHA id={n['id']}: {str(e)[:100]}")
            conn.rollback()
    print(f"CONCLUIDO: {ok} processadas, {falhas} falhas.")
    cur.close(); conn.close()

if __name__ == "__main__":
    main()
