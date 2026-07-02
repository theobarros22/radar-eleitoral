#!/usr/bin/env python3
from radar_secrets import SUPABASE_SERVICE_ROLE_KEY
import requests, sys
sys.stdout.reconfigure(encoding='utf-8')
BASE = "https://oshiovjmopuyrxzborli.supabase.co"
KEY  = SUPABASE_SERVICE_ROLE_KEY
H = {"apikey": KEY, "Authorization": f"Bearer {KEY}", "Content-Type": "application/json", "Prefer": "return=minimal"}

# Fontes com RSS confirmado funcionando
fixes = [
    # (nome_parcial, rss_url_correta)
    ("Tribuna PR",      "https://www.tribunapr.com.br/feed/"),
    ("CGN Cascavel",    "https://cgn.inf.br/feed/"),
    ("CNN Brasil",      "https://www.cnnbrasil.com.br/feed/"),
    ("Metropoles",      "https://www.metropoles.com/feed/"),
]

# Adicionar fontes que faltavam
novas = [
    {"sg_uf":"BR","tipo":"portal","nome":"Metropoles Politica","url":"https://www.metropoles.com/politica/",
     "rss_url":"https://www.metropoles.com/feed/","tags":["nacional","politica"],"relevancia":8,
     "facebook_group_id":None,"facebook_page_id":None,"observacoes":None},
]

for nome_parcial, rss_url in fixes:
    r = requests.patch(
        f"{BASE}/rest/v1/fontes_monitoramento?nome=ilike.*{nome_parcial}*",
        headers=H, json={"rss_url": rss_url}
    )
    print(f"  {nome_parcial}: {r.status_code}")

# Inserir Metrópoles se não existir
all_keys = {"sg_uf","tipo","nome","url","rss_url","tags","relevancia","facebook_group_id","facebook_page_id","observacoes"}
novas_norm = [{k: f.get(k) for k in all_keys} for f in novas]
r2 = requests.post(
    f"{BASE}/rest/v1/fontes_monitoramento",
    headers={**H, "Prefer": "resolution=ignore-duplicates,return=minimal"},
    json=novas_norm
)
print(f"  Novas fontes: {r2.status_code}")

# Confirmar fontes com RSS
r3 = requests.get(f"{BASE}/rest/v1/fontes_monitoramento?rss_url=not.is.null&ativo=eq.true&select=nome,rss_url", headers=H)
print(f"\nFontes com RSS ativas:")
for f in r3.json():
    print(f"  - {f['nome']}")
