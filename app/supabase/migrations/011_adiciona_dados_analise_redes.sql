-- ============================================
-- MIGRATION 011: Adiciona Campo de Análise Rica
-- ============================================

ALTER TABLE performance_redes_sociais 
ADD COLUMN IF NOT EXISTS dados_analise JSONB DEFAULT '{}';
