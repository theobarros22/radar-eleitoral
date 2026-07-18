"""E2E: cria usuario de teste, vincula a uma campanha existente, invoca inteligencia-superior, limpa."""
from radar_secrets import RADAR_DB_PASSWORD, SUPABASE_SERVICE_ROLE_KEY
import psycopg2, json, urllib.request, sys

BASE = "https://oshiovjmopuyrxzborli.supabase.co"
ANON = None
for line in open("app/.env", encoding="utf-8"):
    if line.startswith("VITE_SUPABASE_ANON_KEY"):
        ANON = line.split("=", 1)[1].strip()
assert ANON, "anon key nao encontrada"

def req(url, method="POST", body=None, headers=None, token=None, admin=False):
    h = {"Content-Type": "application/json", "apikey": SUPABASE_SERVICE_ROLE_KEY if admin else ANON}
    if token: h["Authorization"] = f"Bearer {token}"
    if headers: h.update(headers)
    r = urllib.request.Request(url, method=method,
                               data=json.dumps(body).encode() if body is not None else None,
                               headers=h)
    try:
        with urllib.request.urlopen(r, timeout=120) as resp:
            return resp.status, json.loads(resp.read().decode())
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read().decode() or "{}")

conn = psycopg2.connect(host="db.oshiovjmopuyrxzborli.supabase.co", port=5432,
                        dbname="postgres", user="postgres",
                        password=RADAR_DB_PASSWORD, connect_timeout=15)
conn.autocommit = True
cur = conn.cursor()

# 1) cria usuario de teste via admin API
EMAIL = "e2e-teste-claude@radareleitoral.ia.br"
PWD = "E2e!Radar2026#tmp"
st, u = req(f"{BASE}/auth/v1/admin/users", body={
    "email": EMAIL, "password": PWD, "email_confirm": True,
}, token=SUPABASE_SERVICE_ROLE_KEY, admin=True)
if st == 422 and "already" in json.dumps(u).lower():
    cur.execute("SELECT id FROM auth.users WHERE email=%s", (EMAIL,))
    uid = str(cur.fetchone()[0])
else:
    assert st in (200, 201), f"admin create falhou: {st} {u}"
    uid = u["id"]
print(f"User teste: {uid}")

# 2) cria campanha de teste RJ para o user
cur.execute("""INSERT INTO campanhas (user_id, nome_candidato, cargo, sg_uf, sg_partido, status, plano)
               VALUES (%s, 'E2E TESTE CLAUDE', 'DEPUTADO ESTADUAL', 'RJ', 'PSD', 'ativa', 'pro')
               RETURNING id""", (uid,))
camp_id = str(cur.fetchone()[0])
print(f"Campanha teste: {camp_id}")

# 4) login password grant
st, tok = req(f"{BASE}/auth/v1/token?grant_type=password", body={"email": EMAIL, "password": PWD})
assert st == 200, f"login falhou: {st} {tok}"
access = tok["access_token"]
print("Login OK")

# 5) invoca inteligencia-superior
st, resp = req(f"{BASE}/functions/v1/inteligencia-superior",
               body={"campanha_id": camp_id, "modo": "diagnostico", "pergunta": "Onde estao meus melhores territorios?"},
               token=access)
print(f"STATUS: {st}")
print(json.dumps(resp, ensure_ascii=False)[:1200])

# 6) limpeza: remove campanha e user de teste
for t in ("ia_cache",):
    try:
        cur.execute(f"DELETE FROM {t} WHERE campaign_id = %s", (camp_id,))
    except Exception:
        pass
cur.execute("DELETE FROM dossie_snapshots WHERE campanha_id = %s", (camp_id,))
cur.execute("DELETE FROM campanhas WHERE id = %s", (camp_id,))
req(f"{BASE}/auth/v1/admin/users/{uid}", method="DELETE", token=SUPABASE_SERVICE_ROLE_KEY, admin=True)
print("Campanha e user de teste removidos")
conn.close()
sys.exit(0 if st == 200 else 1)
