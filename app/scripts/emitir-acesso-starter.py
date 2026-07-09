#!/usr/bin/env python3
"""
Uso:
  python emitir-acesso-starter.py cliente@email.com

Emite manualmente uma chave de acesso completa para cliente do plano Starter.
Por regra operacional, a chave clara aparece somente no stdout do terminal.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import secrets
import sys
import urllib.error
import urllib.parse
import urllib.request
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from typing import Any

ACCESS_KEY_BYTES = 24
ACCESS_KEY_REDEMPTION_DAYS = 14
ENTITLEMENT_DURATION_DAYS = 90

PRODUCT = "radar_eleitoral"
ROLE = "admin"
PLAN_CODE = "radar_starter_full"
PLAN_NAME = "Radar Starter Full"

WAR_ROOM_LIMITS = {
    "users": 15,
    "campaigns": 2,
    "municipalities": 200,
    "reports": 90,
    "ai_requests": 3000,
    "news_scans": 270,
    "score_recalculations": 2000,
}


def normalize_email(value: str) -> str:
    email = value.strip().lower()
    if not email or "@" not in email:
        raise ValueError("E-mail invalido")
    return email


def iso_utc(moment: datetime) -> str:
    if moment.tzinfo is None:
        moment = moment.replace(tzinfo=timezone.utc)
    return moment.astimezone(timezone.utc).isoformat().replace("+00:00", "Z")


def generate_access_key() -> str:
    return secrets.token_bytes(ACCESS_KEY_BYTES).hex().upper()


def hash_access_key(access_key: str) -> str:
    return hashlib.sha256(access_key.encode("utf-8")).hexdigest()


@dataclass(frozen=True)
class StarterAccessGrant:
    email: str
    access_key: str
    code_hash: str
    issued_at: datetime

    @property
    def access_key_expires_at(self) -> datetime:
        return self.issued_at + timedelta(days=ACCESS_KEY_REDEMPTION_DAYS)

    @property
    def entitlement_starts_at(self) -> datetime:
        return self.issued_at

    @property
    def entitlement_ends_at(self) -> datetime:
        return self.issued_at + timedelta(days=ENTITLEMENT_DURATION_DAYS)

    def access_key_payload(self) -> dict[str, Any]:
        return {
            "code_hash": self.code_hash,
            "email": self.email,
            "product": PRODUCT,
            "role": ROLE,
            "expires_at": iso_utc(self.access_key_expires_at),
        }

    def entitlement_payload(self, access_key_id: str) -> dict[str, Any]:
        return {
            "email": self.email,
            "product": PRODUCT,
            "plan_code": PLAN_CODE,
            "status": "active",
            "access_key_id": access_key_id,
            "starts_at": iso_utc(self.entitlement_starts_at),
            "ends_at": iso_utc(self.entitlement_ends_at),
            "limits": WAR_ROOM_LIMITS,
        }


def build_starter_access_grant(email: str, now: datetime | None = None, access_key: str | None = None) -> StarterAccessGrant:
    normalized_email = normalize_email(email)
    issued_at = now or datetime.now(timezone.utc)
    plaintext_key = access_key or generate_access_key()
    return StarterAccessGrant(
        email=normalized_email,
        access_key=plaintext_key,
        code_hash=hash_access_key(plaintext_key),
        issued_at=issued_at,
    )


def _supabase_env() -> tuple[str, str]:
    base_url = os.environ.get("SUPABASE_URL", "").strip().rstrip("/")
    service_key = (os.environ.get("SB_SECRET_KEY") or os.environ.get("SUPABASE_SERVICE_ROLE_KEY") or "").strip()
    if not base_url or not service_key:
        raise RuntimeError("SUPABASE_URL e SB_SECRET_KEY/SUPABASE_SERVICE_ROLE_KEY sao obrigatorias")
    return base_url, service_key


def _request_json(method: str, url: str, service_key: str, payload: dict[str, Any] | None = None) -> Any:
    data = None if payload is None else json.dumps(payload).encode("utf-8")
    request = urllib.request.Request(
        url,
        data=data,
        method=method,
        headers={
            "apikey": service_key,
            "Authorization": f"Bearer {service_key}",
            "Content-Type": "application/json",
            "Prefer": "return=representation",
        },
    )
    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            raw = response.read().decode("utf-8").strip()
            return json.loads(raw) if raw else []
    except urllib.error.HTTPError as error:
        body = error.read().decode("utf-8", errors="replace").strip()
        raise RuntimeError(body or f"Falha HTTP {error.code}") from error


def _delete_access_key(base_url: str, service_key: str, access_key_id: str) -> None:
    url = f"{base_url}/rest/v1/access_keys?id=eq.{urllib.parse.quote(access_key_id)}"
    request = urllib.request.Request(
        url,
        method="DELETE",
        headers={
            "apikey": service_key,
            "Authorization": f"Bearer {service_key}",
            "Prefer": "return=minimal",
        },
    )
    with urllib.request.urlopen(request, timeout=30):
        return


def emit_starter_access(email: str) -> StarterAccessGrant:
    grant = build_starter_access_grant(email)
    base_url, service_key = _supabase_env()

    access_key_rows = _request_json(
        "POST",
        f"{base_url}/rest/v1/access_keys",
        service_key,
        grant.access_key_payload(),
    )
    if not access_key_rows:
        raise RuntimeError("Falha ao inserir access_keys")
    access_key_row = access_key_rows[0]
    access_key_id = str(access_key_row.get("id") or "")
    if not access_key_id:
        raise RuntimeError("Insercao em access_keys sem id retornado")

    try:
        entitlement_rows = _request_json(
            "POST",
            f"{base_url}/rest/v1/payment_entitlements",
            service_key,
            grant.entitlement_payload(access_key_id),
        )
        if not entitlement_rows:
            raise RuntimeError("Falha ao inserir payment_entitlements")
    except Exception:
        try:
            _delete_access_key(base_url, service_key, access_key_id)
        except Exception as cleanup_error:
            raise RuntimeError(f"Falha ao inserir entitlement e rollback do access_key falhou: {cleanup_error}") from cleanup_error
        raise

    return grant


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        prog="emitir-acesso-starter.py",
        description="Emite manualmente acesso completo para cliente do Starter.",
    )
    parser.add_argument("email", help="E-mail do cliente")
    args = parser.parse_args(argv)

    try:
        grant = emit_starter_access(args.email)
    except Exception as error:
        print(f"ERRO: {error}", file=sys.stderr)
        return 1

    print(grant.access_key)
    print(
        f"OK: acesso emitido para {grant.email} | plano={PLAN_CODE} | "
        f"access_keys.expires_at={iso_utc(grant.access_key_expires_at)} | "
        f"payment_entitlements.ends_at={iso_utc(grant.entitlement_ends_at)}",
        file=sys.stderr,
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
