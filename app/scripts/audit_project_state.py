"""Auditoria read-only do estado do Supabase do Radar Eleitoral.

Nao imprime credenciais nem registros pessoais. Usa o .env local de scripts.
"""

from __future__ import annotations

import json
import os
from pathlib import Path

import requests
ENV_PATH = Path(__file__).with_name(".env")


def read_env(path: Path) -> dict[str, str]:
    values: dict[str, str] = {}
    raw = path.read_bytes()
    for encoding in ("utf-8-sig", "utf-16", "latin-1"):
        try:
            text = raw.decode(encoding)
            break
        except UnicodeDecodeError:
            continue
    else:
        raise RuntimeError("Nao foi possivel ler o arquivo de ambiente")
    for line in text.splitlines():
        clean = line.strip()
        if not clean or clean.startswith("#") or "=" not in clean:
            continue
        key, value = clean.split("=", 1)
        values[key.strip()] = value.strip().strip('"').strip("'")
    return values


file_env = read_env(ENV_PATH)

BASE_URL = (os.getenv("SUPABASE_URL") or file_env["SUPABASE_URL"]).rstrip("/")
SERVICE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY") or file_env["SUPABASE_SERVICE_ROLE_KEY"]
HEADERS = {
    "apikey": SERVICE_KEY,
    "Authorization": f"Bearer {SERVICE_KEY}",
}


def probe(name: str, query: str = "select=id&limit=1", count: bool = False) -> dict:
    headers = dict(HEADERS)
    if count:
        headers["Prefer"] = "count=exact"
    response = requests.get(
        f"{BASE_URL}/rest/v1/{name}?{query}",
        headers=headers,
        timeout=30,
    )
    result = {"available": response.ok, "status": response.status_code}
    if count and response.ok:
        content_range = response.headers.get("content-range", "")
        result["count"] = content_range.split("/")[-1] if "/" in content_range else None
    if not response.ok:
        try:
            error = response.json()
            result["error_code"] = error.get("code")
            result["message"] = error.get("message")
        except ValueError:
            result["message"] = "Resposta nao JSON"
    return result


checks = {
    "tse_votacao_secao": probe("tse_votacao_secao", "select=id&limit=1", count=True),
    "cargo_columns": probe(
        "tse_votacao_secao",
        "select=cd_cargo,ds_cargo,status_cargo,sq_candidato&limit=1",
    ),
    "cargo_validado": probe(
        "tse_votacao_secao",
        "select=id&status_cargo=eq.validado&limit=1",
        count=True,
    ),
    "cargo_desconhecido": probe(
        "tse_votacao_secao",
        "select=id&status_cargo=eq.cargo_desconhecido&limit=1",
        count=True,
    ),
    "etl_runs": probe("etl_runs", "select=id&limit=1", count=True),
    "modelos_score": probe("modelos_score"),
    "score_execucoes": probe("score_execucoes"),
    "backtest_execucoes": probe("backtest_execucoes"),
    "plan_catalog": probe("plan_catalog", "select=code&limit=1", count=True),
    "payment_orders": probe("payment_orders", "select=id&limit=1", count=True),
    "tse_perfil_zona": probe("tse_perfil_zona", "select=id&limit=1", count=True),
    "vw_diretor_territorial_eleitoral": probe(
        "vw_diretor_territorial_eleitoral",
        "select=municipio_id&limit=1",
    ),
}

print(json.dumps(checks, ensure_ascii=True, indent=2))
