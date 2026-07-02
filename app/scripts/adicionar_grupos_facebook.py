#!/usr/bin/env python3
"""
Cadastra grupos do Facebook para monitoramento em fontes_monitoramento.
Edite a lista GRUPOS abaixo com os grupos reais que o perfil observer acessa.

Uso:
  python adicionar_grupos_facebook.py
"""
from radar_secrets import SUPABASE_SERVICE_ROLE_KEY
import os, sys, requests
from pathlib import Path

sys.stdout.reconfigure(encoding='utf-8')

BASE = "https://oshiovjmopuyrxzborli.supabase.co"
KEY  = SUPABASE_SERVICE_ROLE_KEY
H = {
    "apikey": KEY,
    "Authorization": f"Bearer {KEY}",
    "Content-Type": "application/json",
    "Prefer": "resolution=ignore-duplicates,return=minimal",
}

# ── EDITAR AQUI: adicione as URLs dos grupos ──────────────────
# Conforme o perfil observer for entrando nos grupos,
# adicione a URL abaixo e rode o script novamente.
GRUPOS = [
    # Paranaguá
    {
        "sg_uf": "PR",
        "tipo": "facebook_group",
        "nome": "Política Paranaguá PR",
        "url": "https://www.facebook.com/groups/politicaparanagua",
        "facebook_group_id": None,  # preencher com ID numérico se souber
        "tags": ["paranaguá", "política", "PR"],
        "relevancia": 10,
        "observacoes": "Grupo de política local de Paranaguá",
    },
    {
        "sg_uf": "PR",
        "tipo": "facebook_group",
        "nome": "Paranaguá em Foco",
        "url": "https://www.facebook.com/groups/paranaguaemfoco",
        "facebook_group_id": None,
        "tags": ["paranaguá", "noticias", "PR"],
        "relevancia": 9,
        "observacoes": "Notícias e denúncias de Paranaguá",
    },
    {
        "sg_uf": "PR",
        "tipo": "facebook_group",
        "nome": "Pontal do Paraná Notícias",
        "url": "https://www.facebook.com/groups/pontaldoparana",
        "facebook_group_id": None,
        "tags": ["pontal do paraná", "noticias", "PR"],
        "relevancia": 8,
        "observacoes": "Grupo de notícias de Pontal do Paraná",
    },
    # Curitiba / Grande Curitiba
    {
        "sg_uf": "PR",
        "tipo": "facebook_group",
        "nome": "Política Paraná",
        "url": "https://www.facebook.com/groups/politicaparana",
        "facebook_group_id": None,
        "tags": ["paraná", "política", "PR"],
        "relevancia": 8,
        "observacoes": "Grupo geral de política paranaense",
    },
    # Grupos de denúncia (alta relevância eleitoral)
    {
        "sg_uf": "PR",
        "tipo": "facebook_group",
        "nome": "Denúncias Paranaguá",
        "url": "https://www.facebook.com/groups/denunciasparanagua",
        "facebook_group_id": None,
        "tags": ["paranaguá", "denúncias", "PR"],
        "relevancia": 10,
        "observacoes": "Denúncias da população de Paranaguá — alto valor estratégico",
    },
]

# Normalizar todas as chaves
ALL_KEYS = {"sg_uf","tipo","nome","url","rss_url","tags","relevancia",
            "facebook_group_id","facebook_page_id","observacoes"}

grupos_norm = []
for g in GRUPOS:
    row = {k: g.get(k) for k in ALL_KEYS}
    row["ativo"] = True
    grupos_norm.append(row)

print(f"Cadastrando {len(grupos_norm)} grupos...")

r = requests.post(
    f"{BASE}/rest/v1/fontes_monitoramento",
    headers=H,
    json=grupos_norm,
)
print(f"Status: {r.status_code}")
if r.status_code in (200, 201):
    print("✅ Grupos cadastrados com sucesso")
elif r.status_code == 204:
    print("✅ OK (sem conteúdo retornado)")
else:
    print(f"Resposta: {r.text[:300]}")

# Listar grupos cadastrados
r2 = requests.get(
    f"{BASE}/rest/v1/fontes_monitoramento?tipo=eq.facebook_group&select=nome,url,relevancia",
    headers={**H, "Prefer": ""},
)
print(f"\nGrupos cadastrados ({len(r2.json())}):")
for g in r2.json():
    print(f"  [{g['relevancia']}] {g['nome']} — {g['url']}")
