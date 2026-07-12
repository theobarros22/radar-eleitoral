from __future__ import annotations

import importlib.util
import pathlib
import re
import sys
import unittest
from datetime import datetime, timezone
from unittest import mock


MODULE_PATH = pathlib.Path(__file__).resolve().parents[1] / "scripts" / "emitir-acesso-starter.py"
SPEC = importlib.util.spec_from_file_location("emitir_acesso_starter", MODULE_PATH)
assert SPEC and SPEC.loader
module = importlib.util.module_from_spec(SPEC)
sys.modules[SPEC.name] = module
SPEC.loader.exec_module(module)


class StarterAccessScriptTest(unittest.TestCase):
    def test_generate_access_key_is_strong_and_upper_hex(self) -> None:
        with mock.patch.object(module.secrets, "token_bytes", return_value=b"\x01" * 24):
            key = module.generate_access_key()

        self.assertEqual(key, "01" * 24)
        self.assertEqual(len(key), 48)
        self.assertTrue(re.fullmatch(r"[0-9A-F]{48}", key))

    def test_hash_access_key_uses_sha256(self) -> None:
        digest = module.hash_access_key("RADAR-TESTE")
        self.assertEqual(
            digest,
            "daddb8159345fd7803670f32a1b5fc102a1707b8889a064b2b9731a3a59ca407",
        )

    def test_build_starter_access_grant_uses_manual_plan_shape(self) -> None:
        now = datetime(2026, 7, 9, 12, 0, tzinfo=timezone.utc)
        with mock.patch.object(module, "generate_access_key", return_value="AB" * 24):
            grant = module.build_starter_access_grant("Cliente@Exemplo.Com", now=now)

        self.assertEqual(grant.email, "cliente@exemplo.com")
        self.assertEqual(grant.access_key, "AB" * 24)
        self.assertEqual(grant.code_hash, module.hash_access_key("AB" * 24))

        access_payload = grant.access_key_payload()
        entitlement_payload = grant.entitlement_payload("uuid-access-key")

        self.assertEqual(access_payload["product"], "radar_eleitoral")
        self.assertEqual(access_payload["role"], "admin")
        self.assertNotIn("campaign_id", access_payload)
        self.assertEqual(entitlement_payload["plan_code"], "radar_starter_full")
        self.assertEqual(entitlement_payload["status"], "active")
        self.assertEqual(entitlement_payload["limits"], module.WAR_ROOM_LIMITS)
        self.assertEqual(access_payload["expires_at"], "2026-07-23T12:00:00Z")
        self.assertEqual(entitlement_payload["starts_at"], "2026-07-09T12:00:00Z")
        self.assertEqual(entitlement_payload["ends_at"], "2026-10-07T12:00:00Z")


if __name__ == "__main__":
    unittest.main()
