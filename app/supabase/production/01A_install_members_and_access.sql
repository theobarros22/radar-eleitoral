-- PASSO 01A — MEMBROS E CONTROLE DE ACESSO
BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS campaign_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campanha_id UUID NOT NULL REFERENCES campanhas(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'leitura'
    CHECK (role IN ('admin', 'coordenador', 'juridico', 'marketing', 'trafego', 'equipe_rua', 'leitura', 'partido')),
  nome_exibicao TEXT,
  email TEXT,
  ativo BOOLEAN NOT NULL DEFAULT TRUE,
  convidado_por UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (campanha_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_campaign_members_user ON campaign_members(user_id);
CREATE INDEX IF NOT EXISTS idx_campaign_members_campanha ON campaign_members(campanha_id);

ALTER TABLE campaign_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE campaign_members FORCE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION user_has_campaign_access(p_campanha_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM campanhas
    WHERE id = p_campanha_id AND user_id = auth.uid()
  ) OR EXISTS (
    SELECT 1 FROM campaign_members
    WHERE campanha_id = p_campanha_id
      AND user_id = auth.uid()
      AND ativo = TRUE
  );
$$;

CREATE OR REPLACE FUNCTION user_campaign_role(p_campanha_id UUID)
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT CASE
    WHEN EXISTS (
      SELECT 1 FROM campanhas
      WHERE id = p_campanha_id AND user_id = auth.uid()
    ) THEN 'admin'
    ELSE COALESCE((
      SELECT role FROM campaign_members
      WHERE campanha_id = p_campanha_id
        AND user_id = auth.uid()
        AND ativo = TRUE
      LIMIT 1
    ), 'leitura')
  END;
$$;

DROP POLICY IF EXISTS "campaign_members_read" ON campaign_members;
DROP POLICY IF EXISTS "campaign_members_manage" ON campaign_members;
CREATE POLICY "campaign_members_read" ON campaign_members
  FOR SELECT TO authenticated
  USING (user_has_campaign_access(campanha_id));
CREATE POLICY "campaign_members_manage" ON campaign_members
  FOR ALL TO authenticated
  USING (user_campaign_role(campanha_id) = 'admin')
  WITH CHECK (user_campaign_role(campanha_id) = 'admin');

ALTER TABLE campanhas ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "campaigns_member_read" ON campanhas;
CREATE POLICY "campaigns_member_read" ON campanhas
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM campaign_members
      WHERE campanha_id = campanhas.id
        AND user_id = auth.uid()
        AND ativo = TRUE
    )
  );

COMMIT;

SELECT
  'PASSO 01A INSTALADO' AS status,
  to_regclass('public.campaign_members') AS campaign_members,
  EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'user_has_campaign_access') AS helper_acesso,
  EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'user_campaign_role') AS helper_role;
