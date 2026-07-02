#!/usr/bin/env python3
"""
RADAR ELEITORAL — Facebook Intelligence Agent
Agente persistente que roda continuamente coletando dados reais de grupos.

Lógica:
  - Ciclo a cada CICLO_INTERVALO_MIN minutos
  - Coleta observers do tipo 'system' (fixo, sempre ativo)
  - Coleta observers do tipo 'candidate' (adicionados por candidatos)
  - Cada observer usa suas próprias credenciais criptografadas
  - Posts salvos em noticias_monitoramento com origem='facebook_group'

Uso:
  python facebook_agent.py                # roda indefinidamente
  python facebook_agent.py --once         # um ciclo e sai
  python facebook_agent.py --headless false  # abre browser (debug)
  python facebook_agent.py --observer <id>   # só um observer

Para rodar em background (Windows):
  pythonw facebook_agent.py
  # ou via Task Scheduler sem janela
"""
import os, sys, re, json, time, hashlib, base64, signal, argparse, logging
from datetime import datetime, timezone
from pathlib import Path

sys.stdout.reconfigure(encoding='utf-8')

# ── Logging estruturado ───────────────────────────────────────
LOG_FILE = Path(__file__).parent / "facebook_agent.log"
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
    handlers=[
        logging.FileHandler(LOG_FILE, encoding="utf-8"),
        logging.StreamHandler(sys.stdout),
    ]
)
log = logging.getLogger("fb_agent")

# ── Configurações ─────────────────────────────────────────────
CICLO_INTERVALO_MIN = 90       # minutos entre ciclos por observer
MAX_POSTS_POR_GRUPO = 25       # posts coletados por grupo por ciclo
DELAY_ENTRE_GRUPOS  = 3        # segundos entre grupos (anti-ban)
DELAY_SCROLL        = 1.5      # segundos entre scrolls
COOKIES_DIR         = Path(__file__).parent / "fb_cookies"
COOKIES_DIR.mkdir(exist_ok=True)

try:
    from supabase import create_client
    from dotenv import load_dotenv
    from playwright.sync_api import sync_playwright, TimeoutError as PwTimeout
except ImportError:
    log.info("Instalando dependências...")
    os.system("pip install playwright supabase python-dotenv cryptography --break-system-packages -q")
    os.system("playwright install chromium --with-deps -q")
    from supabase import create_client
    from dotenv import load_dotenv
    from playwright.sync_api import sync_playwright, TimeoutError as PwTimeout

load_dotenv(Path(__file__).parent / ".env")
SUPABASE_URL = os.getenv("SUPABASE_URL", "https://oshiovjmopuyrxzborli.supabase.co")
SUPABASE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY", "")

# ── Shutdown gracioso ─────────────────────────────────────────
_running = True
def _handle_stop(sig, frame):
    global _running
    log.info("Sinal de parada recebido. Encerrando após ciclo atual...")
    _running = False

signal.signal(signal.SIGINT, _handle_stop)
signal.signal(signal.SIGTERM, _handle_stop)

# ── Criptografia ──────────────────────────────────────────────
def _fernet(key_material: str):
    from cryptography.fernet import Fernet
    k = hashlib.sha256(key_material.encode()).digest()
    return Fernet(base64.urlsafe_b64encode(k))

def decrypt_creds(encrypted: str) -> dict:
    try:
        f = _fernet(SUPABASE_KEY)
        return json.loads(f.decrypt(encrypted.encode()).decode())
    except Exception:
        raw = base64.b64decode(encrypted.encode()).decode()
        return json.loads(raw)

# ── Supabase helpers ──────────────────────────────────────────
def get_observers(sb) -> list[dict]:
    """Retorna todos os observers ativos (sistema + candidatos)."""
    r = sb.table("facebook_observer_sessions") \
        .select("*") \
        .eq("status", "ativo") \
        .execute()
    return r.data or []

def get_grupos_do_observer(sb, observer_id: str) -> list[dict]:
    """Retorna grupos monitorados pelo observer (via fontes_monitoramento)."""
    # Grupos globais do sistema (para observer system)
    r = sb.table("fontes_monitoramento") \
        .select("id,nome,url,facebook_group_id,tags,relevancia") \
        .eq("tipo", "facebook_group") \
        .eq("ativo", True) \
        .execute()
    return r.data or []

def salvar_posts(sb, posts: list[dict], fonte_id: str, observer_id: str, sg_uf: str = "PR") -> int:
    if not posts:
        return 0
    batch = []
    for p in posts:
        batch.append({
            "fonte_id":               fonte_id,
            "observer_id":            observer_id,
            "origem":                 "facebook_group",
            "sg_uf":                  sg_uf,
            "titulo":                 p["titulo"][:500],
            "resumo":                 p.get("resumo"),
            "url":                    p.get("url"),
            "autor":                  p.get("autor"),
            "publicado_at":           p.get("publicado_at") or datetime.now(timezone.utc).isoformat(),
            "tags":                   ["facebook", "grupo"] + (p.get("tags") or []),
            "municipios_mencionados": p.get("municipios", []),
            "candidatos_mencionados": p.get("candidatos", []),
            "sentimento":             p.get("sentimento", "neutro"),
            "relevancia_score":       p.get("relevancia", 7),
            "processado_ia":          False,
        })
    try:
        sb.table("noticias_monitoramento").upsert(
            batch, on_conflict="url", ignore_duplicates=True
        ).execute()
        return len(batch)
    except Exception as e:
        log.error(f"Erro ao salvar posts: {e}")
        return 0

def atualizar_observer(sb, observer_id: str, posts_novos: int, erro: str | None = None):
    update = {
        "ultima_varredura": datetime.now(timezone.utc).isoformat(),
        "erro_ultimo": erro,
    }
    if not erro:
        # Incrementar contadores
        r = sb.table("facebook_observer_sessions") \
            .select("total_posts_coletados,ciclos_completos") \
            .eq("id", observer_id).single().execute()
        if r.data:
            update["total_posts_coletados"] = (r.data.get("total_posts_coletados") or 0) + posts_novos
            update["ciclos_completos"] = (r.data.get("ciclos_completos") or 0) + 1
    sb.table("facebook_observer_sessions").update(update).eq("id", observer_id).execute()

# ── Detecção ──────────────────────────────────────────────────
MUNICIPIOS_PR = [
    "paranaguá", "pontal do paraná", "matinhos", "guaratuba",
    "curitiba", "são josé dos pinhais", "londrina", "maringá",
    "cascavel", "foz do iguaçu", "ponta grossa", "guarapuava",
    "campo mourão", "umuarama", "apucarana", "araucária", "colombo",
]
POLITICA_KW = [
    "vereador", "prefeita", "prefeito", "deputado", "candidato",
    "eleição", "partido", "campanha", "câmara", "prefeitura",
    "TSE", "urna", "voto", "política", "político", "mandato",
    "PT", "PL", "MDB", "PP", "PSB", "Republicanos",
]

def detectar_municipios(txt: str) -> list[str]:
    t = txt.lower()
    return [m.title() for m in MUNICIPIOS_PR if m in t]

def detectar_sentimento(txt: str) -> str:
    t = txt.lower()
    neg = ["denúncia","escândalo","corrupção","crime","fraude","irregularidade",
           "roubou","roubando","mentira","vergonha","abandono","descaso","buraco",
           "sem água","sem luz","sem médico","falta de","protesto","manifestação"]
    pos = ["inauguração","obra entregue","aprovado","parabéns","conquista",
           "melhoria","avanço","investimento","benefício","gratuito"]
    ale = ["urgente","alerta","emergência","tragédia","enchente","alagamento",
           "acidente","perigo","socorro","auxílio"]
    if any(w in t for w in ale): return "alerta"
    if any(w in t for w in neg): return "negativo"
    if any(w in t for w in pos): return "positivo"
    return "neutro"

def is_relevante(txt: str) -> bool:
    t = txt.lower()
    return any(m in t for m in MUNICIPIOS_PR) or any(p.lower() in t for p in POLITICA_KW)

def extrair_data_post(el) -> str | None:
    """Tenta extrair data de publicação do elemento."""
    try:
        # Buscar elemento time ou abbr com timestamp
        time_el = el.query_selector("abbr[data-utime], abbr[data-shorten], time[datetime]")
        if time_el:
            ts = time_el.get_attribute("data-utime") or time_el.get_attribute("datetime")
            if ts:
                try:
                    t = int(ts)
                    return datetime.fromtimestamp(t, tz=timezone.utc).isoformat()
                except ValueError:
                    return ts
    except Exception:
        pass
    return None

# ── Browser: Login e Sessão ───────────────────────────────────
def cookies_path(observer_id: str) -> Path:
    return COOKIES_DIR / f"session_{observer_id}.json"

def restaurar_sessao(context, observer_id: str) -> bool:
    cp = cookies_path(observer_id)
    if not cp.exists():
        return False
    try:
        cookies = json.loads(cp.read_text(encoding="utf-8"))
        context.add_cookies(cookies)
        return True
    except Exception:
        return False

def salvar_sessao(page, observer_id: str):
    cp = cookies_path(observer_id)
    cookies = page.context.cookies()
    cp.write_text(json.dumps(cookies), encoding="utf-8")

def fazer_login(page, creds: dict) -> bool:
    import random
    log.info("  Login no Facebook...")
    try:
        page.goto("https://www.facebook.com/login", wait_until="domcontentloaded", timeout=60000)
        time.sleep(3)

        # Aceitar cookies se aparecer
        for seletor in ['[data-cookiebanner="accept_button"]', 'button:has-text("Aceitar tudo")',
                        'button:has-text("Allow all cookies")', '[aria-label="Allow all cookies"]',
                        'button:has-text("Accept all")', '[data-testid="cookie-policy-manage-dialog-accept-button"]']:
            try:
                page.click(seletor, timeout=2000)
                time.sleep(0.5)
                break
            except Exception:
                pass

        # Seletores de email (Facebook muda frequentemente)
        email_seletores = ['#email', '[name="email"]', 'input[type="email"]', '[data-testid="royal_email"]']
        email_preenchido = False
        for sel in email_seletores:
            try:
                page.wait_for_selector(sel, timeout=10000)
                page.fill(sel, creds["login"])
                email_preenchido = True
                log.info(f"  Campo email encontrado: {sel}")
                break
            except Exception:
                continue

        if not email_preenchido:
            log.error("  Campo email não encontrado na página")
            log.info(f"  URL atual: {page.url}")
            return False

        time.sleep(0.4 + random.random() * 0.3)

        # Seletores de senha
        pass_seletores = ['#pass', '[name="pass"]', 'input[type="password"]', '[data-testid="royal_pass"]']
        for sel in pass_seletores:
            try:
                page.fill(sel, creds["senha"])
                break
            except Exception:
                continue

        time.sleep(0.3 + random.random() * 0.2)

        # Botão de login
        login_seletores = ['[name="login"]', 'button[type="submit"]', '[data-testid="royal_login_button"]']
        for sel in login_seletores:
            try:
                page.click(sel, timeout=5000)
                break
            except Exception:
                continue

        # Aguardar navegação pós-login
        try:
            page.wait_for_load_state("domcontentloaded", timeout=60000)
        except Exception:
            pass  # continuar mesmo se timeout — checar URL
        time.sleep(3)

        url = page.url
        log.info(f"  URL pós-login: {url[:80]}")

        if "checkpoint" in url or "two_step" in url or "login_approvals" in url:
            log.warning("  Facebook pediu verificação adicional (2FA/checkpoint)")
            return False
        if "login" in url and "facebook.com/login" in url:
            log.warning("  Ainda na página de login — credenciais incorretas?")
            return False

        log.info("  Login bem-sucedido")
        return True
    except Exception as e:
        log.error(f"  Erro login: {e}")
        return False

def verificar_sessao_ativa(page) -> bool:
    """Verifica se ainda está logado."""
    try:
        page.goto("https://www.facebook.com", wait_until="domcontentloaded", timeout=15000)
        time.sleep(2)
        return "login" not in page.url and "checkpoint" not in page.url
    except Exception:
        return False

# ── Scraping ──────────────────────────────────────────────────
def extrair_posts_grupo(page, grupo_url: str) -> list[dict]:
    posts = []
    log.info(f"  Abrindo: {grupo_url[:70]}")

    try:
        page.goto(grupo_url, wait_until="domcontentloaded", timeout=40000)
        time.sleep(4)
    except PwTimeout:
        log.warning("  Timeout ao abrir grupo")
        return posts

    # Verificar se o grupo está acessível
    url_atual = page.url
    if "login" in url_atual or "groups/join" in url_atual or "unavailable" in url_atual:
        log.warning(f"  Grupo inacessível: {url_atual[:60]}")
        return posts

    # Scroll progressivo para carregar posts
    for _ in range(6):
        page.evaluate("window.scrollBy(0, 800)")
        time.sleep(DELAY_SCROLL)

    try:
        # Tentar múltiplos seletores de post
        elementos = page.query_selector_all('[role="article"]')
        if not elementos:
            elementos = page.query_selector_all('div[data-pagelet*="FeedUnit"]')
        if not elementos:
            elementos = page.query_selector_all('div.x1yztbdb div[tabindex="0"]')
        log.info(f"  {len(elementos)} elementos detectados")

        vistos = set()
        for el in elementos[:MAX_POSTS_POR_GRUPO * 2]:
            try:
                texto = el.inner_text()
                if not texto or len(texto.strip()) < 20:
                    continue
                # Para grupos políticos já curados, aceitar todos os posts com texto mínimo
                # só filtrar se NÃO for grupo político (não filtra aqui — já são grupos relevantes)

                # URL do post
                link = el.query_selector(
                    'a[href*="/posts/"], a[href*="story_fbid"], a[href*="/permalink/"], a[href*="?story_fbid"]'
                )
                url = None
                if link:
                    href = link.get_attribute("href") or ""
                    url = "https://www.facebook.com" + href if href.startswith("/") else href
                    url = url.split("?")[0] if url else None  # limpar parâmetros

                # Dedup por URL
                key = url or texto[:80]
                if key in vistos:
                    continue
                vistos.add(key)

                # Extrair autor
                autor_el = el.query_selector('a[role="link"] strong, h2 a, h3 a')
                autor = autor_el.inner_text()[:100] if autor_el else None

                # Estruturar texto
                linhas = [l.strip() for l in texto.split("\n") if l.strip() and len(l.strip()) > 10]
                titulo = linhas[0][:300] if linhas else texto[:200]
                resumo = " ".join(linhas[1:3])[:600] if len(linhas) > 1 else None

                municipios  = detectar_municipios(texto)
                sentimento  = detectar_sentimento(texto)
                pub_at      = extrair_data_post(el)
                relevancia  = 9 if municipios else 6

                posts.append({
                    "titulo":      titulo,
                    "resumo":      resumo,
                    "url":         url,
                    "autor":       autor,
                    "publicado_at": pub_at,
                    "municipios":  municipios,
                    "sentimento":  sentimento,
                    "relevancia":  relevancia,
                    "tags":        municipios[:3],
                })

                if len(posts) >= MAX_POSTS_POR_GRUPO:
                    break

            except Exception:
                continue

    except Exception as e:
        log.error(f"  Erro extração: {e}")

    log.info(f"  ✅ {len(posts)} posts relevantes")
    return posts

# ── Ciclo de um observer ──────────────────────────────────────
def executar_observer(sb, observer: dict, pw, headless: bool) -> int:
    obs_id   = observer["id"]
    obs_nome = observer.get("perfil_nome", obs_id[:8])
    obs_type = observer.get("observer_type", "system")

    log.info(f"\n{'='*60}")
    log.info(f"Observer: [{obs_type.upper()}] {obs_nome}")

    # Descriptografar credenciais
    encrypted = observer.get("cookies_encrypted")
    if not encrypted:
        log.warning(f"  Sem credenciais. Pulando.")
        atualizar_observer(sb, obs_id, 0, "Sem credenciais")
        return 0

    try:
        creds = decrypt_creds(encrypted)
    except Exception as e:
        log.error(f"  Erro ao descriptografar: {e}")
        atualizar_observer(sb, obs_id, 0, str(e))
        return 0

    grupos = get_grupos_do_observer(sb, obs_id)
    if not grupos:
        log.warning("  Nenhum grupo cadastrado para monitorar.")
        return 0

    log.info(f"  {len(grupos)} grupos a varrer")

    total_posts = 0

    browser = pw.chromium.launch(
        headless=headless,
        args=[
            "--disable-blink-features=AutomationControlled",
            "--no-sandbox",
            "--disable-dev-shm-usage",
            "--disable-gpu",
            "--disable-web-security",
            "--disable-features=IsolateOrigins,site-per-process",
            "--flag-switches-begin",
            "--disable-site-isolation-trials",
            "--flag-switches-end",
        ]
    )
    context = browser.new_context(
        user_agent=(
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
            "AppleWebKit/537.36 (KHTML, like Gecko) "
            "Chrome/136.0.0.0 Safari/537.36"
        ),
        viewport={"width": 1440, "height": 900},
        locale="pt-BR",
        timezone_id="America/Sao_Paulo",
    )
    page = context.new_page()

    # Aplicar stealth para evitar detecção de automação
    try:
        from playwright_stealth import stealth_sync
        stealth_sync(page)
        log.info("  Stealth ativado")
    except Exception:
        # Stealth manual via JS
        page.add_init_script("""
            Object.defineProperty(navigator, 'webdriver', {get: () => undefined});
            Object.defineProperty(navigator, 'plugins', {get: () => [1,2,3,4,5]});
            Object.defineProperty(navigator, 'languages', {get: () => ['pt-BR','pt','en-US']});
            window.chrome = {runtime: {}};
        """)

    # Restaurar ou fazer login
    logado = False
    if restaurar_sessao(context, obs_id):
        logado = verificar_sessao_ativa(page)
        if logado:
            log.info("  ✅ Sessão restaurada")

    if not logado:
        logado = fazer_login(page, creds)
        if logado:
            salvar_sessao(page, obs_id)

    if not logado:
        browser.close()
        atualizar_observer(sb, obs_id, 0, "Falha no login")
        return 0

    for i, grupo in enumerate(grupos, 1):
        if not _running:
            break

        url = grupo.get("url")
        if not url:
            continue

        log.info(f"  [{i}/{len(grupos)}] {grupo['nome']}")
        posts = extrair_posts_grupo(page, url)

        if posts:
            salvos = salvar_posts(sb, posts, fonte_id=grupo["id"], observer_id=obs_id)
            total_posts += salvos
            log.info(f"    💾 {salvos} posts salvos")

        if i < len(grupos):
            time.sleep(DELAY_ENTRE_GRUPOS)

    browser.close()
    atualizar_observer(sb, obs_id, total_posts)
    log.info(f"  Observer concluído: {total_posts} posts coletados")
    return total_posts

# ── Loop principal ────────────────────────────────────────────
def main():
    parser = argparse.ArgumentParser(description="Facebook Intelligence Agent — Radar Eleitoral")
    parser.add_argument("--headless", default="true", choices=["true","false"])
    parser.add_argument("--once", action="store_true", help="Executa um ciclo e sai")
    parser.add_argument("--observer", default=None, help="ID de observer específico")
    parser.add_argument("--intervalo", type=int, default=CICLO_INTERVALO_MIN,
                        help="Minutos entre ciclos (padrão: 90)")
    args = parser.parse_args()

    headless    = args.headless == "true"
    intervalo_s = args.intervalo * 60

    sb = create_client(SUPABASE_URL, SUPABASE_KEY)

    log.info("=" * 60)
    log.info("RADAR ELEITORAL — FACEBOOK INTELLIGENCE AGENT")
    log.info(f"Modo: {'HEADLESS' if headless else 'BROWSER VISÍVEL'}")
    log.info(f"Intervalo: {args.intervalo} min | Once: {args.once}")
    log.info("=" * 60)

    ciclo = 0
    while _running:
        ciclo += 1
        log.info(f"\n>>> CICLO #{ciclo} — {datetime.now().strftime('%d/%m/%Y %H:%M:%S')}")

        observers = get_observers(sb)

        # Filtrar por observer específico se passado
        if args.observer:
            observers = [o for o in observers if o["id"] == args.observer]

        if not observers:
            log.warning("Nenhum observer ativo encontrado.")
        else:
            log.info(f"{len(observers)} observer(s) ativos")

            with sync_playwright() as pw:
                for observer in observers:
                    if not _running:
                        break
                    try:
                        executar_observer(sb, observer, pw, headless)
                    except Exception as e:
                        log.error(f"Erro no observer {observer.get('id','?')}: {e}")
                        sb.table("facebook_observer_sessions").update({
                            "erro_ultimo": str(e)[:500]
                        }).eq("id", observer["id"]).execute()

        log.info(f"\nCiclo #{ciclo} concluído.")

        if args.once or not _running:
            break

        proxima = datetime.now().strftime('%H:%M:%S')
        log.info(f"Aguardando {args.intervalo} min... (Ctrl+C para parar)")
        time.sleep(intervalo_s)

    log.info("\nAgent encerrado.")

if __name__ == "__main__":
    main()
