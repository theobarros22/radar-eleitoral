"""
Visita cada grupo pelo ID numérico e extrai o nome real.
Atualiza o banco com o nome correto.
"""
from radar_secrets import SUPABASE_SERVICE_ROLE_KEY
import json, glob, os, time
from playwright.sync_api import sync_playwright
import httpx

SCRIPTS_DIR = os.path.dirname(os.path.abspath(__file__))
COOKIES_DIR = os.path.join(SCRIPTS_DIR, "fb_cookies")

SUPABASE_URL = "https://oshiovjmopuyrxzborli.supabase.co"
SUPABASE_KEY = SUPABASE_SERVICE_ROLE_KEY

IDS_NUMERICOS = [
    "1109299026882957",
    "1665828580298789",
    "171811621723135",
    "1743847079657807",
    "1784214342012794",
    "231136277369636",
    "319972601412897",
    "796437274233731",
    "892222200546234",
]

def carregar_cookies():
    arquivos = glob.glob(os.path.join(COOKIES_DIR, "*.json"))
    if not arquivos:
        return None
    with open(arquivos[0]) as f:
        return json.load(f)

def atualizar_nome(group_id, nome):
    url_grupo = f"https://www.facebook.com/groups/{group_id}"
    headers = {"apikey": SUPABASE_KEY, "Authorization": f"Bearer {SUPABASE_KEY}", "Content-Type": "application/json"}
    r = httpx.patch(
        f"{SUPABASE_URL}/rest/v1/fontes_monitoramento?url=eq.{url_grupo}",
        headers=headers,
        json={"nome": nome}
    )
    return r.status_code

def main():
    cookies = carregar_cookies()
    if not cookies:
        print("Sem cookies. Rode facebook_agent.py --headless false primeiro.")
        return

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=False, args=[
            "--disable-blink-features=AutomationControlled", "--no-sandbox"
        ])
        context = browser.new_context(
            user_agent="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Safari/537.36",
            viewport={"width": 1280, "height": 800},
        )
        context.add_cookies(cookies)
        page = context.new_page()

        resultados = {}

        for gid in IDS_NUMERICOS:
            url = f"https://www.facebook.com/groups/{gid}"
            print(f"\nVisitando: {url}")
            try:
                page.goto(url, wait_until="domcontentloaded", timeout=20000)
                time.sleep(3)

                # Tentar extrair nome do grupo
                nome = page.evaluate("""
                    () => {
                        // Tentar h1
                        const h1 = document.querySelector('h1');
                        if (h1 && h1.innerText.trim()) return h1.innerText.trim();
                        // Tentar title
                        const t = document.title;
                        if (t) return t.replace(' | Facebook', '').replace(' - Facebook', '').trim();
                        return null;
                    }
                """)

                if nome:
                    resultados[gid] = nome
                    print(f"  Nome: {nome}")
                    status = atualizar_nome(gid, nome)
                    print(f"  Banco atualizado: HTTP {status}")
                else:
                    print(f"  Nome nao encontrado")
            except Exception as e:
                print(f"  ERRO: {e}")

        browser.close()

    print("\n\n=== RESULTADOS ===")
    for gid, nome in resultados.items():
        print(f"{gid}: {nome}")

if __name__ == "__main__":
    main()
