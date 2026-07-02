import os
import sys
from dotenv import load_dotenv
from supabase import create_client

load_dotenv(".env")

SUPABASE_URL = os.getenv("VITE_SUPABASE_URL") or "https://oshiovjmopuyrxzborli.supabase.co"
SUPABASE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY") or os.getenv("VITE_SUPABASE_ANON_KEY")

supabase = create_client(SUPABASE_URL, SUPABASE_KEY)
try:
    res = supabase.table("campanhas").select("*").limit(1).execute()
    print("Columns in campanhas:")
    if res.data:
        print(res.data[0].keys())
    else:
        print("No campaigns found")
except Exception as e:
    print(f"Error: {e}")
