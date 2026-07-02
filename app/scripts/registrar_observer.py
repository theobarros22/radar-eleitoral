#!/usr/bin/env python3
from radar_secrets import SUPABASE_SERVICE_ROLE_KEY
import requests, sys, json
sys.stdout.reconfigure(encoding='utf-8')
BASE = "https://oshiovjmopuyrxzborli.supabase.co"
KEY  = SUPABASE_SERVICE_ROLE_KEY
H = {"apikey": KEY, "Authorization": f"Bearer {KEY}", "Content-Type": "application/json", "Prefer": "return=minimal"}

PERFIL_URL = "https://www.facebook.com/profile.php?id=61591528941612"
PERFIL_ID  = "61591528941612"

# 1. Atualizar fontes_monitoramento
r1 = requests.patch(
    f"{BASE}/rest/v1/fontes_monitoramento?tipo=eq.facebook_profile",
    headers=H,
    json={
        "url": PERFIL_URL,
        "facebook_page_id": PERFIL_ID,
        "observacoes": f"Perfil criado por Theo Barros para monitoramento. ID: {PERFIL_ID}. Membro de grupos politicos PR. Varredura automatica de posts publicos."
    }
)
print(f"fontes_monitoramento: {r1.status_code}")

# 2. Inserir ou atualizar sessao
r2 = requests.post(
    f"{BASE}/rest/v1/facebook_observer_sessions",
    headers={**H, "Prefer": "return=representation,resolution=merge-duplicates"},
    json={
        "perfil_nome": "Perfil Observador Radar Eleitoral",
        "perfil_url": PERFIL_URL,
        "status": "pendente",
        "grupos_monitorados": [],
        "cookies_encrypted": None
    }
)
print(f"fb_observer_sessions: {r2.status_code}")
data = r2.json()
if isinstance(data, list) and data:
    print("Session ID:", data[0].get("id"))
else:
    print(json.dumps(data)[:200])
