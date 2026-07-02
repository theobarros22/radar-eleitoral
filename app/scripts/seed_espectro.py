#!/usr/bin/env python3
from radar_secrets import SUPABASE_SERVICE_ROLE_KEY
import requests, sys
sys.stdout.reconfigure(encoding='utf-8')
BASE = "https://oshiovjmopuyrxzborli.supabase.co"
KEY  = SUPABASE_SERVICE_ROLE_KEY
H = {"apikey": KEY, "Authorization": f"Bearer {KEY}", "Content-Type": "application/json",
     "Prefer": "return=minimal,resolution=merge-duplicates"}

partidos = [
  # ESQUERDA (score 1-2)
  {"nr_partido":13, "sg_partido":"PT",          "nm_partido":"Partido dos Trabalhadores",              "espectro":"esquerda",        "score":2, "observacoes":"Lula — maior partido da esquerda brasileira"},
  {"nr_partido":50, "sg_partido":"PSOL",         "nm_partido":"Partido Socialismo e Liberdade",         "espectro":"esquerda",        "score":1, "observacoes":"Esquerda radical — Guilherme Boulos"},
  {"nr_partido":65, "sg_partido":"PCdoB",        "nm_partido":"Partido Comunista do Brasil",            "espectro":"esquerda",        "score":1, "observacoes":"Partido comunista histórico"},
  {"nr_partido":80, "sg_partido":"UP",           "nm_partido":"Unidade Popular",                        "espectro":"esquerda",        "score":1, "observacoes":"Extrema esquerda"},
  # CENTRO-ESQUERDA (score 3-4)
  {"nr_partido":40, "sg_partido":"PSB",          "nm_partido":"Partido Socialista Brasileiro",          "espectro":"centro-esquerda", "score":4, "observacoes":"Partido do Galo (Paranagua 2024)"},
  {"nr_partido":12, "sg_partido":"PDT",          "nm_partido":"Partido Democratico Trabalhista",        "espectro":"centro-esquerda", "score":4, "observacoes":"Herdeiro do trabalhismo de Brizola"},
  {"nr_partido":18, "sg_partido":"REDE",         "nm_partido":"Rede Sustentabilidade",                  "espectro":"centro-esquerda", "score":3, "observacoes":"Marina Silva"},
  {"nr_partido":43, "sg_partido":"PV",           "nm_partido":"Partido Verde",                          "espectro":"centro-esquerda", "score":4, "observacoes":"Ambientalismo progressista"},
  {"nr_partido":77, "sg_partido":"Solidariedade","nm_partido":"Solidariedade",                          "espectro":"centro-esquerda", "score":5, "observacoes":"Centro-esquerda sindical"},
  {"nr_partido":23, "sg_partido":"CIDADANIA",    "nm_partido":"Cidadania",                              "espectro":"centro-esquerda", "score":5, "observacoes":"Ex-PPS"},
  # CENTRO (score 5)
  {"nr_partido":15, "sg_partido":"MDB",          "nm_partido":"Movimento Democratico Brasileiro",       "espectro":"centro",          "score":5, "observacoes":"Maior partido historico do centro"},
  {"nr_partido":45, "sg_partido":"PSDB",         "nm_partido":"Partido da Social Democracia Brasileira","espectro":"centro",          "score":5, "observacoes":"FHC — esvaziado em 2022"},
  {"nr_partido":20, "sg_partido":"PODE",         "nm_partido":"Podemos",                                "espectro":"centro",          "score":5, "observacoes":"Sergio Moro — centro pragmatico"},
  {"nr_partido":70, "sg_partido":"AVANTE",       "nm_partido":"Avante",                                 "espectro":"centro",          "score":5, "observacoes":"Ex-PTdoB"},
  {"nr_partido":36, "sg_partido":"AGIR",         "nm_partido":"Agir",                                   "espectro":"centro",          "score":5, "observacoes":"Ex-PTC"},
  # CENTRO-DIREITA (score 6-7)
  {"nr_partido":55, "sg_partido":"PSD",          "nm_partido":"Partido Social Democratico",             "espectro":"centro-direita",  "score":6, "observacoes":"Maior partido do Congresso 2024 — Gilberto Kassab"},
  {"nr_partido":11, "sg_partido":"PP",           "nm_partido":"Progressistas",                          "espectro":"centro-direita",  "score":7, "observacoes":"Ex-PPB/PDS/Arena — fisiologismo historico"},
  {"nr_partido":10, "sg_partido":"Republicanos", "nm_partido":"Republicanos",                           "espectro":"centro-direita",  "score":7, "observacoes":"Partido do prefeito Adriano Ramos (Paranagua 2024)"},
  {"nr_partido":44, "sg_partido":"UNIAO",        "nm_partido":"Uniao Brasil",                           "espectro":"centro-direita",  "score":7, "observacoes":"Fusao DEM+PSL — maior bancada 2022"},
  {"nr_partido":14, "sg_partido":"PTB",          "nm_partido":"Partido Trabalhista Brasileiro",         "espectro":"centro-direita",  "score":7, "observacoes":"Historicamente fisiologico"},
  {"nr_partido":90, "sg_partido":"PROS",         "nm_partido":"Partido Republicano da Ordem Social",   "espectro":"centro-direita",  "score":6, "observacoes":"Incorporado ao Solidariedade"},
  {"nr_partido":30, "sg_partido":"NOVO",         "nm_partido":"Novo",                                   "espectro":"centro-direita",  "score":8, "observacoes":"Liberal-conservador — anti-establishment"},
  # DIREITA (score 8-10)
  {"nr_partido":22, "sg_partido":"PL",           "nm_partido":"Partido Liberal",                        "espectro":"direita",         "score":9, "observacoes":"Bolsonaro — maior partido em filiados 2024"},
  {"nr_partido":17, "sg_partido":"PSL",          "nm_partido":"Partido Social Liberal",                 "espectro":"direita",         "score":8, "observacoes":"Incorporado ao Uniao Brasil"},
  {"nr_partido":52, "sg_partido":"PRD",          "nm_partido":"Partido Renovacao Democratica",          "espectro":"direita",         "score":8, "observacoes":"Ex-Patriota/PRP"},
  {"nr_partido":51, "sg_partido":"PATRIOTA",     "nm_partido":"Patriota",                               "espectro":"direita",         "score":9, "observacoes":"Bolsonarismo — fusionado ao PRD"},
  {"nr_partido":28, "sg_partido":"PRB",          "nm_partido":"Partido Republicano Brasileiro",         "espectro":"direita",         "score":8, "observacoes":"Origem IURD — migrou para Republicanos"},
  {"nr_partido":54, "sg_partido":"PPL",          "nm_partido":"Partido da Causa Operaria",              "espectro":"esquerda",        "score":1, "observacoes":"Extrema esquerda trotskista"},
]

r = requests.post(f"{BASE}/rest/v1/partidos_espectro", headers=H, json=partidos)
print(f"INSERT partidos: {r.status_code}")
if r.status_code not in (200, 201):
    print(r.text[:400])

rc = requests.get(f"{BASE}/rest/v1/partidos_espectro?select=count", headers={**H, "Prefer": "count=exact"})
print(f"Total partidos: {rc.headers.get('content-range', '?')}")

# Por espectro
for e in ["esquerda","centro-esquerda","centro","centro-direita","direita"]:
    re = requests.get(f"{BASE}/rest/v1/partidos_espectro?espectro=eq.{e}&select=sg_partido", headers=H)
    siglas = [p["sg_partido"] for p in re.json()]
    print(f"  {e}: {', '.join(siglas)}")
