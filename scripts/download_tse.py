"""
Download TSE datasets with proper redirect handling and progress.
"""
import urllib.request
import os
import sys
import time

DEST = r"D:\PROJETO RADAR ELEITORAL"

URLS = {
    "detalhe_votacao_munzona_2022.zip": "https://cdn.tse.jus.br/estatistica/sead/odsele/detalhe_votacao_munzona/detalhe_votacao_munzona_2022.zip",
    "detalhe_votacao_munzona_2024.zip": "https://cdn.tse.jus.br/estatistica/sead/odsele/detalhe_votacao_munzona/detalhe_votacao_munzona_2024.zip",
    "votacao_candidato_munzona_2024.zip": "https://cdn.tse.jus.br/estatistica/sead/odsele/votacao_candidato_munzona/votacao_candidato_munzona_2024.zip",
    "perfil_eleitorado_2022.zip": "https://cdn.tse.jus.br/estatistica/sead/odsele/perfil_eleitorado/perfil_eleitorado_2022.zip",
    "perfil_eleitorado_2024.zip": "https://cdn.tse.jus.br/estatistica/sead/odsele/perfil_eleitorado/perfil_eleitorado_2024.zip",
}

# Filter: only download files that don't exist or are < 100KB (likely corrupt/incomplete)
to_download = {}
for fname, url in URLS.items():
    path = os.path.join(DEST, fname)
    if not os.path.exists(path) or os.path.getsize(path) < 100_000:
        to_download[fname] = url
    else:
        print(f"  SKIP {fname} ({os.path.getsize(path)/1024/1024:.1f} MB)")

if not to_download:
    print("All files already downloaded.")
    sys.exit(0)

opener = urllib.request.build_opener()
opener.addheaders = [
    ('User-Agent', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/137.0.0.0 Safari/537.36'),
]
urllib.request.install_opener(opener)

for fname, url in to_download.items():
    path = os.path.join(DEST, fname)
    print(f"\nDownloading {fname}...")
    print(f"  URL: {url}")
    t0 = time.time()
    try:
        urllib.request.urlretrieve(url, path)
        size = os.path.getsize(path)
        elapsed = time.time() - t0
        print(f"  OK: {size/1024/1024:.1f} MB in {elapsed:.0f}s")
    except Exception as e:
        print(f"  ERRO: {e}")

print("\nAll done. File listing:")
for fname in URLS:
    path = os.path.join(DEST, fname)
    if os.path.exists(path):
        print(f"  {fname}: {os.path.getsize(path)/1024/1024:.1f} MB")
    else:
        print(f"  {fname}: MISSING")
