-- ============================================
-- MIGRATION 007: Correções para Varredura de Notícias
-- ============================================

-- Criar índice único de URL por campanha para permitir upsert
CREATE UNIQUE INDEX IF NOT EXISTS idx_intel_url_unica 
ON inteligencia_territorial(campanha_id, url_fonte) 
WHERE url_fonte IS NOT NULL;

-- Adicionar colunas opcionais na tabela de campanhas
ALTER TABLE campanhas ADD COLUMN IF NOT EXISTS municipio VARCHAR(200);
ALTER TABLE campanhas ADD COLUMN IF NOT EXISTS nm_municipio VARCHAR(200);
