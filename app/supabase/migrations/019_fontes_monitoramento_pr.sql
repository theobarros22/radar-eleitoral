-- Migration 019: Fontes de monitoramento de notícias e redes sociais
-- Cobre PR inicialmente, expansível para qualquer UF

CREATE TABLE IF NOT EXISTS fontes_monitoramento (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sg_uf TEXT NOT NULL,                          -- 'PR', 'MG', 'BR' (nacional)
  tipo TEXT NOT NULL                            -- 'portal', 'jornal', 'oficial', 'facebook_group', 'facebook_profile', 'youtube', 'instagram'
    CHECK (tipo IN ('portal','jornal','oficial','facebook_group','facebook_profile','youtube','instagram','twitter','radio','tv')),
  nome TEXT NOT NULL,
  url TEXT,
  facebook_group_id TEXT,                       -- ID do grupo no Facebook
  facebook_page_id TEXT,                        -- ID da página no Facebook
  rss_url TEXT,                                 -- Feed RSS quando disponível
  tags TEXT[] DEFAULT '{}',                     -- ['politica','municipio:curitiba','vereador']
  relevancia INTEGER NOT NULL DEFAULT 5         -- 1-10 (10 = mais importante)
    CHECK (relevancia BETWEEN 1 AND 10),
  ativo BOOLEAN NOT NULL DEFAULT TRUE,
  observacoes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS fontes_sg_uf_idx ON fontes_monitoramento(sg_uf);
CREATE INDEX IF NOT EXISTS fontes_tipo_idx ON fontes_monitoramento(tipo);
CREATE INDEX IF NOT EXISTS fontes_ativo_idx ON fontes_monitoramento(ativo) WHERE ativo = TRUE;

-- Tabela de sessões de varredura (perfil observador FB)
CREATE TABLE IF NOT EXISTS facebook_observer_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  perfil_nome TEXT NOT NULL,
  perfil_url TEXT,
  cookies_encrypted TEXT,                       -- cookies criptografados (AES)
  grupos_monitorados TEXT[],                    -- IDs dos grupos
  ultima_varredura_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'pendente'       -- 'ativo', 'pausado', 'expirado', 'pendente'
    CHECK (status IN ('ativo','pausado','expirado','pendente')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- RLS
ALTER TABLE fontes_monitoramento ENABLE ROW LEVEL SECURITY;
ALTER TABLE fontes_monitoramento FORCE ROW LEVEL SECURITY;
ALTER TABLE facebook_observer_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE facebook_observer_sessions FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "fontes_authenticated_read" ON fontes_monitoramento;
CREATE POLICY "fontes_authenticated_read" ON fontes_monitoramento
  FOR SELECT TO authenticated USING (TRUE);

DROP POLICY IF EXISTS "fb_sessions_superadmin" ON facebook_observer_sessions;
CREATE POLICY "fb_sessions_superadmin" ON facebook_observer_sessions
  FOR ALL USING (
    (auth.jwt() -> 'app_metadata' ->> 'role') = 'superadmin'
  );

-- ===================================================
-- SEED: Fontes do Paraná
-- ===================================================

INSERT INTO fontes_monitoramento (sg_uf, tipo, nome, url, rss_url, tags, relevancia, observacoes) VALUES

-- PORTAIS E JORNAIS DIGITAIS PR
('PR', 'jornal',  'Gazeta do Povo',           'https://www.gazetadopovo.com.br',           'https://www.gazetadopovo.com.br/feeds/politica/', ARRAY['politica','curitiba','estadual'], 10, 'Principal jornal do PR'),
('PR', 'portal',  'Bem Paraná',                'https://www.bemparana.com.br',              NULL, ARRAY['politica','geral','pr'], 8, NULL),
('PR', 'portal',  'Band Paraná',               'https://bandab.com.br',                    'https://bandab.com.br/feed/', ARRAY['politica','tv','curitiba'], 8, NULL),
('PR', 'portal',  'RPC Notícias',              'https://g1.globo.com/pr/',                 'https://g1.globo.com/rss/g1/pr/', ARRAY['politica','globo','pr'], 9, 'Afiliada Globo PR'),
('PR', 'jornal',  'Folha de Londrina',         'https://www.folhadelondrina.com.br',        'https://www.folhadelondrina.com.br/feed.xml', ARRAY['politica','londrina','norte-pr'], 8, NULL),
('PR', 'portal',  'Plural Curitiba',           'https://www.plural.jor.br',                'https://www.plural.jor.br/feed/', ARRAY['politica','curitiba','progressista'], 7, NULL),
('PR', 'portal',  'Canal de Notícias Paraná',  'https://www.canaldenoticias.com.br',       NULL, ARRAY['politica','pr'], 6, NULL),
('PR', 'portal',  'Paraná Portal',             'https://paranaportal.uol.com.br',          'https://paranaportal.uol.com.br/feed/', ARRAY['politica','pr','uol'], 7, NULL),
('PR', 'portal',  'O Estado do Paraná',        'https://www.oestadodoparana.com.br',       'https://www.oestadodoparana.com.br/feed/', ARRAY['politica','pr','tradicional'], 7, NULL),
('PR', 'portal',  'Tribuna PR',                'https://www.tribunapr.com.br',             'https://www.tribunapr.com.br/feed/', ARRAY['politica','curitiba'], 7, NULL),
('PR', 'portal',  'Massa News',                'https://massanews.com',                    'https://massanews.com/feed/', ARRAY['politica','pr','popular'], 6, NULL),
('PR', 'tv',      'TV Paraná Turismo',         'https://tvparanaturismo.com.br',           NULL, ARRAY['turismo','estado'], 4, NULL),

-- INTERIOR DO PR
('PR', 'portal',  'O Diário de Maringá',       'https://www.odiario.com',                  'https://www.odiario.com/rss/', ARRAY['politica','maringa','noroeste-pr'], 8, NULL),
('PR', 'portal',  'Umuarama Ilustrado',        'https://www.umuaramailustrado.com.br',     NULL, ARRAY['politica','umuarama','noroeste-pr'], 6, NULL),
('PR', 'portal',  'Diário dos Campos (PG)',    'https://www.diariodoscampos.com.br',       NULL, ARRAY['politica','ponta-grossa','campos-gerais'], 7, NULL),
('PR', 'portal',  'Folha de Foz',              'https://www.folhaoeste.com.br',            NULL, ARRAY['politica','foz-do-iguacu','oeste-pr'], 7, NULL),
('PR', 'portal',  'CGN Cascavel',              'https://cgn.inf.br',                       'https://cgn.inf.br/feed/', ARRAY['politica','cascavel','oeste-pr'], 7, NULL),

-- FONTES OFICIAIS PR
('PR', 'oficial', 'TRE-PR',                    'https://www.tre-pr.jus.br',               NULL, ARRAY['eleitoral','oficial','tre'], 10, 'Tribunal Regional Eleitoral do Paraná'),
('PR', 'oficial', 'ALEP (Assembleia Legislativa PR)', 'https://www.alep.pr.gov.br',       NULL, ARRAY['legislativo','estadual','pr'], 9, NULL),
('PR', 'oficial', 'Governo do Paraná',         'https://www.aen.pr.gov.br',               'https://www.aen.pr.gov.br/rss/', ARRAY['executivo','estadual','pr'], 9, NULL),
('PR', 'oficial', 'Prefeitura de Curitiba',    'https://www.curitiba.pr.gov.br',          NULL, ARRAY['municipal','curitiba','executivo'], 8, NULL),
('PR', 'oficial', 'Câmara Municipal Curitiba', 'https://www.cmc.pr.gov.br',               NULL, ARRAY['municipal','curitiba','legislativo'], 8, NULL),
('PR', 'oficial', 'IBGE Paraná',               'https://cidades.ibge.gov.br/brasil/pr',   NULL, ARRAY['dados','ibge','demografico'], 7, NULL),

-- NACIONAIS COM COBERTURA PR
('BR', 'jornal',  'Folha de S.Paulo (PR)',     'https://www1.folha.uol.com.br',           'https://feeds.folha.uol.com.br/poder/rss091.xml', ARRAY['nacional','politica','eleicoes'], 9, NULL),
('BR', 'jornal',  'UOL Eleições',              'https://eleicoes.uol.com.br',             NULL, ARRAY['nacional','eleicoes','geral'], 9, NULL),
('BR', 'portal',  'G1 Política',               'https://g1.globo.com/politica/',          'https://g1.globo.com/rss/g1/politica/', ARRAY['nacional','politica','globo'], 10, NULL),
('BR', 'portal',  'CNN Brasil Política',       'https://www.cnnbrasil.com.br/politica/',  NULL, ARRAY['nacional','politica'], 9, NULL),
('BR', 'portal',  'Metrópoles Política',       'https://www.metropoles.com/politica/',    'https://www.metropoles.com/feed/', ARRAY['nacional','politica'], 8, NULL),

-- FACEBOOK GROUPS PR (para monitoramento via perfil observador)
('PR', 'facebook_group', 'Política Paraná Notícias',   NULL, NULL, ARRAY['politica','pr','facebook','grupos'], 8, 'Grupo de noticias politicas PR'),
('PR', 'facebook_group', 'Eleições Curitiba 2026',     NULL, NULL, ARRAY['eleicoes','curitiba','facebook'], 9, 'Grupo de eleicoes municipais CWB'),
('PR', 'facebook_group', 'Fatos e Denúncias Curitiba', NULL, NULL, ARRAY['denuncia','curitiba','facebook'], 8, NULL),
('PR', 'facebook_group', 'Paraná Político',            NULL, NULL, ARRAY['politica','pr','facebook'], 7, NULL),
('PR', 'facebook_group', 'Vereadores de Curitiba',     NULL, NULL, ARRAY['vereadores','curitiba','facebook'], 8, NULL),
('PR', 'facebook_group', 'Londrina Política',          NULL, NULL, ARRAY['politica','londrina','facebook'], 7, NULL),
('PR', 'facebook_group', 'Maringá em Debate',          NULL, NULL, ARRAY['politica','maringa','facebook'], 7, NULL),
('PR', 'facebook_group', 'Cascavel Notícias',          NULL, NULL, ARRAY['politica','cascavel','facebook'], 6, NULL),
('PR', 'facebook_group', 'Denúncias Foz do Iguaçu',   NULL, NULL, ARRAY['denuncia','foz','facebook'], 6, NULL),
('PR', 'facebook_group', 'Ponta Grossa em Foco',       NULL, NULL, ARRAY['politica','ponta-grossa','facebook'], 6, NULL)

ON CONFLICT DO NOTHING;
