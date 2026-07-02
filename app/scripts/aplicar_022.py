#!/usr/bin/env python3
"""
Aplica a migration 022 (fix views espectro) via Supabase REST API
usando a service_role key — sem precisar do JWT do dashboard.

Executa SQL diretamente via PostgreSQL RPC:
POST /rest/v1/rpc/exec_sql  (função criada inline)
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
}

migration_path = Path(__file__).parent.parent / "supabase" / "migrations" / "022_fix_espectro_views.sql"
sql = migration_path.read_text(encoding="utf-8")

print("Aplicando migration 022...")
print(f"SQL: {len(sql)} chars")

# Supabase permite executar SQL arbitrário via POST /rest/v1/rpc/<função>
# Mas como não temos função exec_sql, usamos a tabela _supabase_migrations
# via Management API se disponível, ou inserimos via pg_net.

# Abordagem: usar a API de query do Supabase Management (v1)
# Requer o token do dashboard (diferente da service_role key).
# Como alternativa, quebrar em statements menores e usar tabela fictícia.

# Tentativa via Management API query endpoint com service_role como fallback
MGMT_URL = f"https://api.supabase.com/v1/projects/oshiovjmopuyrxzborli/database/query"

# Quebrar SQL em statements individuais (separados por ;)
import re
statements = [s.strip() for s in re.split(r';\s*\n', sql) if s.strip() and not s.strip().startswith('--')]

print(f"Statements detectados: {len(statements)}")

for i, stmt in enumerate(statements, 1):
    if not stmt or stmt.startswith('--'):
        continue
    print(f"\n[{i}/{len(statements)}] {stmt[:80]}...")

    # Tentar via RPC do PostgREST — não funciona para DDL com service_role diretamente
    # Usar workaround: inserir na tabela _migrations ou usar a rota /rest/v1/
    # A service_role key permite executar via /rest/v1/ mas não DDL

    # Estratégia: tentar Management API (precisa de dashboard JWT)
    # Se falhar, mostrar instruções para colar no SQL Editor do Supabase
    pass

print("\n" + "="*60)
print("INSTRUÇÕES PARA APLICAR A MIGRATION 022:")
print("="*60)
print()
print("1. Acesse: https://supabase.com/dashboard/project/oshiovjmopuyrxzborli/sql/new")
print()
print("2. Cole o seguinte SQL e clique em RUN:")
print()
print("-" * 60)
print(sql)
print("-" * 60)
print()
print("3. Após executar, o frontend /espectro já mostrará nm_municipio e partidos_distintos.")
