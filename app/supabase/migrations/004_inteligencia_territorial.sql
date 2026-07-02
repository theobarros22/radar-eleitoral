-- ============================================================
-- INTELIGÊNCIA TERRITORIAL — Notícias e dores locais
-- Cada registro = 1 notícia/relato classificado por tema
-- ============================================================

CREATE TYPE tema_territorial AS ENUM (
  'educacao',
  'saude',
  'seguranca',
  'saneamento',
  'transporte',
  'economia',
  'meio_ambiente',
  'habitacao',
  'cultura_lazer',
  'politica'
);

CREATE TYPE sentimento_tipo AS ENUM (
  'positivo',
  'negativo',
  'neutro'
);

CREATE TABLE inteligencia_territorial (
  id              UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  campanha_id     UUID NOT NULL REFERENCES campanhas(id) ON DELETE CASCADE,

  -- Dados da notícia
  titulo          TEXT NOT NULL,
  resumo          TEXT,
  fonte           TEXT NOT NULL,           -- "Google News", "O Maricá", "Diário Oficial", etc.
  url_fonte       TEXT,
  data_publicacao TIMESTAMPTZ,

  -- Classificação IA (Gemini)
  tema            tema_territorial NOT NULL,
  sentimento      sentimento_tipo NOT NULL DEFAULT 'neutro',
  urgencia        SMALLINT NOT NULL DEFAULT 5 CHECK (urgencia BETWEEN 1 AND 10),
  palavras_chave  TEXT[],

  -- Geolocalização
  bairro          TEXT,
  municipio       TEXT NOT NULL,
  sg_uf           CHAR(2) NOT NULL,
  latitude        DOUBLE PRECISION,
  longitude       DOUBLE PRECISION,
  raio_metros     INT DEFAULT 500,         -- raio de influência da notícia

  -- Vínculo opcional com local de votação
  local_votacao_id UUID REFERENCES tse_locais_votacao(id),

  -- Metadados
  processado_por  TEXT DEFAULT 'gemini',
  confianca       REAL DEFAULT 0.8 CHECK (confianca BETWEEN 0 AND 1),
  ativo           BOOLEAN DEFAULT true,
  criado_em       TIMESTAMPTZ DEFAULT NOW(),
  atualizado_em   TIMESTAMPTZ DEFAULT NOW()
);

-- Índices para queries do mapa
CREATE INDEX idx_intel_campanha ON inteligencia_territorial(campanha_id);
CREATE INDEX idx_intel_tema ON inteligencia_territorial(tema);
CREATE INDEX idx_intel_municipio ON inteligencia_territorial(municipio, sg_uf);
CREATE INDEX idx_intel_geo ON inteligencia_territorial(latitude, longitude) WHERE latitude IS NOT NULL;
CREATE INDEX idx_intel_urgencia ON inteligencia_territorial(urgencia DESC) WHERE ativo = true;

-- Trigger para atualizado_em
CREATE TRIGGER trg_intel_updated
  BEFORE UPDATE ON inteligencia_territorial
  FOR EACH ROW EXECUTE FUNCTION update_atualizado_em();

-- RLS
ALTER TABLE inteligencia_territorial ENABLE ROW LEVEL SECURITY;

CREATE POLICY "intel_read_own" ON inteligencia_territorial
  FOR SELECT USING (
    campanha_id IN (SELECT id FROM campanhas WHERE user_id = auth.uid())
  );

CREATE POLICY "intel_insert_own" ON inteligencia_territorial
  FOR INSERT WITH CHECK (
    campanha_id IN (SELECT id FROM campanhas WHERE user_id = auth.uid())
  );
