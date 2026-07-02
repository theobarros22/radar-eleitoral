import os
import sys
from dotenv import load_dotenv
from supabase import create_client

# Correct path to the .env file in app/
load_dotenv("app/.env")

SUPABASE_URL = os.getenv("VITE_SUPABASE_URL") or "https://oshiovjmopuyrxzborli.supabase.co"
SUPABASE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY") or os.getenv("VITE_SUPABASE_ANON_KEY")

if not SUPABASE_KEY:
    print("ERRO: SUPABASE_KEY não encontrada no arquivo app/.env")
    sys.exit(1)

supabase = create_client(SUPABASE_URL, SUPABASE_KEY)

try:
    res = supabase.table("relatorios").select("*").limit(1).execute()
    print("SUCCESS: Relatorios select returned:", res.data)
except Exception as e:
    print("ERROR:", e)
