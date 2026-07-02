-- Migration 021: Tabela de notícias monitoradas em tempo real
-- Armazena artigos coletados via RSS + scraping das fontes cadastradas

CREATE TABLE IF NOT EXISTS noticias_monitoramento (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  fonte_id                UUID REFERENCES fontes_monitoramento(id) ON DELETE SET NULL,
  sg_uf                   TEXT NOT NULL DEFAULT 'PR',
  titulo                  TEXT NOT NULL,
  resumo                  TEXT,
  url                     TEXT UNIQUE,
  url_imagem              TEXT,
  autor                   TEXT,
  publicado_at            TIMESTAMPTZ,
  coletado_at             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  tags                    TEXT[] DEFAULT '{}',
  municipios_mencionados  TEXT[] DEFAULT '{}',   -- ['Paranaguá', 'Curitiba']
  candidatos_mencionados  TEXT[] DEFAULT '{}',   -- ['Galo', 'Adriano Ramos']
  sentimento              TEXT CHECK (sentimento IN ('positivo','neutro','negativo','alerta')),
  relevancia_score        INTEGER DEFAULT 5 CHECK (relevancia_score BETWEEN 1 AND 10),
  processado_ia           BOOLEAN NOT NULL DEFAULT FALSE,
  resumo_ia               TEXT,                  -- resumo gerado pelo Gemini
  created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS noticias_uf_idx         ON noticias_monitoramento(sg_uf);
CREATE INDEX IF NOT EXISTS noticias_publicado_idx  ON noticias_monitoramento(publicado_at DESC);
CREATE INDEX IF NOT EXISTS noticias_sentimento_idx ON noticias_monitoramento(sentimento);
CREATE INDEX IF NOT EXISTS noticias_coletado_idx   ON noticias_monitoramento(coletado_at DESC);
CREATE INDEX IF NOT EXISTS noticias_municipios_idx ON noticias_monitoramento USING gin(municipios_mencionados);
CREATE INDEX IF NOT EXISTS noticias_candidatos_idx ON noticias_monitoramento USING gin(candidatos_mencionados);
CREATE INDEX IF NOT EXISTS noticias_ia_idx         ON noticias_monitoramento(processado_ia) WHERE processado_ia = FALSE;

ALTER TABLE noticias_monitoramento ENABLE ROW LEVEL SECURITY;
ALTER TABLE noticias_monitoramento FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "noticias_read" ON noticias_monitoramento;
CREATE POLICY "noticias_read" ON noticias_monitoramento
  FOR SELECT TO authenticated USING (TRUE);

-- View: últimas 50 notícias com alerta (denúncias, escândalos)
CREATE OR REPLACE VIEW vw_alertas_recentes AS
SELECT n.*, f.nome AS fonte_nome, f.tipo AS fonte_tipo
FROM noticias_monitoramento n
LEFT JOIN fontes_monitoramento f ON f.id = n.fonte_id
WHERE n.sentimento = 'alerta'
ORDER BY n.publicado_at DESC
LIMIT 50;

-- View: feed geral PR últimas 24h
CREATE OR REPLACE VIEW vw_feed_pr_recente AS
SELECT n.titulo, n.resumo, n.url, n.publicado_at, n.sentimento,
       n.municipios_mencionados, n.candidatos_mencionados,
       f.nome AS fonte, f.tipo AS tipo_fonte
FROM noticias_monitoramento n
LEFT JOIN fontes_monitoramento f ON f.id = n.fonte_id
WHERE n.sg_uf IN ('PR', 'BR')
  AND n.publicado_at > NOW() - INTERVAL '24 hours'
ORDER BY n.relevancia_score DESC, n.publicado_at DESC;
