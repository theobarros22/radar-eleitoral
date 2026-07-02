-- Migração não destrutiva.
-- Preserva tabelas antigas em português antes de criar o novo schema.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'monitored_terms' AND column_name = 'campanha_id'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'monitored_terms_legacy_pt'
  ) THEN
    ALTER TABLE monitored_terms RENAME TO monitored_terms_legacy_pt;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'reputation_mentions' AND column_name = 'campanha_id'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'reputation_mentions_legacy_pt'
  ) THEN
    ALTER TABLE reputation_mentions RENAME TO reputation_mentions_legacy_pt;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'crisis_alerts' AND column_name = 'campanha_id'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'crisis_alerts_legacy_pt'
  ) THEN
    ALTER TABLE crisis_alerts RENAME TO crisis_alerts_legacy_pt;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'monitoring_jobs' AND column_name = 'campanha_id'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'monitoring_jobs_legacy_pt'
  ) THEN
    ALTER TABLE monitoring_jobs RENAME TO monitoring_jobs_legacy_pt;
  END IF;
END $$;

-- monitored_terms
CREATE TABLE IF NOT EXISTS monitored_terms (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campaign_id UUID NOT NULL REFERENCES campanhas(id) ON DELETE CASCADE,
    term VARCHAR(200) NOT NULL,
    term_type VARCHAR(30) NOT NULL DEFAULT 'candidato', -- candidato, concorrente, partido, tema, crise, territorio, outro
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    source_scope VARCHAR(30) NOT NULL DEFAULT 'all', -- news, social, all
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(campaign_id, term)
);

-- reputation_mentions
CREATE TABLE IF NOT EXISTS reputation_mentions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campaign_id UUID NOT NULL REFERENCES campanhas(id) ON DELETE CASCADE,
    monitored_term_id UUID REFERENCES monitored_terms(id) ON DELETE SET NULL,
    source_name VARCHAR(200) NOT NULL,
    source_url TEXT NOT NULL,
    normalized_url_hash VARCHAR(64),
    title TEXT NOT NULL,
    summary TEXT,
    published_at TIMESTAMPTZ,
    collected_at TIMESTAMPTZ DEFAULT NOW(),
    sentiment VARCHAR(20) NOT NULL DEFAULT 'neutro', -- positivo, neutro, negativo, critico, oportunidade
    reputational_risk SMALLINT NOT NULL DEFAULT 0 CHECK (reputational_risk BETWEEN 0 AND 10),
    political_risk SMALLINT NOT NULL DEFAULT 0 CHECK (political_risk BETWEEN 0 AND 10),
    communication_risk SMALLINT NOT NULL DEFAULT 0 CHECK (communication_risk BETWEEN 0 AND 10),
    legal_attention_level SMALLINT NOT NULL DEFAULT 0 CHECK (legal_attention_level BETWEEN 0 AND 10),
    urgency_score SMALLINT NOT NULL DEFAULT 0 CHECK (urgency_score BETWEEN 0 AND 10),
    ai_summary TEXT,
    ai_recommendation TEXT,
    recommended_action VARCHAR(50) NOT NULL DEFAULT 'monitorar', -- monitorar, responder, preparar_nota, escalar_para_crise, enviar_para_sinal_verde, ignorar
    status VARCHAR(30) NOT NULL DEFAULT 'novo', -- novo, em_analise, escalado, resolvido, arquivado
    raw_payload JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(campaign_id, source_url)
);

-- crisis_alerts
CREATE TABLE IF NOT EXISTS crisis_alerts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campaign_id UUID NOT NULL REFERENCES campanhas(id) ON DELETE CASCADE,
    mention_id UUID REFERENCES reputation_mentions(id) ON DELETE SET NULL,
    alert_type VARCHAR(50) DEFAULT 'reputacao',
    severity VARCHAR(20) NOT NULL DEFAULT 'medio', -- baixo, medio, alto, critico
    title VARCHAR(300) NOT NULL,
    description TEXT,
    recommended_response TEXT,
    recommended_tone VARCHAR(50) DEFAULT 'preventivo',
    status VARCHAR(30) NOT NULL DEFAULT 'aberto', -- aberto, resolvido, etc.
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- monitoring_jobs
CREATE TABLE IF NOT EXISTS monitoring_jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campaign_id UUID NOT NULL REFERENCES campanhas(id) ON DELETE CASCADE,
    started_at TIMESTAMPTZ DEFAULT NOW(),
    finished_at TIMESTAMPTZ,
    status VARCHAR(30) NOT NULL DEFAULT 'executando',
    terms_processed INT DEFAULT 0,
    mentions_found INT DEFAULT 0,
    mentions_inserted INT DEFAULT 0,
    duplicates_ignored INT DEFAULT 0,
    alerts_created INT DEFAULT 0,
    error_message TEXT,
    metadata JSONB DEFAULT '{}'
);

-- Enable RLS on these tables
ALTER TABLE monitored_terms ENABLE ROW LEVEL SECURITY;
ALTER TABLE reputation_mentions ENABLE ROW LEVEL SECURITY;
ALTER TABLE crisis_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE monitoring_jobs ENABLE ROW LEVEL SECURITY;

-- Policies finais e isolamento por campanha são aplicados em
-- 015_reputation_rls_hardening.sql.
