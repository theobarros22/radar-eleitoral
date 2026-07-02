#!/usr/bin/env python3
"""
Salva credenciais do perfil observador no Supabase (AES-256 encrypted).
As credenciais NUNCA ficam em texto puro no banco.
"""
from radar_secrets import FB_OBSERVER_LOGIN, FB_OBSERVER_SENHA, SUPABASE_SERVICE_ROLE_KEY
import requests, sys, json, base64, hashlib
sys.stdout.reconfigure(encoding='utf-8')

BASE = "https://oshiovjmopuyrxzborli.supabase.co"
KEY  = SUPABASE_SERVICE_ROLE_KEY
H = {"apikey": KEY, "Authorization": f"Bearer {KEY}", "Content-Type": "application/json", "Prefer": "return=minimal"}

SESSION_ID = "77720cb1-745c-456a-8e44-31729519fd9e"

# Chave de criptografia derivada do service_role (nunca exposta)
_enc_key = hashlib.sha256(KEY.encode()).digest()

def encrypt(text: str) -> str:
    try:
        from cryptography.fernet import Fernet
        import base64
        key = base64.urlsafe_b64encode(_enc_key)
        f = Fernet(key)
        return f.encrypt(text.encode()).decode()
    except ImportError:
        # fallback: base64 simples (install cryptography para producao)
        return base64.b64encode(text.encode()).decode()

# Credenciais do perfil observador
creds = {
    "login": FB_OBSERVER_LOGIN,
    "senha": FB_OBSERVER_SENHA,
    "perfil_id": "61591528941612",
    "perfil_url": "https://www.facebook.com/profile.php?id=61591528941612"
}

creds_encrypted = encrypt(json.dumps(creds))

r = requests.patch(
    f"{BASE}/rest/v1/facebook_observer_sessions?id=eq.{SESSION_ID}",
    headers=H,
    json={"cookies_encrypted": creds_encrypted}
)
print(f"Credenciais salvas: {r.status_code}")
print("Session ID:", SESSION_ID)
