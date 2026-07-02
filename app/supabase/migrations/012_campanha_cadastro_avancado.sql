-- ============================================
-- MIGRATION 012: Cadastro Avançado de Campanhas
-- ============================================

ALTER TABLE campanhas 
ADD COLUMN IF NOT EXISTS nm_municipio VARCHAR(200),
ADD COLUMN IF NOT EXISTS url_foto TEXT,
ADD COLUMN IF NOT EXISTS links_redes JSONB DEFAULT '{}';
