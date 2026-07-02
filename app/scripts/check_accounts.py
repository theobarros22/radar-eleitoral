#!/usr/bin/env python3
from radar_secrets import SUPABASE_SERVICE_ROLE_KEY
import requests, sys
sys.stdout.reconfigure(encoding='utf-8')
BASE = "https://oshiovjmopuyrxzborli.supabase.co"
KEY  = SUPABASE_SERVICE_ROLE_KEY
H = {"apikey": KEY, "Authorization": f"Bearer {KEY}", "Prefer": "count=exact"}

tables = ["accounts", "account_plans", "payment_orders", "payment_entitlements", "candidatos_monitorados", "radares"]
for t in tables:
    r = requests.get(f"{BASE}/rest/v1/{t}?select=count", headers=H)
    cr = r.headers.get("content-range", str(r.status_code))
    print(f"  {t}: {cr}")
