#!/usr/bin/env python3
import requests, sys
sys.stdout.reconfigure(encoding='utf-8')
urls = [
    ("cand_PR",    "https://cdn.tse.jus.br/estatistica/sead/odsele/consulta_cand/consulta_cand_2024_PR.zip"),
    ("votacao_PR", "https://cdn.tse.jus.br/estatistica/sead/odsele/detalhe_votacao_secao/detalhe_votacao_secao_2024_PR.zip"),
    ("cand_BR",    "https://cdn.tse.jus.br/estatistica/sead/odsele/consulta_cand/consulta_cand_2024.zip"),
    ("votacao_BR", "https://cdn.tse.jus.br/estatistica/sead/odsele/detalhe_votacao_secao/detalhe_votacao_secao_2024.zip"),
]
for nome, url in urls:
    r = requests.head(url, timeout=10, allow_redirects=True)
    mb = int(r.headers.get("content-length", 0)) // 1024 // 1024
    print(f"  {r.status_code} | {mb}MB | {nome}")
