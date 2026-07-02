#!/usr/bin/env python3
"""
Facebook Group Scraper — Radar Eleitoral PR
Usa Playwright para coletar posts reais de grupos monitorados.

Dependências:
  pip install playwright supabase python-dotenv cryptography --break-system-packages
  playwright install chromium

Uso:
  python facebook_scraper.py                    # varredura completa
  python facebook_scraper.py --grupo <url>      # grupo específico
  python facebook_scraper.py --headless false   # abre browser (debug)
"""
import os, sys, re, json, time, hashlib, base64, argparse
from datetime import datetime, timezone
from pathlib import Path

sys.stdout.reconfigure(encoding='utf-8')

try:
    from supabase import create_client
    from dotenv import load_dotenv
    from playwright.sync_api import sync_playwright, TimeoutError as PwTimeout
except ImportError:
    print("Instalando dependências...")
    os.system("pip install playwright supabase python-dotenv cryptography --break-system-packages -q")
    os.system("playwright install chromium --with-deps")
    from supabase import create_client
    from dotenv import load_dotenv
    from playwright.sync_api import sync_playwright, TimeoutError as PwTimeout

load_dotenv(Path(__file__).parent / ".env")
SUPABASE_URL = os.getenv("SUPABASE_URL", "https://oshiovjmopuyrxzborli.supabase.co")
SUPABASE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY", "")

SESSION_ID   = "77720cb1-745c-456a-8e44-31729519fd9e"
COOKIES_FILE = Path(__file__).parent / "fb_session_cookies.json"

# ── Municípios PR de interesse ────────────────────────────────
MUNICIPIOS_PR = [
    "paranaguá", "pontal do paraná", "matinhos", "guaratuba",
    "curitiba", "são josé dos pinhais", "londrina", "maringá",
    "cascavel", "foz do iguaçu", "ponta grossa", "guarapuava",
]

# Palavras-chave políticas
PALAVRAS_POLITICAS = [
    "vereador", "prefeito", "deputado", "candidato", "eleição",
    "eleições", "partido", "campanha", "voto", "urna", "TSE",
    "PT", "PL", "MDB", "PP", "PSB", "Republicanos", "Solidariedade",
    "câmara", "prefeitura", "política", "político",
]

# ── Criptografia (mesma lógica do salvar_credenciais_observer.py) ──
def _get_fernet():
    from cryptography.fernet import Fernet
    _enc_key = hashlib.sha256(SUPABASE_KEY.encode()).digest()
    key = base64.urlsafe_b64encode(_enc_key)
    return Fernet(key)

def decrypt(text: str) -> str:
    try:
        f = _get_fernet()
        return f.decrypt(text.encode()).decode()
    except Exception:
        # fallback base64
        return base64.b64decode(text.encode()).decode()

def get_credenciais(sb) -> dict:
    """Busca e descriptografa credenciais do banco."""
    r = sb.table("facebook_observer_sessions") \
        .select("cookies_encrypted") \
        .eq("id", SESSION_ID) \
        .single() \
        .execute()
    encrypted = r.data.get("cookies_encrypted")
    if not encrypted:
        raise ValueError("Credenciais não encontradas no banco. Execute salvar_credenciais_observer.py primeiro.")
    raw = decrypt(encrypted)
    return json.loads(raw)

def get_grupos_monitorados(sb) -> list[dict]:
    """Retorna grupos Facebook cadastrados em fontes_monitoramento."""
    r = sb.table("fontes_monitoramento") \
        .select("id,nome,url,facebook_group_id") \
        .eq("tipo", "facebook_group") \
        .eq("ativo", True) \
        .execute()
    return r.data or []

# ── Detecção de conteúdo ──────────────────────────────────────
def detectar_municipios(texto: str) -> list[str]:
    t = texto.lower()
    return [m.title() for m in MUNICIPIOS_PR if m in t]

def detectar_sentimento(texto: str) -> str:
    t = texto.lower()
    neg = ["denúncia", "escândalo", "corrupção", "irregularidade", "crime",
           "fraude", "roubando", "roubou", "mentira", "vergonha", "absurdo",
           "abandono", "descaso", "buraco", "falta de", "sem água", "sem luz",
           "protesto", "manifestação", "revolta"]
    pos = ["inauguração", "obra entregue", "aprovado", "parabéns", "ótimo",
           "excelente", "melhoria", "avanço", "conquista", "investimento"]
    alerta = ["urgente", "atenção", "alerta", "perigo", "risco",
              "acidente", "tragédia", "enchente", "alagamento", "emergência"]
    if any(w in t for w in alerta): return "alerta"
    if any(w in t for w in neg):    return "negativo"
    if any(w in t for w in pos):    return "positivo"
    return "neutro"

def is_relevante(texto: str) -> bool:
    t = texto.lower()
    return (
        any(m in t for m in MUNICIPIOS_PR) or
        any(p.lower() in t for p in PALAVRAS_POLITICAS)
    )

# ── Login Facebook ────────────────────────────────────────────
def fazer_login(page, creds: dict) -> bool:
    """Faz login no Facebook. Retorna True se bem-sucedido."""
    print("  Abrindo Facebook...")
    page.goto("https://www.facebook.com/login", wait_until="domcontentloaded", timeout=30000)
    time.sleep(2)

    # Fechar cookie banner se aparecer
    try:
        page.click('[data-cookiebanner="accept_button"]', timeout=3000)
        time.sleep(1)
    except Exception:
        pass

    try:
        page.click('button:has-text("Aceitar tudo")', timeout=3000)
        time.sleep(1)
    except Exception:
        pass

    print("  Preenchendo credenciais...")
    try:
        page.fill("#email", creds["login"])
        time.sleep(0.5)
        page.fill("#pass", creds["senha"])
        time.sleep(0.5)
        page.click('[name="login"]')
        page.wait_for_url("**/facebook.com/**", timeout=15000)
        time.sleep(3)

        # Verificar se logou (deve mostrar feed ou home)
        current_url = page.url
        if "login" in current_url or "checkpoint" in current_url:
            print(f"  ❌ Login falhou ou checkpoint: {current_url}")
            return False

        print(f"  ✅ Logado: {current_url[:60]}")
        return True
    except PwTimeout:
        print("  ❌ Timeout no login")
        return False

def salvar_cookies(page):
    """Salva cookies da sessão para reutilizar."""
    cookies = page.context.cookies()
    COOKIES_FILE.write_text(json.dumps(cookies), encoding="utf-8")
    print(f"  💾 Cookies salvos em {COOKIES_FILE.name}")

def restaurar_cookies(context) -> bool:
    """Restaura sessão salva para evitar login repetido."""
    if not COOKIES_FILE.exists():
        return False
    cookies = json.loads(COOKIES_FILE.read_text(encoding="utf-8"))
    context.add_cookies(cookies)
    return True

# ── Scraping de grupos ────────────────────────────────────────
def extrair_posts_grupo(page, grupo_url: str, max_posts=30) -> list[dict]:
    """Navega para o grupo e extrai posts."""
    posts = []
    print(f"  Abrindo grupo: {grupo_url[:60]}")

    try:
        page.goto(grupo_url, wait_until="domcontentloaded", timeout=30000)
        time.sleep(3)
    except PwTimeout:
        print("  ❌ Timeout ao abrir grupo")
        return posts

    # Rolar para carregar mais posts
    for _ in range(4):
        page.keyboard.press("End")
        time.sleep(1.5)

    # Extrair posts via seletores do Facebook
    # Facebook muda seletores frequentemente — usando abordagem por texto
    try:
        # Tentar pegar posts via aria-role e estrutura de feed
        post_elements = page.query_selector_all('[role="article"]')
        print(f"  {len(post_elements)} elementos encontrados")

        for el in post_elements[:max_posts]:
            try:
                # Extrair texto do post
                texto = el.inner_text()
                if not texto or len(texto) < 20:
                    continue

                # Filtrar por relevância
                if not is_relevante(texto):
                    continue

                # Extrair URL do post
                link_el = el.query_selector('a[href*="/posts/"], a[href*="story_fbid"], a[href*="/permalink/"]')
                post_url = None
                if link_el:
                    post_url = link_el.get_attribute("href")
                    if post_url and not post_url.startswith("http"):
                        post_url = "https://www.facebook.com" + post_url

                # Título = primeira linha significativa
                linhas = [l.strip() for l in texto.split("\n") if l.strip() and len(l.strip()) > 10]
                titulo = linhas[0][:300] if linhas else texto[:200]
                resumo = "\n".join(linhas[1:4])[:500] if len(linhas) > 1 else None

                # Detectar dados
                municipios = detectar_municipios(texto)
                sentimento = detectar_sentimento(texto)

                posts.append({
                    "titulo": titulo,
                    "resumo": resumo,
                    "url": post_url,
                    "texto_completo": texto[:2000],
                    "municipios": municipios,
                    "sentimento": sentimento,
                })
            except Exception as e:
                continue

    except Exception as e:
        print(f"  ❌ Erro ao extrair posts: {e}")

    # Filtrar duplicatas por título
    vistos = set()
    unicos = []
    for p in posts:
        key = p["titulo"][:80]
        if key not in vistos:
            vistos.add(key)
            unicos.append(p)

    print(f"  ✅ {len(unicos)} posts relevantes extraídos")
    return unicos

# ── Salvar no Supabase ────────────────────────────────────────
def salvar_posts(sb, posts: list[dict], fonte_id: str, sg_uf: str = "PR"):
    """Insere posts em noticias_monitoramento."""
    if not posts:
        return 0

    batch = []
    for p in posts:
        batch.append({
            "fonte_id":               fonte_id,
            "sg_uf":                  sg_uf,
            "titulo":                 p["titulo"][:500],
            "resumo":                 p.get("resumo"),
            "url":                    p.get("url"),
            "autor":                  None,
            "publicado_at":           datetime.now(timezone.utc).isoformat(),
            "tags":                   ["facebook", "grupo"],
            "municipios_mencionados": p.get("municipios", []),
            "candidatos_mencionados": [],
            "sentimento":             p["sentimento"],
            "relevancia_score":       8 if p.get("municipios") else 6,
            "processado_ia":          False,
        })

    try:
        sb.table("noticias_monitoramento").upsert(
            batch,
            on_conflict="url",
            ignore_duplicates=True,
        ).execute()
        return len(batch)
    except Exception as e:
        print(f"  ❌ Erro ao salvar: {e}")
        return 0

def atualizar_status_sessao(sb, status: str, grupos_count: int = 0):
    """Atualiza status da sessão observer."""
    sb.table("facebook_observer_sessions").update({
        "status": status,
        "ultima_varredura": datetime.now(timezone.utc).isoformat(),
        "grupos_monitorados": [str(grupos_count)],
    }).eq("id", SESSION_ID).execute()

# ── Main ──────────────────────────────────────────────────────
def main():
    parser = argparse.ArgumentParser(description="Facebook Scraper — Radar Eleitoral")
    parser.add_argument("--headless", default="true", choices=["true", "false"],
                        help="Modo headless (false = abre browser)")
    parser.add_argument("--grupo", default=None, help="URL de grupo específico")
    parser.add_argument("--max-posts", type=int, default=30, help="Posts por grupo")
    args = parser.parse_args()

    headless = args.headless == "true"

    sb = create_client(SUPABASE_URL, SUPABASE_KEY)
    print(f"=== FACEBOOK SCRAPER · {datetime.now().strftime('%d/%m/%Y %H:%M:%S')} ===")

    # Buscar credenciais
    try:
        creds = get_credenciais(sb)
        print(f"✅ Credenciais carregadas para perfil {creds.get('login', 'desconhecido')}")
    except Exception as e:
        print(f"❌ {e}")
        return

    # Buscar grupos monitorados
    if args.grupo:
        grupos = [{"id": "manual", "nome": "Grupo Manual", "url": args.grupo, "facebook_group_id": None}]
    else:
        grupos = get_grupos_monitorados(sb)

    if not grupos:
        print("⚠️  Nenhum grupo monitorado cadastrado.")
        print("   Adicione grupos em fontes_monitoramento com tipo='facebook_group'")
        print("   Execute: python adicionar_grupos_facebook.py")
        return

    print(f"Grupos a monitorar: {len(grupos)}")
    for g in grupos:
        print(f"  - {g['nome']}: {g['url']}")

    total_posts = 0

    with sync_playwright() as pw:
        browser = pw.chromium.launch(
            headless=headless,
            args=[
                "--disable-blink-features=AutomationControlled",
                "--no-sandbox",
                "--disable-dev-shm-usage",
            ]
        )

        context = browser.new_context(
            user_agent="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
            viewport={"width": 1280, "height": 800},
            locale="pt-BR",
        )

        page = context.new_page()

        # Tentar restaurar sessão salva
        cookies_ok = restaurar_cookies(context)
        logado = False

        if cookies_ok:
            print("Tentando restaurar sessão...")
            page.goto("https://www.facebook.com", wait_until="domcontentloaded", timeout=20000)
            time.sleep(2)
            if "login" not in page.url and "checkpoint" not in page.url:
                print("✅ Sessão restaurada (sem login)")
                logado = True

        if not logado:
            print("Fazendo login...")
            logado = fazer_login(page, creds)
            if logado:
                salvar_cookies(page)
                atualizar_status_sessao(sb, "ativo", len(grupos))

        if not logado:
            print("❌ Não foi possível fazer login. Verifique as credenciais.")
            browser.close()
            return

        # Varrer cada grupo
        for i, grupo in enumerate(grupos, 1):
            print(f"\n[{i}/{len(grupos)}] {grupo['nome']}")
            grupo_url = grupo["url"]
            if not grupo_url:
                print("  ⚠️  URL não definida, pulando")
                continue

            posts = extrair_posts_grupo(page, grupo_url, max_posts=args.max_posts)

            if posts:
                salvos = salvar_posts(sb, posts, fonte_id=grupo["id"])
                total_posts += salvos
                print(f"  💾 {salvos} posts salvos no banco")

            time.sleep(2)  # pausa entre grupos

        browser.close()

    atualizar_status_sessao(sb, "ativo", len(grupos))
    print(f"\n✅ Varredura concluída: {total_posts} posts coletados de {len(grupos)} grupos")

if __name__ == "__main__":
    main()
