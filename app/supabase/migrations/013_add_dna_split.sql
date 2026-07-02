-- ============================================
-- MIGRATION 013: DNA Split (Político x Profissional)
-- ============================================

ALTER TABLE candidato_perfil 
ADD COLUMN IF NOT EXISTS dna_politico JSONB DEFAULT '[]',
ADD COLUMN IF NOT EXISTS dna_profissional JSONB DEFAULT '[]';

COMMENT ON COLUMN candidato_perfil.dna_politico IS 'DNA Político prioritário para pautas e campanhas';
COMMENT ON COLUMN candidato_perfil.dna_profissional IS 'DNA Profissional complementar para credibilidade e origem';
