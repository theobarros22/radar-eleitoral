-- PASSO 04 - ENDURECIMENTO DO PORTAL DE ACESSO
BEGIN;

ALTER TABLE access_keys
  ADD COLUMN IF NOT EXISTS campaign_id UUID REFERENCES campanhas(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'leitura';

ALTER TABLE access_keys DROP CONSTRAINT IF EXISTS access_keys_role_check;
ALTER TABLE access_keys ADD CONSTRAINT access_keys_role_check
  CHECK (role IN ('admin', 'coordenador', 'juridico', 'marketing', 'trafego', 'equipe_rua', 'leitura', 'partido'));

CREATE INDEX IF NOT EXISTS idx_access_keys_campaign ON access_keys(campaign_id, expires_at)
  WHERE used_at IS NULL;

COMMIT;

SELECT
  'PASSO 04 INSTALADO' AS status,
  EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'access_keys' AND column_name = 'campaign_id'
  ) AS campaign_id_ok,
  EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'access_keys' AND column_name = 'role'
  ) AS role_ok;
