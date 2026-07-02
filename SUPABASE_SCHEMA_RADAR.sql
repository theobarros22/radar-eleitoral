-- ============================================================
-- RADAR ELEITORAL V1.0 — SCHEMA COMPLETO
-- Novas tabelas para funcionalidades V1.0
-- Executar APÓS 000_FULL_DEV_SETUP.sql (que cria as 15 tabelas base)
-- Projeto: oshiovjmopuyrxzborli
-- Data: 2026-06-13
-- ============================================================

-- ============================================
-- ENUMS ADICIONAIS
-- ============================================

CREATE TYPE cargo_eleitoral AS ENUM (
  'vereador', 'prefeito',
  'deputado_estadual', 'deputado_federal',
  'senador', 'governador', 'presidente'
);

CREATE TYPE role_campanha AS ENUM (
  'admin', 'coordenador', 'juridico', 'marketing',
  'trafego', 'equipe_rua', 'leitura', 'partido'
);

CREATE TYPE plataforma_social AS ENUM (
  'instagram', 'facebook', 'tiktok', 'youtube',
  'twitter_x', 'whatsapp', 'telegram', 'site', 'landing_page', 'outro'
);

CREATE TYPE asset_tipo AS ENUM (
  'narrativa', 'roteiro_reels', 'legenda_instagram', 'teleprompter',
  'discurso_rua', 'discurso_comicio', 'texto_trafego', 'whatsapp_lideranca',
  'resposta_crise', 'nota_oficial', 'carrossel', 'relatorio', 'diagnostico',
  'plano_acao', 'outro'
);

CREATE TYPE compliance_status AS ENUM (
  'aguardando_validacao', 'aprovado', 'atencao',
  'risco', 'ajustar_antes_de_publicar', 'nao_recomendado'
);

CREATE TYPE tom_comunicacao AS ENUM (
  'tecnico', 'conciliador', 'firme_defensivo',
  'institucional', 'empatico'
);

CREATE TYPE territorio_relacao AS ENUM (
  'base_eleitoral', 'expansao', 'defesa',
  'oportunidade_emergente', 'fora_do_escopo'
);

CREATE TYPE mention_sentimento AS ENUM (
  'positivo', 'negativo', 'neutro', 'critico'
);

-- ============================================
-- 1. CAMPAIGN MEMBERS (multi-user por campanha)
-- ============================================

CREATE TABLE campaign_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campanha_id UUID NOT NULL REFERENCES campanhas(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    role role_campanha NOT NULL DEFAULT 'leitura',
    nome_exibicao VARCHAR(200),
    email VARCHAR(200),
    ativo BOOLEAN DEFAULT TRUE,
    convidado_por UUID REFERENCES auth.users(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(campanha_id, user_id)
);
CREATE INDEX idx_cm_user ON campaign_members(user_id);
CREATE INDEX idx_cm_campanha ON campaign_members(campanha_id);

-- ============================================
-- 2. ONBOARDING CONFIG
-- ============================================

ALTER TABLE campanhas ADD COLUMN IF NOT EXISTS cargo_enum cargo_eleitoral;
ALTER TABLE campanhas ADD COLUMN IF NOT EXISTS cd_municipio_base INT;
ALTER TABLE campanhas ADD COLUMN IF NOT EXISTS nm_municipio_base VARCHAR(200);
ALTER TABLE campanhas ADD COLUMN IF NOT EXISTS domicilio_eleitoral VARCHAR(200);
ALTER TABLE campanhas ADD COLUMN IF NOT EXISTS regiao_atuacao TEXT;
ALTER TABLE campanhas ADD COLUMN IF NOT EXISTS onboarding_completo BOOLEAN DEFAULT FALSE;
ALTER TABLE campanhas ADD COLUMN IF NOT EXISTS uf_lock CHAR(2);
ALTER TABLE campanhas ADD COLUMN IF NOT EXISTS municipio_lock INT;
ALTER TABLE campanhas ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}';

-- ============================================
-- 3. SOCIAL PROFILES (múltiplos por plataforma)
-- ============================================

CREATE TABLE social_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campanha_id UUID NOT NULL REFERENCES campanhas(id) ON DELETE CASCADE,
    plataforma plataforma_social NOT NULL,
    handle VARCHAR(200),
    url VARCHAR(500),
    tipo_perfil VARCHAR(50) DEFAULT 'candidato',
    principal BOOLEAN DEFAULT FALSE,
    status VARCHAR(20) DEFAULT 'ativo',
    observacoes TEXT,
    metricas_snapshot JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_sp_campanha ON social_profiles(campanha_id);
-- Apenas um principal por plataforma por campanha
CREATE UNIQUE INDEX idx_sp_principal
    ON social_profiles(campanha_id, plataforma)
    WHERE principal = TRUE;

-- ============================================
-- 4. COMPETITORS
-- ============================================

CREATE TABLE competitors (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campanha_id UUID NOT NULL REFERENCES campanhas(id) ON DELETE CASCADE,
    nome VARCHAR(200) NOT NULL,
    nome_urna VARCHAR(100),
    sg_partido VARCHAR(20),
    nr_candidato VARCHAR(10),
    cargo VARCHAR(50),
    sg_uf CHAR(2) NOT NULL,
    cd_municipio INT,
    base_eleitoral TEXT,
    pontos_fortes JSONB DEFAULT '[]',
    pontos_fracos JSONB DEFAULT '[]',
    redes_sociais JSONB DEFAULT '[]',
    espectro_ideologico VARCHAR(20),
    nivel_ameaca VARCHAR(20) DEFAULT 'medio',
    notas TEXT,
    ativo BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_comp_campanha ON competitors(campanha_id);
CREATE INDEX idx_comp_uf ON competitors(sg_uf);

-- ============================================
-- 5. EXPANSION TERRITORIES
-- ============================================

ALTER TABLE campanha_territorios ADD COLUMN IF NOT EXISTS relacao territorio_relacao DEFAULT 'expansao';
ALTER TABLE campanha_territorios ADD COLUMN IF NOT EXISTS nm_municipio VARCHAR(200);
ALTER TABLE campanha_territorios ADD COLUMN IF NOT EXISTS justificativa TEXT;
ALTER TABLE campanha_territorios ADD COLUMN IF NOT EXISTS meta_votos INT;
ALTER TABLE campanha_territorios ADD COLUMN IF NOT EXISTS votos_atuais INT DEFAULT 0;

-- ============================================
-- 6. NARRATIVES (geradas por IA)
-- ============================================

CREATE TABLE narratives (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campanha_id UUID NOT NULL REFERENCES campanhas(id) ON DELETE CASCADE,
    tipo asset_tipo NOT NULL,
    titulo VARCHAR(300),
    conteudo TEXT NOT NULL,
    tom tom_comunicacao NOT NULL DEFAULT 'tecnico',
    tema tema_territorial,
    territorio TEXT,
    cd_municipio INT,
    sg_uf CHAR(2),
    prompt_usado TEXT,
    modelo_ia VARCHAR(50) DEFAULT 'gemini-2.5-flash',
    risco_politico SMALLINT DEFAULT 0 CHECK (risco_politico BETWEEN 0 AND 10),
    risco_juridico SMALLINT DEFAULT 0 CHECK (risco_juridico BETWEEN 0 AND 10),
    risco_comunicacional SMALLINT DEFAULT 0 CHECK (risco_comunicacional BETWEEN 0 AND 10),
    compliance_status compliance_status DEFAULT 'aguardando_validacao',
    compliance_notas TEXT,
    salvo_biblioteca BOOLEAN DEFAULT FALSE,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_narr_campanha ON narratives(campanha_id, created_at DESC);
CREATE INDEX idx_narr_tipo ON narratives(tipo);
CREATE INDEX idx_narr_compliance ON narratives(compliance_status);

-- ============================================
-- 7. CRISIS ALERTS + RESPONSES
-- ============================================

CREATE TABLE crisis_alerts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campanha_id UUID NOT NULL REFERENCES campanhas(id) ON DELETE CASCADE,
    titulo VARCHAR(300) NOT NULL,
    descricao TEXT,
    fonte TEXT,
    url_fonte TEXT,
    urgencia SMALLINT NOT NULL DEFAULT 5 CHECK (urgencia BETWEEN 1 AND 10),
    risco_politico SMALLINT DEFAULT 0 CHECK (risco_politico BETWEEN 0 AND 10),
    risco_juridico SMALLINT DEFAULT 0 CHECK (risco_juridico BETWEEN 0 AND 10),
    risco_comunicacional SMALLINT DEFAULT 0 CHECK (risco_comunicacional BETWEEN 0 AND 10),
    risco_reputacional SMALLINT DEFAULT 0 CHECK (risco_reputacional BETWEEN 0 AND 10),
    status VARCHAR(20) DEFAULT 'aberto',
    resolvido_em TIMESTAMPTZ,
    resolvido_por UUID REFERENCES auth.users(id),
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_crisis_campanha ON crisis_alerts(campanha_id, created_at DESC);
CREATE INDEX idx_crisis_status ON crisis_alerts(status) WHERE status != 'resolvido';

CREATE TABLE crisis_responses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    crisis_alert_id UUID NOT NULL REFERENCES crisis_alerts(id) ON DELETE CASCADE,
    campanha_id UUID NOT NULL REFERENCES campanhas(id) ON DELETE CASCADE,
    tom tom_comunicacao NOT NULL,
    conteudo TEXT NOT NULL,
    modelo_ia VARCHAR(50) DEFAULT 'gemini-2.5-flash',
    risco_politico SMALLINT DEFAULT 0,
    risco_juridico SMALLINT DEFAULT 0,
    risco_comunicacional SMALLINT DEFAULT 0,
    compliance_status compliance_status DEFAULT 'aguardando_validacao',
    salvo_biblioteca BOOLEAN DEFAULT FALSE,
    incluido_relatorio BOOLEAN DEFAULT FALSE,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_cr_crisis ON crisis_responses(crisis_alert_id);
CREATE INDEX idx_cr_campanha ON crisis_responses(campanha_id);

-- ============================================
-- 8. REPUTATION MONITORING
-- ============================================

CREATE TABLE monitored_terms (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campanha_id UUID NOT NULL REFERENCES campanhas(id) ON DELETE CASCADE,
    termo VARCHAR(200) NOT NULL,
    tipo VARCHAR(30) DEFAULT 'candidato',
    ativo BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(campanha_id, termo)
);
CREATE INDEX idx_mt_campanha ON monitored_terms(campanha_id);

CREATE TABLE reputation_mentions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campanha_id UUID NOT NULL REFERENCES campanhas(id) ON DELETE CASCADE,
    monitored_term_id UUID REFERENCES monitored_terms(id),
    titulo TEXT,
    conteudo TEXT,
    fonte VARCHAR(200),
    url TEXT,
    plataforma plataforma_social,
    sentimento mention_sentimento DEFAULT 'neutro',
    risco_reputacional SMALLINT DEFAULT 0 CHECK (risco_reputacional BETWEEN 0 AND 10),
    risco_politico SMALLINT DEFAULT 0 CHECK (risco_politico BETWEEN 0 AND 10),
    risco_juridico SMALLINT DEFAULT 0 CHECK (risco_juridico BETWEEN 0 AND 10),
    risco_comunicacional SMALLINT DEFAULT 0 CHECK (risco_comunicacional BETWEEN 0 AND 10),
    recomendacao_resposta TEXT,
    encaminhado_crise BOOLEAN DEFAULT FALSE,
    crisis_alert_id UUID REFERENCES crisis_alerts(id),
    processado_por VARCHAR(50) DEFAULT 'gemini',
    metadata JSONB DEFAULT '{}',
    coletado_em TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_rm_campanha ON reputation_mentions(campanha_id, coletado_em DESC);
CREATE INDEX idx_rm_sentimento ON reputation_mentions(sentimento);
CREATE INDEX idx_rm_term ON reputation_mentions(monitored_term_id);

CREATE TABLE monitoring_jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campanha_id UUID NOT NULL REFERENCES campanhas(id) ON DELETE CASCADE,
    tipo VARCHAR(30) DEFAULT 'ciclo',
    status VARCHAR(20) DEFAULT 'pendente',
    frequencia_minutos INT DEFAULT 60,
    ultima_execucao TIMESTAMPTZ,
    proxima_execucao TIMESTAMPTZ,
    mencoes_encontradas INT DEFAULT 0,
    erro TEXT,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_mj_campanha ON monitoring_jobs(campanha_id);
CREATE INDEX idx_mj_proxima ON monitoring_jobs(proxima_execucao) WHERE status = 'ativo';

-- ============================================
-- 9. LIBRARY ASSETS (Biblioteca)
-- ============================================

CREATE TABLE library_assets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campanha_id UUID NOT NULL REFERENCES campanhas(id) ON DELETE CASCADE,
    titulo VARCHAR(300) NOT NULL,
    tipo asset_tipo NOT NULL,
    tema tema_territorial,
    territorio TEXT,
    cd_municipio INT,
    sg_uf CHAR(2),
    conteudo TEXT,
    origem VARCHAR(50),
    origem_id UUID,
    tags TEXT[] DEFAULT '{}',
    risco_politico SMALLINT DEFAULT 0,
    risco_juridico SMALLINT DEFAULT 0,
    risco_comunicacional SMALLINT DEFAULT 0,
    compliance_status compliance_status DEFAULT 'aguardando_validacao',
    compliance_notas TEXT,
    status VARCHAR(20) DEFAULT 'ativo',
    data_criacao TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_la_campanha ON library_assets(campanha_id, created_at DESC);
CREATE INDEX idx_la_tipo ON library_assets(tipo);
CREATE INDEX idx_la_compliance ON library_assets(compliance_status);
CREATE INDEX idx_la_tags ON library_assets USING GIN(tags);

-- ============================================
-- 10. COMPLIANCE REVIEWS (Sinal Verde)
-- ============================================

CREATE TABLE compliance_reviews (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campanha_id UUID NOT NULL REFERENCES campanhas(id) ON DELETE CASCADE,
    asset_id UUID REFERENCES library_assets(id),
    narrative_id UUID REFERENCES narratives(id),
    crisis_response_id UUID REFERENCES crisis_responses(id),
    tipo_conteudo VARCHAR(50) NOT NULL,
    conteudo_enviado TEXT NOT NULL,
    status compliance_status DEFAULT 'aguardando_validacao',
    resultado JSONB DEFAULT '{}',
    riscos_identificados JSONB DEFAULT '[]',
    recomendacoes JSONB DEFAULT '[]',
    revisado_por VARCHAR(200),
    revisado_em TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_cvr_campanha ON compliance_reviews(campanha_id, created_at DESC);
CREATE INDEX idx_cvr_status ON compliance_reviews(status);

-- ============================================
-- 11. DATA QUALITY LOGS
-- ============================================

CREATE TABLE data_quality_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campanha_id UUID REFERENCES campanhas(id) ON DELETE SET NULL,
    tabela VARCHAR(100) NOT NULL,
    campo VARCHAR(100),
    tipo_problema VARCHAR(50),
    descricao TEXT,
    severidade VARCHAR(20) DEFAULT 'info',
    resolvido BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_dql_campanha ON data_quality_logs(campanha_id);

-- ============================================
-- 12. AUDIT LOGS
-- ============================================

CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id),
    campanha_id UUID REFERENCES campanhas(id) ON DELETE SET NULL,
    acao VARCHAR(100) NOT NULL,
    tabela VARCHAR(100),
    registro_id UUID,
    dados_anteriores JSONB,
    dados_novos JSONB,
    ip VARCHAR(45),
    user_agent TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_al_campanha ON audit_logs(campanha_id, created_at DESC);
CREATE INDEX idx_al_user ON audit_logs(user_id, created_at DESC);
CREATE INDEX idx_al_acao ON audit_logs(acao);

-- ============================================
-- 13. DATA SOURCES
-- ============================================

CREATE TABLE data_sources (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nome VARCHAR(200) NOT NULL,
    tipo VARCHAR(50) NOT NULL,
    url VARCHAR(500),
    frequencia_minutos INT DEFAULT 1440,
    ultima_coleta TIMESTAMPTZ,
    status VARCHAR(20) DEFAULT 'ativo',
    registros_coletados BIGINT DEFAULT 0,
    config JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Seed de fontes padrão
INSERT INTO data_sources (nome, tipo, frequencia_minutos, status) VALUES
    ('Google News RSS', 'rss', 1440, 'ativo'),
    ('TSE Dados Abertos', 'api_publica', 10080, 'ativo'),
    ('IBGE API', 'api_publica', 43200, 'ativo'),
    ('DataSUS TabNet', 'scraping_autorizado', 43200, 'pendente');

-- ============================================
-- 14. TRIGGERS DE UPDATED_AT
-- ============================================

CREATE TRIGGER trg_cm_updated BEFORE UPDATE ON campaign_members
    FOR EACH ROW EXECUTE FUNCTION update_atualizado_em();

CREATE TRIGGER trg_sp_updated BEFORE UPDATE ON social_profiles
    FOR EACH ROW EXECUTE FUNCTION update_atualizado_em();

CREATE TRIGGER trg_comp_updated BEFORE UPDATE ON competitors
    FOR EACH ROW EXECUTE FUNCTION update_atualizado_em();

CREATE TRIGGER trg_narr_updated BEFORE UPDATE ON narratives
    FOR EACH ROW EXECUTE FUNCTION update_atualizado_em();

CREATE TRIGGER trg_crisis_updated BEFORE UPDATE ON crisis_alerts
    FOR EACH ROW EXECUTE FUNCTION update_atualizado_em();

CREATE TRIGGER trg_la_updated BEFORE UPDATE ON library_assets
    FOR EACH ROW EXECUTE FUNCTION update_atualizado_em();

CREATE TRIGGER trg_cvr_updated BEFORE UPDATE ON compliance_reviews
    FOR EACH ROW EXECUTE FUNCTION update_atualizado_em();

-- ============================================
-- 15. ENABLE RLS EM TODAS AS NOVAS TABELAS
-- ============================================

ALTER TABLE campaign_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE social_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE competitors ENABLE ROW LEVEL SECURITY;
ALTER TABLE narratives ENABLE ROW LEVEL SECURITY;
ALTER TABLE crisis_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE crisis_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE monitored_terms ENABLE ROW LEVEL SECURITY;
ALTER TABLE reputation_mentions ENABLE ROW LEVEL SECURITY;
ALTER TABLE monitoring_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE library_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE compliance_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE data_quality_logs ENABLE ROW LEVEL SECURITY;

-- ============================================
-- FIM — SCHEMA V1.0
-- Novas tabelas: 13
-- Total com base: 28 tabelas + 3 materialized views
-- ============================================
