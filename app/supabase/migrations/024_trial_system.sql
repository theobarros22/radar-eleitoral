-- Migration 024: Sistema de Trial / Planos
-- ADM: acesso total | trial: 7 dias parcial | basic/pro: acesso total

ALTER TABLE campanhas
  ADD COLUMN IF NOT EXISTS plano        TEXT NOT NULL DEFAULT 'trial'
    CHECK (plano IN ('trial','basic','pro')),
  ADD COLUMN IF NOT EXISTS trial_inicio TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS trial_fim    TIMESTAMPTZ;

-- Campanhas existentes: promover para 'pro' (não são trials)
UPDATE campanhas SET plano = 'pro' WHERE plano = 'trial';

-- View utilitária: status do plano
CREATE OR REPLACE VIEW vw_campanhas_plano AS
SELECT
  id,
  nome_candidato,
  cargo,
  sg_uf,
  sg_partido,
  status,
  plano,
  trial_inicio,
  trial_fim,
  CASE
    WHEN plano != 'trial'              THEN false
    WHEN trial_fim IS NULL             THEN false
    WHEN NOW() > trial_fim             THEN true
    ELSE false
  END AS trial_expirado,
  CASE
    WHEN plano = 'trial' AND trial_fim IS NOT NULL
    THEN GREATEST(0, EXTRACT(EPOCH FROM (trial_fim - NOW())) / 86400)::int
    ELSE NULL
  END AS dias_restantes
FROM campanhas;

NOTIFY pgrst, 'reload schema';
