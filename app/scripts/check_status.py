#!/usr/bin/env python3
from radar_secrets import SUPABASE_SERVICE_ROLE_KEY
import requests, sys
sys.stdout.reconfigure(encoding='utf-8')
BASE = "https://oshiovjmopuyrxzborli.supabase.co"
KEY  = SUPABASE_SERVICE_ROLE_KEY
H = {"apikey": KEY, "Authorization": f"Bearer {KEY}", "Prefer": "count=exact"}

tables = ["tse_locais_votacao", "tse_candidatos", "tse_perfil_eleitorado"]
for t in tables:
    for uf in ["PR", "MG"]:
        r = requests.get(f"{BASE}/rest/v1/{t}?sg_uf=eq.{uf}&select=count", headers=H)
        cr = r.headers.get("content-range", "?")
        print(f"  {t} [{uf}]: {cr}")

# Locais com coords
for uf in ["PR", "MG"]:
    r = requests.get(f"{BASE}/rest/v1/tse_locais_votacao?sg_uf=eq.{uf}&latitude=not.is.null&select=count", headers=H)
    cr = r.headers.get("content-range", "?")
    print(f"  tse_locais_votacao [{uf}] COM coords: {cr}")
