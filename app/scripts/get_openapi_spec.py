import os
import sys
import json
import urllib.request
from dotenv import load_dotenv

load_dotenv("app/.env")

SUPABASE_URL = os.getenv("VITE_SUPABASE_URL") or "https://oshiovjmopuyrxzborli.supabase.co"
SUPABASE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY") or os.getenv("VITE_SUPABASE_ANON_KEY")

if not SUPABASE_KEY:
    print("ERRO: SUPABASE_KEY não encontrada no arquivo app/.env")
    sys.exit(1)

# Fetch OpenAPI spec from PostgREST
req = urllib.request.Request(
    f"{SUPABASE_URL}/rest/v1/",
    headers={
        "apikey": SUPABASE_KEY,
        "Authorization": f"Bearer {SUPABASE_KEY}"
    }
)

try:
    with urllib.request.urlopen(req) as response:
        spec = json.loads(response.read().decode())
    
    # Inspect relatorios definition
    definitions = spec.get("definitions", {})
    relatorios_def = definitions.get("relatorios")
    if relatorios_def:
        print("SUCCESS: Found 'relatorios' table schema in OpenAPI:")
        print(json.dumps(relatorios_def, indent=2))
    else:
        print("ERROR: 'relatorios' table not found in OpenAPI definitions. Available tables:", list(definitions.keys()))
except Exception as e:
    print("ERROR fetching OpenAPI spec:", e)
