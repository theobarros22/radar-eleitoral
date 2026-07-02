CREATE TABLE IF NOT EXISTS noticias_monitoramento (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  fonte_id              UUID REFERENCES fontes_monitoramento(id) ON DELETE SET NULL,
  sg_uf                 TEXT NOT NULL DEFAULT 'PR',
  titulo                TEXT NOT NULL,
  resumo                TEXT,
  url                   TEXT UNIQUE,
  url_imagem            TEXT,
  autor                 TEXT,
  publicado_at          TIMESTAMPTZ,
  coletado_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  tags                  TEXT[] DEFAULT '{}',
  municipios_mencionados TEXT[] DEFAULT '{}',
  candidatos_mencionados TEXT[] DEFAULT '{}',
  sentimento            TEXT CHECK (sentimento IN ('positivo','neutro','negativo','alerta')),
  relevancia_score      INTEGER DEFAULT 5 CHECK (relevancia_score BETWEEN 1 AND 10),
  processado_ia         BOOLEAN NOT NULL DEFAULT FALSE,
  resumo_ia             TEXT,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS noticias_publicado_idx   ON noticias_monitoramento(publicado_at DESC);
CREATE INDEX IF NOT EXISTS noticias_sentimento_idx  ON noticias_monitoramento(sentimento);
CREATE INDEX IF NOT EXISTS noticias_municipios_idx  ON noticias_monitoramento USING gin(municipios_mencionados);
CREATE INDEX IF NOT EXISTS noticias_candidatos_idx  ON noticias_monitoramento USING gin(candidatos_mencionados);

ALTER TABLE noticias_monitoramento ENABLE ROW LEVEL SECURITY;
ALTER TABLE noticias_monitoramento FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "noticias_read" ON noticias_monitoramento;
CREATE POLICY "noticias_read" ON noticias_monitoramento FOR SELECT TO authenticated USING (TRUE);
