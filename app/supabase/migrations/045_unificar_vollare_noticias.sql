-- ============================================
-- MIGRATION 045: Unificacao do experimento Vollare
-- ============================================
-- O experimento "Vollare Intelligence Command" criou tabelas paralelas
-- (vollare_campaigns, vollare_candidates, radar_news_feed, radar_social_feed)
-- que duplicam campanhas/candidato_perfil/noticias_monitoramento.
-- Esta migration incorpora o unico recurso novo (embedding vetorial para
-- dedup semantico de noticias) na tabela unificada e remove as paralelas.

-- pgvector para busca semantica / dedup de noticias
CREATE EXTENSION IF NOT EXISTS vector;

-- Embedding na tabela unificada de noticias (768 dims = text-embedding-004 do Gemini)
ALTER TABLE noticias_monitoramento
    ADD COLUMN IF NOT EXISTS embedding vector(768);

-- Indice para busca por similaridade (dedup semantico e busca)
CREATE INDEX IF NOT EXISTS noticias_embedding_idx
    ON noticias_monitoramento USING ivfflat (embedding vector_cosine_ops)
    WITH (lists = 100);

-- Migrar noticias coletadas no experimento (se as tabelas existirem neste banco)
DO $$
BEGIN
  IF to_regclass('public.radar_news_feed') IS NOT NULL THEN
    INSERT INTO noticias_monitoramento
        (sg_uf, titulo, resumo, url, autor, publicado_at, coletado_at, tags)
    SELECT
        'BR',
        title,
        content,
        source_url,
        source_name,
        published_at,
        COALESCE(created_at, NOW()),
        ARRAY['google_news', 'vollare_import']
    FROM radar_news_feed
    WHERE source_url IS NOT NULL
    ON CONFLICT (url) DO NOTHING;
  END IF;
END $$;

-- Remover as tabelas paralelas do experimento (filhas primeiro, por causa das FKs)
DROP TABLE IF EXISTS radar_social_feed;
DROP TABLE IF EXISTS radar_news_feed;
DROP TABLE IF EXISTS vollare_candidates;
DROP TABLE IF EXISTS vollare_campaigns;
