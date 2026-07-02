import os
import sys
from dotenv import load_dotenv
from supabase import create_client

load_dotenv(".env")

SUPABASE_URL = os.getenv("VITE_SUPABASE_URL") or "https://oshiovjmopuyrxzborli.supabase.co"
SUPABASE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY") or os.getenv("VITE_SUPABASE_ANON_KEY")

supabase = create_client(SUPABASE_URL, SUPABASE_KEY)

try:
    res = supabase.table("scores_territoriais").select("*").execute()
    print("SCORES TERRITORIAIS ENCONTRADOS:")
    for row in res.data:
        print(f"ID: {row['id']} | Campanha ID: {row['campanha_id']} | Município: {row['cd_municipio']} | Zona: {row.get('nr_zona')} | IOC: {row['ioc']} | IAT: {row['iat']} | CVP: {row['cvp']} | Risco: {row['risco']} | Prioridade: {row['score_prioridade']}")
except Exception as e:
    print(f"Erro: {e}")
