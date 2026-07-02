-- ============================================================
-- RADAR ELEITORAL V1.0 — RLS POLICIES
-- Row Level Security por role de campanha
-- Executar APÓS SUPABASE_SCHEMA_RADAR.sql
-- ============================================================

-- ============================================
-- FUNÇÃO HELPER: Verificar acesso à campanha
-- ============================================

-- Retorna TRUE se o user autenticado é membro da campanha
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

-- Retorna o role do user na campanha
CREATE OR REPLACE FUNCTION user_campaign_role(p_campanha_id UUID)
RETURNS role_campanha AS $$
DECLARE
    v_role role_campanha;
BEGIN
    -- Owner da campanha = admin
    IF EXISTS (SELECT 1 FROM campanhas WHERE id = p_campanha_id AND user_id = auth.uid()) THEN
        RETURN 'admin';
    END IF;

    SELECT role INTO v_role
    FROM campaign_members
    WHERE campanha_id = p_campanha_id
    AND user_id = auth.uid()
    AND ativo = TRUE;

    RETURN COALESCE(v_role, 'leitura');
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- ============================================
-- CAMPANHAS — Owner vê suas, membros vêem as que participam
-- ============================================

-- Drop policy existente
DROP POLICY IF EXISTS "campanhas_own" ON campanhas;

CREATE POLICY "campanhas_select" ON campanhas
    FOR SELECT USING (
        user_id = auth.uid()
        OR id IN (SELECT campanha_id FROM campaign_members WHERE user_id = auth.uid() AND ativo = TRUE)
    );

CREATE POLICY "campanhas_insert" ON campanhas
    FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "campanhas_update" ON campanhas
    FOR UPDATE USING (user_id = auth.uid());

CREATE POLICY "campanhas_delete" ON campanhas
    FOR DELETE USING (user_id = auth.uid());

-- ============================================
-- CAMPAIGN_MEMBERS — Admin gerencia, membros lêem
-- ============================================

CREATE POLICY "cm_select" ON campaign_members
    FOR SELECT USING (user_has_campaign_access(campanha_id));

CREATE POLICY "cm_insert" ON campaign_members
    FOR INSERT WITH CHECK (
        user_campaign_role(campanha_id) = 'admin'
    );

CREATE POLICY "cm_update" ON campaign_members
    FOR UPDATE USING (
        user_campaign_role(campanha_id) = 'admin'
    );

CREATE POLICY "cm_delete" ON campaign_members
    FOR DELETE USING (
        user_campaign_role(campanha_id) = 'admin'
    );

-- ============================================
-- MACRO: Política padrão para tabelas vinculadas a campanha
-- Leitura: qualquer membro ativo
-- Escrita: admin, coordenador, marketing, trafego
-- ============================================

-- SOCIAL_PROFILES
CREATE POLICY "sp_select" ON social_profiles
    FOR SELECT USING (user_has_campaign_access(campanha_id));
CREATE POLICY "sp_mutate" ON social_profiles
    FOR ALL USING (
        user_campaign_role(campanha_id) IN ('admin', 'coordenador', 'marketing')
    );

-- COMPETITORS
CREATE POLICY "comp_select" ON competitors
    FOR SELECT USING (user_has_campaign_access(campanha_id));
CREATE POLICY "comp_mutate" ON competitors
    FOR ALL USING (
        user_campaign_role(campanha_id) IN ('admin', 'coordenador')
    );

-- CANDIDATO_PERFIL (atualizar policy existente)
DROP POLICY IF EXISTS "perfil_via_campanha" ON candidato_perfil;
CREATE POLICY "perfil_select" ON candidato_perfil
    FOR SELECT USING (user_has_campaign_access(campanha_id));
CREATE POLICY "perfil_mutate" ON candidato_perfil
    FOR ALL USING (
        user_campaign_role(campanha_id) = 'admin'
    );

-- CAMPANHA_TERRITORIOS
DROP POLICY IF EXISTS "terr_via_campanha" ON campanha_territorios;
CREATE POLICY "terr_select" ON campanha_territorios
    FOR SELECT USING (user_has_campaign_access(campanha_id));
CREATE POLICY "terr_mutate" ON campanha_territorios
    FOR ALL USING (
        user_campaign_role(campanha_id) IN ('admin', 'coordenador')
    );

-- SCORES_TERRITORIAIS
DROP POLICY IF EXISTS "scores_via_campanha" ON scores_territoriais;
CREATE POLICY "scores_select" ON scores_territoriais
    FOR SELECT USING (user_has_campaign_access(campanha_id));
-- Scores são calculados por Edge Functions (service_role), não por users

-- INTELIGENCIA_TERRITORIAL
DROP POLICY IF EXISTS "intel_read_own" ON inteligencia_territorial;
DROP POLICY IF EXISTS "intel_insert_own" ON inteligencia_territorial;
CREATE POLICY "intel_select" ON inteligencia_territorial
    FOR SELECT USING (user_has_campaign_access(campanha_id));
CREATE POLICY "intel_insert" ON inteligencia_territorial
    FOR INSERT WITH CHECK (
        user_campaign_role(campanha_id) IN ('admin', 'coordenador', 'marketing')
    );

-- RECOMENDACOES
DROP POLICY IF EXISTS "recom_via_campanha" ON recomendacoes;
CREATE POLICY "recom_select" ON recomendacoes
    FOR SELECT USING (user_has_campaign_access(campanha_id));
CREATE POLICY "recom_mutate" ON recomendacoes
    FOR ALL USING (
        user_campaign_role(campanha_id) IN ('admin', 'coordenador')
    );

-- NARRATIVES
CREATE POLICY "narr_select" ON narratives
    FOR SELECT USING (user_has_campaign_access(campanha_id));
CREATE POLICY "narr_mutate" ON narratives
    FOR ALL USING (
        user_campaign_role(campanha_id) IN ('admin', 'coordenador', 'marketing')
    );

-- CRISIS_ALERTS
CREATE POLICY "crisis_select" ON crisis_alerts
    FOR SELECT USING (user_has_campaign_access(campanha_id));
CREATE POLICY "crisis_mutate" ON crisis_alerts
    FOR ALL USING (
        user_campaign_role(campanha_id) IN ('admin', 'coordenador', 'juridico')
    );

-- CRISIS_RESPONSES
CREATE POLICY "cr_select" ON crisis_responses
    FOR SELECT USING (user_has_campaign_access(campanha_id));
CREATE POLICY "cr_mutate" ON crisis_responses
    FOR ALL USING (
        user_campaign_role(campanha_id) IN ('admin', 'coordenador', 'juridico', 'marketing')
    );

-- MONITORED_TERMS
CREATE POLICY "mt_select" ON monitored_terms
    FOR SELECT USING (user_has_campaign_access(campanha_id));
CREATE POLICY "mt_mutate" ON monitored_terms
    FOR ALL USING (
        user_campaign_role(campanha_id) IN ('admin', 'coordenador')
    );

-- REPUTATION_MENTIONS
CREATE POLICY "rm_select" ON reputation_mentions
    FOR SELECT USING (user_has_campaign_access(campanha_id));
-- Inserção por Edge Functions (service_role)

-- MONITORING_JOBS
CREATE POLICY "mj_select" ON monitoring_jobs
    FOR SELECT USING (user_has_campaign_access(campanha_id));
CREATE POLICY "mj_mutate" ON monitoring_jobs
    FOR ALL USING (
        user_campaign_role(campanha_id) IN ('admin', 'coordenador')
    );

-- LIBRARY_ASSETS
CREATE POLICY "la_select" ON library_assets
    FOR SELECT USING (user_has_campaign_access(campanha_id));
CREATE POLICY "la_mutate" ON library_assets
    FOR ALL USING (
        user_campaign_role(campanha_id) IN ('admin', 'coordenador', 'marketing', 'juridico')
    );

-- COMPLIANCE_REVIEWS
CREATE POLICY "cvr_select" ON compliance_reviews
    FOR SELECT USING (user_has_campaign_access(campanha_id));
CREATE POLICY "cvr_mutate" ON compliance_reviews
    FOR ALL USING (
        user_campaign_role(campanha_id) IN ('admin', 'juridico')
    );

-- RELATORIOS
DROP POLICY IF EXISTS "relat_via_campanha" ON relatorios;
CREATE POLICY "relat_select" ON relatorios
    FOR SELECT USING (user_has_campaign_access(campanha_id));
CREATE POLICY "relat_mutate" ON relatorios
    FOR ALL USING (
        user_campaign_role(campanha_id) IN ('admin', 'coordenador')
    );

-- AUDIT_LOGS — somente admin lê, inserção via trigger/service_role
CREATE POLICY "al_select" ON audit_logs
    FOR SELECT USING (
        user_campaign_role(campanha_id) = 'admin'
    );

-- DATA_QUALITY_LOGS — admin e coordenador
CREATE POLICY "dql_select" ON data_quality_logs
    FOR SELECT USING (
        campanha_id IS NULL
        OR user_campaign_role(campanha_id) IN ('admin', 'coordenador')
    );

-- ============================================
-- TABELAS PÚBLICAS (TSE, IBGE, DataSUS)
-- Sem RLS — dados públicos, leitura aberta
-- ============================================
-- tse_candidatos, tse_votacao_secao, tse_locais_votacao,
-- tse_perfil_eleitorado, tse_prestacao_contas,
-- ibge_municipios, municipios_correspondencia,
-- ibge_indicadores, datasus_indicadores,
-- data_sources
-- → NÃO TÊEM RLS (dados abertos)

-- ============================================
-- RESUMO DE PERMISSÕES POR ROLE
-- ============================================
--
-- admin:         CRUD em tudo da campanha
-- coordenador:   CRUD em operacional (territórios, scores, narrativas, crise, monitoramento)
-- juridico:      Leitura geral + CRUD em compliance e crise
-- marketing:     Leitura geral + CRUD em narrativas, social profiles, biblioteca
-- trafego:       Leitura geral + CRUD em performance, social profiles
-- equipe_rua:    Leitura limitada (mapa, ranking, recomendações)
-- leitura:       Somente leitura em tudo
-- partido:       Somente leitura (visão enterprise)
--
-- ============================================
-- FIM — RLS POLICIES V1.0
-- ============================================
