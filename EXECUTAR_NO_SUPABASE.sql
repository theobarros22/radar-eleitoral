-- ============================================================
-- EXECUTAR NO SUPABASE SQL EDITOR
-- https://supabase.com/dashboard/project/oshiovjmopuyrxzborli/sql/new
-- Copie tudo, cole no editor, clique "Run" (Ctrl+Enter)
-- ============================================================

-- ================================================
-- MIGRATION 022 — Fix views espectro ideológico
-- ================================================

CREATE OR REPLACE VIEW vw_indice_ideologico_municipio AS
SELECT
  r.cd_municipio,
  MAX(r.nm_municipio) AS nm_municipio,
  r.sg_uf,
  ROUND(
    SUM(r.total_votos * (p.score - 5)) / NULLIF(SUM(r.total_votos), 0)::NUMERIC, 3
  ) AS indice_ideologico,
  SUM(r.total_votos) AS total_votos,
  COUNT(DISTINCT r.sg_partido) AS partidos_distintos,
  CASE
    WHEN ROUND(SUM(r.total_votos * (p.score - 5)) / NULLIF(SUM(r.total_votos), 0)::NUMERIC, 3) < -1.5 THEN 'Esquerda'
    WHEN ROUND(SUM(r.total_votos * (p.score - 5)) / NULLIF(SUM(r.total_votos), 0)::NUMERIC, 3) < -0.5 THEN 'Centro-Esquerda'
    WHEN ROUND(SUM(r.total_votos * (p.score - 5)) / NULLIF(SUM(r.total_votos), 0)::NUMERIC, 3) <  0.5 THEN 'Centro'
    WHEN ROUND(SUM(r.total_votos * (p.score - 5)) / NULLIF(SUM(r.total_votos), 0)::NUMERIC, 3) <  1.5 THEN 'Centro-Direita'
    ELSE 'Direita'
  END AS classificacao
FROM tse_votacao_zona r
JOIN partidos_espectro p ON p.sg_partido = r.sg_partido
WHERE r.ds_cargo = 'VEREADOR'
  AND r.total_votos > 0
GROUP BY r.cd_municipio, r.sg_uf;

CREATE OR REPLACE VIEW vw_espectro_por_zona AS
SELECT
  r.cd_municipio,
  r.nr_zona,
  r.sg_partido,
  p.score AS score_ideologico,
  p.espectro,
  r.sg_uf,
  SUM(r.total_votos) AS total_votos
FROM tse_votacao_zona r
JOIN partidos_espectro p ON p.sg_partido = r.sg_partido
WHERE r.ds_cargo = 'VEREADOR'
  AND r.total_votos > 0
GROUP BY r.cd_municipio, r.nr_zona, r.sg_partido, p.score, p.espectro, r.sg_uf;

CREATE OR REPLACE VIEW vw_indice_ideologico_zona AS
SELECT
  cd_municipio,
  nr_zona,
  sg_uf,
  ROUND(
    SUM(total_votos * (score_ideologico - 5)) / NULLIF(SUM(total_votos), 0)::NUMERIC, 3
  ) AS indice_ideologico,
  SUM(total_votos) AS total_votos,
  COUNT(DISTINCT sg_partido) AS partidos_distintos
FROM vw_espectro_por_zona
GROUP BY cd_municipio, nr_zona, sg_uf;

-- ================================================
-- MIGRATION 023 — Multi-observer Facebook
-- ================================================

ALTER TABLE facebook_observer_sessions
  ADD COLUMN IF NOT EXISTS observer_type  TEXT NOT NULL DEFAULT 'system'
    CHECK (observer_type IN ('system','candidate')),
  ADD COLUMN IF NOT EXISTS campanha_id    UUID REFERENCES campanhas(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS perfil_id_fb   TEXT,
  ADD COLUMN IF NOT EXISTS grupos_ids     TEXT[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS total_posts_coletados INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS ultima_varredura TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS ciclos_completos INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS erro_ultimo    TEXT;

UPDATE facebook_observer_sessions
SET observer_type = 'system',
    perfil_id_fb  = '61591528941612'
WHERE id = '77720cb1-745c-456a-8e44-31729519fd9e';

CREATE INDEX IF NOT EXISTS fb_obs_type_idx     ON facebook_observer_sessions(observer_type);
CREATE INDEX IF NOT EXISTS fb_obs_campanha_idx ON facebook_observer_sessions(campanha_id);

ALTER TABLE noticias_monitoramento
  ADD COLUMN IF NOT EXISTS observer_id UUID REFERENCES facebook_observer_sessions(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS origem      TEXT DEFAULT 'rss'
    CHECK (origem IN ('rss','facebook_group','facebook_page','manual','scraping'));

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

-- ============================================================
-- FIM — Esperado: "Success. No rows returned"
-- ============================================================
