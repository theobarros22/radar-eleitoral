-- ============================================
-- MIGRATION 005: RLS (Row Level Security)
-- Multi-tenant isolation via campanha_id
-- ============================================

-- Ativar RLS
ALTER TABLE campanhas ENABLE ROW LEVEL SECURITY;
ALTER TABLE candidato_perfil ENABLE ROW LEVEL SECURITY;
ALTER TABLE campanha_territorios ENABLE ROW LEVEL SECURITY;
ALTER TABLE scores_territoriais ENABLE ROW LEVEL SECURITY;
ALTER TABLE recomendacoes ENABLE ROW LEVEL SECURITY;
ALTER TABLE relatorios ENABLE ROW LEVEL SECURITY;

-- Campanhas: user só vê as suas
CREATE POLICY "campanhas_own" ON campanhas
    FOR ALL USING (auth.uid() = user_id);

-- Perfil: via campanha
CREATE POLICY "perfil_via_campanha" ON candidato_perfil
    FOR ALL USING (
        EXISTS (SELECT 1 FROM campanhas c WHERE c.id = campanha_id AND c.user_id = auth.uid())
    );

-- Territórios: via campanha
CREATE POLICY "terr_via_campanha" ON campanha_territorios
    FOR ALL USING (
        EXISTS (SELECT 1 FROM campanhas c WHERE c.id = campanha_id AND c.user_id = auth.uid())
    );

-- Scores: via campanha
CREATE POLICY "scores_via_campanha" ON scores_territoriais
    FOR ALL USING (
        EXISTS (SELECT 1 FROM campanhas c WHERE c.id = campanha_id AND c.user_id = auth.uid())
    );

-- Recomendações: via campanha
CREATE POLICY "recom_via_campanha" ON recomendacoes
    FOR ALL USING (
        EXISTS (SELECT 1 FROM campanhas c WHERE c.id = campanha_id AND c.user_id = auth.uid())
    );

-- Relatórios: via campanha
CREATE POLICY "relat_via_campanha" ON relatorios
    FOR ALL USING (
        EXISTS (SELECT 1 FROM campanhas c WHERE c.id = campanha_id AND c.user_id = auth.uid())
    );

-- Tabelas TSE: leitura pública (dados do TSE são públicos)
-- Não ativar RLS nessas tabelas para manter acesso rápido
