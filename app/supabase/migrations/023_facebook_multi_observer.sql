-- Migration 023: Suporte multi-observer Facebook
-- Sistema (fixo) + Candidatos (opcional)

-- 1. Expandir facebook_observer_sessions
ALTER TABLE facebook_observer_sessions
  ADD COLUMN IF NOT EXISTS observer_type  TEXT NOT NULL DEFAULT 'system'
    CHECK (observer_type IN ('system','candidate')),
  ADD COLUMN IF NOT EXISTS campanha_id    UUID REFERENCES campanhas(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS perfil_id_fb   TEXT,           -- ID numérico do perfil FB
  ADD COLUMN IF NOT EXISTS grupos_ids     TEXT[] DEFAULT '{}',  -- IDs dos grupos monitorados
  ADD COLUMN IF NOT EXISTS total_posts_coletados INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS ultima_varredura TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS ciclos_completos INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS erro_ultimo    TEXT;

-- Marcar o observer do sistema como 'system'
UPDATE facebook_observer_sessions
SET observer_type = 'system',
    perfil_id_fb  = '61591528941612'
WHERE id = '77720cb1-745c-456a-8e44-31729519fd9e';

-- 2. Índices
CREATE INDEX IF NOT EXISTS fb_obs_type_idx     ON facebook_observer_sessions(observer_type);
CREATE INDEX IF NOT EXISTS fb_obs_campanha_idx ON facebook_observer_sessions(campanha_id);

-- 3. Adicionar campo observer_id em noticias_monitoramento
--    para rastrear qual perfil coletou cada notícia
ALTER TABLE noticias_monitoramento
  ADD COLUMN IF NOT EXISTS observer_id UUID REFERENCES facebook_observer_sessions(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS origem      TEXT DEFAULT 'rss'
    CHECK (origem IN ('rss','facebook_group','facebook_page','manual','scraping'));

-- 4. View: status de todos os observers ativos
CREATE OR REPLACE VIEW vw_facebook_observers AS
SELECT
  s.id,
  s.observer_type,
  s.perfil_nome,
  s.perfil_url,
  s.perfil_id_fb,
  s.status,
  s.grupos_ids,
  s.total_posts_coletados,
  s.ultima_varredura,
  s.ciclos_completos,
  s.erro_ultimo,
  c.nome_candidato
FROM facebook_observer_sessions s
LEFT JOIN campanhas c ON c.id = s.campanha_id
ORDER BY s.observer_type ASC, s.ultima_varredura DESC NULLS LAST;

-- 5. View: feed consolidado (RSS + Facebook) últimas 24h
CREATE OR REPLACE VIEW vw_feed_consolidado AS
SELECT
  n.id,
  n.titulo,
  n.resumo,
  n.url,
  n.publicado_at,
  n.coletado_at,
  n.sentimento,
  n.municipios_mencionados,
  n.candidatos_mencionados,
  n.relevancia_score,
  n.origem,
  n.sg_uf,
  f.nome  AS fonte_nome,
  f.tipo  AS fonte_tipo,
  s.perfil_nome AS observer_nome,
  s.observer_type
FROM noticias_monitoramento n
LEFT JOIN fontes_monitoramento f ON f.id = n.fonte_id
LEFT JOIN facebook_observer_sessions s ON s.id = n.observer_id
WHERE n.publicado_at > NOW() - INTERVAL '48 hours'
   OR n.coletado_at  > NOW() - INTERVAL '48 hours'
ORDER BY COALESCE(n.publicado_at, n.coletado_at) DESC;

NOTIFY pgrst, 'reload schema';
