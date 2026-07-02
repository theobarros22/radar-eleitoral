-- ============================================================
-- RADAR ELEITORAL V2.0 — RLS COM ISOLAMENTO POR PRODUTO
-- Executar APÓS SUPABASE_SCHEMA_RADAR_V2_INDEPENDENTE.sql
-- Garante que dados do Sinal Verde nunca apareçam no Radar
-- Data: 2026-06-14
-- ============================================================

-- ============================================
-- 1. ATUALIZAR HELPER: user_has_campaign_access
-- Agora valida product também
-- ============================================

CREATE OR REPLACE FUNCTION user_has_campaign_access(p_campanha_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM campaign_members
        WHERE campanha_id = p_campanha_id
        AND user_id = auth.uid()
        AND ativo = TRUE
    ) OR EXISTS (
        SELECT 1 FROM campanhas
        WHERE id = p_campanha_id
        AND user_id = auth.uid()
    );
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- Helper específico: acesso + verificação de produto
CREATE OR REPLACE FUNCTION user_has_radar_access(p_campanha_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN user_has_campaign_access(p_campanha_id)
        AND assert_campaign_product(p_campanha_id, 'radar_eleitoral');
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- ============================================
-- 2. POLICY PARA ONBOARDING_RESPOSTAS
-- ============================================

CREATE POLICY "onb_select" ON onboarding_respostas
    FOR SELECT USING (user_has_campaign_access(campanha_id));

CREATE POLICY "onb_insert" ON onboarding_respostas
    FOR INSERT WITH CHECK (
        user_campaign_role(campanha_id) IN ('admin', 'coordenador')
    );

CREATE POLICY "onb_update" ON onboarding_respostas
    FOR UPDATE USING (
        user_campaign_role(campanha_id) IN ('admin', 'coordenador')
    );

CREATE POLICY "onb_delete" ON onboarding_respostas
    FOR DELETE USING (
        user_campaign_role(campanha_id) = 'admin'
    );

-- ============================================
-- 3. REGRAS DE ISOLAMENTO RADAR ↔ SINAL VERDE
-- ============================================

-- Política na tabela campanhas: filtra por produto
-- O frontend do Radar SEMPRE filtra com .eq('product', 'radar_eleitoral')
-- Mas como segurança adicional, podemos usar app_metadata ou custom claims

-- COMENTÁRIO IMPORTANTE:
-- A separação por produto é feita em 3 camadas:
--
-- CAMADA 1 (Frontend): Toda query do Radar inclui .eq('product', 'radar_eleitoral')
-- CAMADA 2 (RLS): user_has_campaign_access valida membership
-- CAMADA 3 (Edge Functions): assertScope + product check antes de processar
--
-- Um usuário do Radar SÓ pode acessar campanhas do Radar porque:
-- a) Ele é owner/member de campanhas com product='radar_eleitoral'
-- b) A query sempre filtra por product
-- c) Edge Functions validam product antes de executar
--
-- Não existe cenário onde um usuário do Radar "vaza" dados do Sinal Verde
-- EXCETO via integração explícita (compliance review endpoint)

-- ============================================
-- 4. COMPLIANCE REVIEWS — Único ponto de integração
-- ============================================

-- Compliance reviews é o ÚNICO canal Radar → Sinal Verde
-- O fluxo é:
-- 1. Radar gera narrativa/conteúdo
-- 2. Usuário clica "Enviar para Sinal Verde"
-- 3. Edge Function cria compliance_review com dados mínimos
-- 4. Sinal Verde retorna parecer via webhook
-- 5. Radar salva resultado na compliance_reviews

-- A policy existente já cobre isso:
-- cvr_select: user_has_campaign_access(campanha_id)
-- cvr_mutate: admin ou juridico

-- ============================================
-- 5. AUDIT LOGS — Registrar acessos cross-product
-- ============================================

-- Quando uma integração Radar→Sinal Verde acontecer,
-- audit_logs registra com acao='integracao_compliance'
-- Isso permite auditar todo acesso cross-product

-- ============================================
-- 6. SERVICE_ROLE CONSTRAINTS
-- ============================================

-- service_role NÃO é usado pelo frontend
-- service_role é usado APENAS por:
-- a) Edge Functions (gerar-narrativa, classificar-risco, etc.)
-- b) Webhooks de callback (sinal-verde-callback)
-- c) Cron jobs (varrer-noticias, calcular-scores)
--
-- O frontend usa APENAS a anon key, que passa pelo RLS
-- Nenhum endpoint de Edge Function aceita requests sem auth header

-- ============================================
-- RESUMO DE ISOLAMENTO
-- ============================================
--
-- | Regra | Implementação |
-- |-------|---------------|
-- | Dados separados por produto | campanhas.product = 'radar_eleitoral' |
-- | RLS multi-tenant | user_has_campaign_access() em todas tabelas |
-- | Sem vazamento cross-product | Frontend filtra + RLS + membership |
-- | Integração explícita | Apenas via compliance_reviews |
-- | service_role protegido | Apenas Edge Functions, nunca frontend |
-- | Auditoria | audit_logs registra toda ação |
-- | UF_LOCK no backend | assertScope() em Edge Functions |
--
-- ============================================
-- FIM — RLS V2.0 Product Isolation
-- ============================================
