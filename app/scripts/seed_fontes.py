#!/usr/bin/env python3
from radar_secrets import SUPABASE_SERVICE_ROLE_KEY
import requests, sys
sys.stdout.reconfigure(encoding='utf-8')

BASE = "https://oshiovjmopuyrxzborli.supabase.co"
KEY  = SUPABASE_SERVICE_ROLE_KEY
H = {
    "apikey": KEY,
    "Authorization": f"Bearer {KEY}",
    "Content-Type": "application/json",
    "Prefer": "return=representation,resolution=ignore-duplicates"
}

fontes = [
  {"sg_uf":"PR","tipo":"jornal","nome":"Gazeta do Povo","url":"https://www.gazetadopovo.com.br","rss_url":"https://www.gazetadopovo.com.br/feeds/politica/","tags":["politica","curitiba","estadual"],"relevancia":10,"observacoes":"Principal jornal do PR"},
  {"sg_uf":"PR","tipo":"portal","nome":"Bem Parana","url":"https://www.bemparana.com.br","tags":["politica","geral","pr"],"relevancia":8},
  {"sg_uf":"PR","tipo":"portal","nome":"RPC Noticias","url":"https://g1.globo.com/pr/","rss_url":"https://g1.globo.com/rss/g1/pr/","tags":["politica","globo","pr"],"relevancia":9,"observacoes":"Afiliada Globo PR"},
  {"sg_uf":"PR","tipo":"jornal","nome":"Folha de Londrina","url":"https://www.folhadelondrina.com.br","rss_url":"https://www.folhadelondrina.com.br/feed.xml","tags":["politica","londrina","norte-pr"],"relevancia":8},
  {"sg_uf":"PR","tipo":"portal","nome":"Parana Portal","url":"https://paranaportal.uol.com.br","rss_url":"https://paranaportal.uol.com.br/feed/","tags":["politica","pr","uol"],"relevancia":7},
  {"sg_uf":"PR","tipo":"portal","nome":"Tribuna PR","url":"https://www.tribunapr.com.br","rss_url":"https://www.tribunapr.com.br/feed/","tags":["politica","curitiba"],"relevancia":7},
  {"sg_uf":"PR","tipo":"portal","nome":"O Estado do Parana","url":"https://www.oestadodoparana.com.br","rss_url":"https://www.oestadodoparana.com.br/feed/","tags":["politica","pr"],"relevancia":7},
  {"sg_uf":"PR","tipo":"portal","nome":"CGN Cascavel","url":"https://cgn.inf.br","rss_url":"https://cgn.inf.br/feed/","tags":["politica","cascavel","oeste-pr"],"relevancia":7},
  {"sg_uf":"PR","tipo":"portal","nome":"Diario dos Campos PG","url":"https://www.diariodoscampos.com.br","tags":["politica","ponta-grossa","campos-gerais"],"relevancia":7},
  {"sg_uf":"PR","tipo":"portal","nome":"O Diario de Maringa","url":"https://www.odiario.com","rss_url":"https://www.odiario.com/rss/","tags":["politica","maringa","noroeste-pr"],"relevancia":8},
  {"sg_uf":"PR","tipo":"portal","nome":"Folha de Foz","url":"https://www.folhaoeste.com.br","tags":["politica","foz-do-iguacu","oeste-pr"],"relevancia":7},
  {"sg_uf":"PR","tipo":"portal","nome":"A Tribuna de Paranagua","url":"https://www.atribunapr.com.br","tags":["politica","paranagua","litoral-pr"],"relevancia":9,"observacoes":"Principal veiculo do litoral PR"},
  {"sg_uf":"PR","tipo":"portal","nome":"Correio do Litoral","url":"https://www.correiodolitoral.com","tags":["paranagua","litoral-pr"],"relevancia":8},
  {"sg_uf":"PR","tipo":"portal","nome":"SJP Noticias","url":"https://www.sjpnoticias.com.br","tags":["sao-jose-dos-pinhais","regiao-metropolitana"],"relevancia":8},
  {"sg_uf":"PR","tipo":"oficial","nome":"TRE-PR","url":"https://www.tre-pr.jus.br","tags":["eleitoral","oficial","tre"],"relevancia":10,"observacoes":"Tribunal Regional Eleitoral do Parana"},
  {"sg_uf":"PR","tipo":"oficial","nome":"ALEP Assembleia Legislativa PR","url":"https://www.alep.pr.gov.br","tags":["legislativo","estadual","pr"],"relevancia":9},
  {"sg_uf":"PR","tipo":"oficial","nome":"Governo do Parana","url":"https://www.aen.pr.gov.br","rss_url":"https://www.aen.pr.gov.br/rss/","tags":["executivo","estadual","pr"],"relevancia":9},
  {"sg_uf":"PR","tipo":"oficial","nome":"Prefeitura de Curitiba","url":"https://www.curitiba.pr.gov.br","tags":["municipal","curitiba","executivo"],"relevancia":8},
  {"sg_uf":"PR","tipo":"oficial","nome":"Prefeitura de Paranagua","url":"https://www.paranagua.pr.gov.br","tags":["municipal","paranagua","executivo"],"relevancia":8},
  {"sg_uf":"PR","tipo":"oficial","nome":"Prefeitura de Sao Jose dos Pinhais","url":"https://www.sjp.pr.gov.br","tags":["municipal","sao-jose-dos-pinhais","executivo"],"relevancia":8},
  {"sg_uf":"PR","tipo":"oficial","nome":"Camara Municipal Curitiba","url":"https://www.cmc.pr.gov.br","tags":["municipal","curitiba","legislativo"],"relevancia":8},
  {"sg_uf":"BR","tipo":"jornal","nome":"G1 Politica","url":"https://g1.globo.com/politica/","rss_url":"https://g1.globo.com/rss/g1/politica/","tags":["nacional","politica","globo"],"relevancia":10},
  {"sg_uf":"BR","tipo":"jornal","nome":"Folha de SP Poder","url":"https://www1.folha.uol.com.br","rss_url":"https://feeds.folha.uol.com.br/poder/rss091.xml","tags":["nacional","politica","eleicoes"],"relevancia":9},
  {"sg_uf":"BR","tipo":"portal","nome":"CNN Brasil Politica","url":"https://www.cnnbrasil.com.br/politica/","tags":["nacional","politica"],"relevancia":9},
  {"sg_uf":"BR","tipo":"jornal","nome":"UOL Eleicoes","url":"https://eleicoes.uol.com.br","tags":["nacional","eleicoes"],"relevancia":9},
  {"sg_uf":"PR","tipo":"facebook_group","nome":"Politica Parana Noticias","tags":["politica","pr","facebook"],"relevancia":8},
  {"sg_uf":"PR","tipo":"facebook_group","nome":"Eleicoes Curitiba 2026","tags":["eleicoes","curitiba","facebook"],"relevancia":9},
  {"sg_uf":"PR","tipo":"facebook_group","nome":"Fatos e Denuncias Curitiba","tags":["denuncia","curitiba","facebook"],"relevancia":8},
  {"sg_uf":"PR","tipo":"facebook_group","nome":"Parana Politico","tags":["politica","pr","facebook"],"relevancia":7},
  {"sg_uf":"PR","tipo":"facebook_group","nome":"Vereadores de Curitiba","tags":["vereadores","curitiba","facebook"],"relevancia":8},
  {"sg_uf":"PR","tipo":"facebook_group","nome":"Paranagua em Pauta","tags":["politica","paranagua","facebook"],"relevancia":9,"observacoes":"Grupo politico de Paranagua"},
  {"sg_uf":"PR","tipo":"facebook_group","nome":"SJP em Debate","tags":["politica","sao-jose-dos-pinhais","facebook"],"relevancia":8},
  {"sg_uf":"PR","tipo":"facebook_group","nome":"Londrina Politica","tags":["politica","londrina","facebook"],"relevancia":7},
  {"sg_uf":"PR","tipo":"facebook_group","nome":"Maringa em Debate","tags":["politica","maringa","facebook"],"relevancia":7},
  {"sg_uf":"PR","tipo":"facebook_group","nome":"Cascavel Noticias","tags":["politica","cascavel","facebook"],"relevancia":6},
  {"sg_uf":"PR","tipo":"facebook_profile","nome":"Perfil Observador Radar Eleitoral","tags":["monitoramento","facebook","observador"],"relevancia":10,"observacoes":"Perfil unico membro de todos os grupos. Varredura periodica de posts publicos."},
]

# Uniformizar chaves — todos devem ter as mesmas
all_keys = {"sg_uf","tipo","nome","url","rss_url","tags","relevancia","observacoes","facebook_group_id","facebook_page_id"}
fontes_norm = [{k: f.get(k) for k in all_keys} for f in fontes]

r = requests.post(f"{BASE}/rest/v1/fontes_monitoramento", headers=H, json=fontes_norm)
print(f"INSERT: {r.status_code}")
if r.status_code not in (200, 201):
    print(r.text[:500])
else:
    inserted = r.json()
    print(f"Inseridas: {len(inserted)} fontes")

# Verificar contagem
rc = requests.get(f"{BASE}/rest/v1/fontes_monitoramento?select=count", headers={**H, "Prefer": "count=exact"})
print(f"Total no banco: {rc.headers.get('content-range', '?')}")
