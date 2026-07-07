"""Carrega segredos do Radar Eleitoral sem hardcode no repositorio.

Ordem de busca: variavel de ambiente > D:\\PROJETO RADAR ELEITORAL\\.secrets\\radar.env
Uso: from radar_secrets import RADAR_DB_PASSWORD, SUPABASE_SERVICE_ROLE_KEY
"""
import os
import sys

# P0.3 - Blinda contra o disco intermitente e permite configuração dinâmica
RADAR_BASE = os.environ.get("RADAR_BASE", r"D:\PROJETO RADAR ELEITORAL")

if not os.path.exists(RADAR_BASE):
    print(f"ERRO CRITICO: Disco ou pasta base nao encontrada: {RADAR_BASE}")
    print("O disco pode estar desmontado. Conecte o disco e tente novamente.")
    sys.exit(1)

SECRETS_FILE = os.path.join(RADAR_BASE, ".secrets", "radar.env")

_file_values = {}
if os.path.exists(SECRETS_FILE):
    with open(SECRETS_FILE, encoding="utf-8-sig") as fh:
        for line in fh:
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            name, _, value = line.partition("=")
            _file_values[name.strip()] = value.strip().strip('"').strip("'")


def _get(name):
    value = os.environ.get(name) or _file_values.get(name)
    if not value:
        raise RuntimeError(
            f"Segredo '{name}' nao encontrado. Defina a variavel de ambiente "
            f"ou adicione em {SECRETS_FILE}"
        )
    return value


def __getattr__(name):  # PEP 562: resolve segredos sob demanda
    if name.isupper():
        return _get(name)
    raise AttributeError(name)
