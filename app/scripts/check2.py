#!/usr/bin/env python3
from radar_secrets import SUPABASE_SERVICE_ROLE_KEY
import requests, sys
sys.stdout.reconfigure(encoding='utf-8')
BASE = "https://oshiovjmopuyrxzborli.supabase.co"
KEY  = SUPABASE_SERVICE_ROLE_KEY
H = {"apikey": KEY, "Authorization": f"Bearer {KEY}", "Prefer": "count=exact"}

checks = [
    ("tse_locais_votacao",    "sg_uf=eq.PR"),
    ("tse_candidatos",        "sg_uf=eq.PR"),
    ("tse_votacao_secao",     "sg_uf=eq.PR"),
    ("tse_perfil_eleitorado", "sg_uf=eq.PR"),
    ("tse_locais_votacao",    "sg_uf=eq.PR&latitude=not.is.null"),
    ("partidos_espectro",     ""),
    ("fontes_monitoramento",  ""),
]

for tabela, filtro in checks:
    url = f"{BASE}/rest/v1/{tabela}?select=count"
    if filtro:
        url += f"&{filtro}"
    r = requests.get(url, headers=H)
    cr = r.headers.get("content-range", f"ERR {r.status_code}")
    label = f"{tabela}" + (f" [{filtro.split('=')[1].split('&')[0]}]" if filtro else "")
    print(f"  {label}: {cr}")
