-- ============================================
-- MIGRATION 010: Performance de Redes Sociais
-- ============================================

CREATE TABLE IF NOT EXISTS performance_redes_sociais (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campanha_id UUID NOT NULL REFERENCES campanhas(id) ON DELETE CASCADE,
    plataforma VARCHAR(20) NOT NULL, -- 'instagram', 'tiktok', 'youtube'
    seguidores INT DEFAULT 0,
    alcance INT DEFAULT 0,
    engajamento DECIMAL(5,2) DEFAULT 0,
    distribuicao_idade JSONB DEFAULT '{}', -- ex: {"18-24": 20, "25-34": 50...}
    relatorio_postagens JSONB DEFAULT '[]', -- lista de posts [{titulo, url, curtidas, comentarios, sentimento}]
    coletado_em TIMESTAMPTZ DEFAULT NOW(),
    atualizado_em TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_redes_camp ON performance_redes_sociais(campanha_id, plataforma, coletado_em DESC);
