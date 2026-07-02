"""
Wrapper para rodar a migração completa.
Executa: python run_migration.py
"""
from radar_secrets import RADAR_DB_PASSWORD
import sys
import os

# Adicionar diretório ao path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

# Simular argumentos de linha de comando
sys.argv = [
    "migrate_tse_to_supabase.py",
    "--password", RADAR_DB_PASSWORD
]

# Importar e executar
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "migrate_tse_to_supabase.py")).read())
