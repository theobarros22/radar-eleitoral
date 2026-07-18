import sys, io, json, urllib.request
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
from radar_secrets import SUPABASE_URL, SB_SECRET_KEY

url = SUPABASE_URL.rstrip("/") + "/rest/v1/rpc/fn_zonas_com_votacao"
payload = json.dumps({"p_sg_uf": "RJ", "p_cargo": "DEPUTADO FEDERAL", "p_nr_candidato": "7744"}).encode()
req = urllib.request.Request(url, data=payload, method="POST", headers={
    "apikey": SB_SECRET_KEY,
    "Authorization": f"Bearer {SB_SECRET_KEY}",
    "Content-Type": "application/json",
    "Prefer": "count=exact",
})
try:
    with urllib.request.urlopen(req, timeout=60) as r:
        body = r.read().decode()
        data = json.loads(body)
        print("status:", r.status, "| linhas:", len(data) if isinstance(data, list) else body[:300])
except urllib.error.HTTPError as e:
    print("HTTP", e.code, e.read().decode()[:500])
