import os
import sys
from dotenv import load_dotenv
from supabase import create_client

load_dotenv(".env")

SUPABASE_URL = os.getenv("VITE_SUPABASE_URL") or "https://oshiovjmopuyrxzborli.supabase.co"
SUPABASE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY") or os.getenv("VITE_SUPABASE_ANON_KEY")

supabase = create_client(SUPABASE_URL, SUPABASE_KEY)

try:
    res = supabase.table("candidato_perfil").select("*").execute()
    print("PERFIS DE CANDIDATO ENCONTRADOS:")
    for row in res.data:
        print(row)
except Exception as e:
    print(f"Erro: {e}")
