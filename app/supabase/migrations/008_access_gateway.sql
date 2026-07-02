-- Portal de acesso do Radar Eleitoral.
-- Chaves são armazenadas somente como SHA-256 e possuem uso único.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS access_keys (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code_hash TEXT NOT NULL UNIQUE,
  email TEXT,
  product TEXT NOT NULL DEFAULT 'radar_eleitoral',
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '7 days'),
  used_at TIMESTAMPTZ,
  used_by UUID REFERENCES auth.users(id),
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_access_keys_valid
  ON access_keys(code_hash, expires_at)
  WHERE used_at IS NULL;

CREATE TABLE IF NOT EXISTS access_activation_attempts (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ip TEXT,
  email TEXT,
  success BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_activation_attempts_ip
  ON access_activation_attempts(ip, created_at DESC);

ALTER TABLE access_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE access_keys FORCE ROW LEVEL SECURITY;
ALTER TABLE access_activation_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE access_activation_attempts FORCE ROW LEVEL SECURITY;

REVOKE ALL ON access_keys, access_activation_attempts FROM anon, authenticated;

-- Exemplo para gerar uma chave manualmente:
-- 1. Gere um código aleatório fora do banco.
-- 2. Salve apenas o hash:
-- INSERT INTO access_keys (code_hash, email)
-- VALUES (encode(digest('CODIGO-SECRETO-GERADO', 'sha256'), 'hex'), 'cliente@email.com');
