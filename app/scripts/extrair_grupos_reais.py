"""
Extrai as URLs reais dos grupos do Facebook usando a sessão salva.
Roda uma vez e imprime as URLs para copiar.
"""
import json, glob, os, time
from playwright.sync_api import sync_playwright

SCRIPTS_DIR = os.path.dirname(os.path.abspath(__file__))
COOKIES_DIR = os.path.join(SCRIPTS_DIR, "fb_cookies")

def carregar_cookies():
    arquivos = glob.glob(os.path.join(COOKIES_DIR, "*.json"))
    if not arquivos:
        print("Nenhum arquivo de cookies encontrado.")
        return None
    with open(arquivos[0], "r") as f:
        return json.load(f)

def main():
    cookies = carregar_cookies()
    if not cookies:
        return

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=False, args=[
            "--disable-blink-features=AutomationControlled",
            "--no-sandbox",
        ])
        context = browser.new_context(
            user_agent="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Safari/537.36",
            viewport={"width": 1280, "height": 800},
        )
        context.add_cookies(cookies)
        page = context.new_page()

        print("Abrindo facebook.com/groups ...")
        page.goto("https://www.facebook.com/groups/", wait_until="domcontentloaded", timeout=30000)
        time.sleep(4)

        # Rolar para carregar mais grupos
        for _ in range(8):
            page.evaluate("window.scrollBy(0, 600)")
            time.sleep(1)

        # Extrair todos os links de grupos
        links = page.evaluate("""
            () => {
                const anchors = Array.from(document.querySelectorAll('a[href*="/groups/"]'));
                const urls = new Set();
                anchors.forEach(a => {
                    const href = a.href;
                    const m = href.match(/facebook\\.com\\/groups\\/([^/?#]+)/);
                    if (m && m[1] && !['feed','discover','create','joins','membership'].includes(m[1])) {
                        urls.add('https://www.facebook.com/groups/' + m[1]);
                    }
                });
                return Array.from(urls);
            }
        """)

        print(f"\n{'='*60}")
        print(f"GRUPOS ENCONTRADOS ({len(links)}):")
        print(f"{'='*60}")
        for url in sorted(links):
            print(url)
        print(f"{'='*60}")

        # Salvar em arquivo
        output = os.path.join(SCRIPTS_DIR, "grupos_reais.txt")
        with open(output, "w") as f:
            f.write("\n".join(sorted(links)))
        print(f"\nSalvo em: {output}")

        input("\nPressione Enter para fechar...")
        browser.close()

if __name__ == "__main__":
    main()
