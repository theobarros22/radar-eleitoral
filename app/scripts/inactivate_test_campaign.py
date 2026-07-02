import os
import sys
from dotenv import load_dotenv
from supabase import create_client

load_dotenv(".env")

SUPABASE_URL = os.getenv("VITE_SUPABASE_URL") or "https://oshiovjmopuyrxzborli.supabase.co"
SUPABASE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY") or os.getenv("VITE_SUPABASE_ANON_KEY")

supabase = create_client(SUPABASE_URL, SUPABASE_KEY)

try:
    # Atualiza o status do Candidato Teste para 'inativa'
    res = supabase.table("campanhas").update({"status": "inativa"}).eq("id", "c0000000-0000-0000-0000-000000000001").execute()
    print("Sucesso ao inativar campanha de teste:")
    print(res.data)
except Exception as e:
    print(f"Erro: {e}")
