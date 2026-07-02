import os
import sys
from dotenv import load_dotenv
from supabase import create_client

# Carregar dotenv da pasta anterior ou da atual
load_dotenv("../.env")
load_dotenv(".env")

SUPABASE_URL = os.getenv("VITE_SUPABASE_URL") or "https://oshiovjmopuyrxzborli.supabase.co"
SUPABASE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY") or os.getenv("VITE_SUPABASE_ANON_KEY")

if not SUPABASE_KEY:
    print("ERRO: SUPABASE_KEY não encontrada no arquivo .env")
    sys.exit(1)

print(f"Conectando ao Supabase em: {SUPABASE_URL}")
supabase = create_client(SUPABASE_URL, SUPABASE_KEY)

tables = [
    "campanhas",
    "tse_locais_votacao",
    "scores_territoriais",
    "inteligencia_territorial",
    "tse_candidatos",
    "tse_votacao_secao",
    "tse_perfil_eleitorado"
]

for table in tables:
    try:
        # Tenta contar as linhas ou buscar 1 registro
        res = supabase.table(table).select("*", count="exact").limit(1).execute()
        count = res.count if hasattr(res, "count") else "desconhecido"
        print(f"SUCCESS: Tabela '{table}': Conectada. Registros no banco: {count}")
    except Exception as e:
        print(f"ERROR: Tabela '{table}': Falha ou nao existe. Erro: {e}")
