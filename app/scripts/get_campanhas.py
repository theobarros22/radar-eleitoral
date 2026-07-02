import os
import sys
from dotenv import load_dotenv
from supabase import create_client

load_dotenv(".env")

SUPABASE_URL = os.getenv("VITE_SUPABASE_URL") or "https://oshiovjmopuyrxzborli.supabase.co"
SUPABASE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY") or os.getenv("VITE_SUPABASE_ANON_KEY")

supabase = create_client(SUPABASE_URL, SUPABASE_KEY)

try:
    res = supabase.table("campanhas").select("*").execute()
    print("CAMPANHAS ENCONTRADAS:")
    for row in res.data:
        print(f"ID: {row['id']} | Nome: {row['nome_candidato']} | Status: {row['status']} | UF: {row['sg_uf']} | Partido: {row['sg_partido']} | Criado em: {row['created_at']}")
except Exception as e:
    print(f"Erro: {e}")
