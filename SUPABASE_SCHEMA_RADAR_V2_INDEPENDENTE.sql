-- ============================================================
-- RADAR ELEITORAL V2.0 — SEPARAÇÃO POR PRODUTO
-- Executar APÓS SUPABASE_SCHEMA_RADAR.sql
-- Garante isolamento Radar ↔ Sinal Verde no mesmo Supabase
-- Data: 2026-06-14
-- ============================================================

-- ============================================
-- 1. SEPARAÇÃO POR PRODUTO
-- Campo product em campanhas isola Radar do Sinal Verde
-- ============================================

CREATE TYPE product_type AS ENUM ('radar_eleitoral', 'sinal_verde');

ALTER TABLE campanhas ADD COLUMN IF NOT EXISTS product product_type DEFAULT 'radar_eleitoral';

-- Índice para queries filtradas por produto
CREATE INDEX IF NOT EXISTS idx_campanhas_product ON campanhas(product);

-- Campanhas existentes sem product definido → radar_eleitoral
UPDATE campanhas SET product = 'radar_eleitoral' WHERE product IS NULL;

-- ============================================
-- 2. ONBOARDING RESPOSTAS
-- Armazena respostas do fluxo de onboarding
-- Cada campanha tem seu set de respostas
-- ============================================

CREATE TABLE IF NOT EXISTS onboarding_respostas (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campanha_id UUID NOT NULL REFERENCES campanhas(id) ON DELETE CASCADE,
    etapa VARCHAR(50) NOT NULL,
    pergunta VARCHAR(500) NOT NULL,
    resposta JSONB NOT NULL DEFAULT '{}',
    ordem INT DEFAULT 0,
    completo BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(campanha_id, etapa)
);
CREATE INDEX IF NOT EXISTS idx_onb_campanha ON onboarding_respostas(campanha_id);

-- Trigger updated_at
CREATE TRIGGER trg_onb_updated BEFORE UPDATE ON onboarding_respostas
    FOR EACH ROW EXECUTE FUNCTION update_atualizado_em();

-- RLS
ALTER TABLE onboarding_respostas ENABLE ROW LEVEL SECURITY;

-- ============================================
-- 3. ORGANIZATION SUPPORT (futuro multi-tenant enterprise)
-- Preparação para quando partidos/agências gerenciarem múltiplas campanhas
-- ============================================

ALTER TABLE campanhas ADD COLUMN IF NOT EXISTS organization_id UUID;
ALTER TABLE campanhas ADD COLUMN IF NOT EXISTS organization_name VARCHAR(200);

CREATE INDEX IF NOT EXISTS idx_campanhas_org ON campanhas(organization_id) WHERE organization_id IS NOT NULL;

-- ============================================
-- 4. PRODUCT FILTER FUNCTION
-- Helper para garantir que queries filtrem por produto
-- ============================================

CREATE OR REPLACE FUNCTION get_campaign_product(p_campanha_id UUID)
RETURNS product_type AS $$
DECLARE
    v_product product_type;
BEGIN
    SELECT product INTO v_product FROM campanhas WHERE id = p_campanha_id;
    RETURN COALESCE(v_product, 'radar_eleitoral');
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- Verifica se campanha pertence ao produto especificado
CREATE OR REPLACE FUNCTION assert_campaign_product(p_campanha_id UUID, p_product product_type)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM campanhas
        WHERE id = p_campanha_id
        AND product = p_product
    );
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- ============================================
-- 5. VIEW: Campanhas do Radar (atalho seguro)
-- ============================================

CREATE OR REPLACE VIEW v_campanhas_radar AS
SELECT * FROM campanhas WHERE product = 'radar_eleitoral';

CREATE OR REPLACE VIEW v_campanhas_sinal_verde AS
SELECT * FROM campanhas WHERE product = 'sinal_verde';

-- ============================================
-- FIM — V2.0 Separação por Produto
-- ============================================
