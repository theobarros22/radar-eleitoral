-- Migration 020: Espectro Ideológico dos Partidos
-- Classificação baseada em posicionamento histórico e acadêmico (IBPAD, FGV CPDOC, TSE)

CREATE TABLE IF NOT EXISTS partidos_espectro (
  id            SERIAL PRIMARY KEY,
  nr_partido    INTEGER NOT NULL UNIQUE,
  sg_partido    TEXT NOT NULL,
  nm_partido    TEXT NOT NULL,
  espectro      TEXT NOT NULL CHECK (espectro IN ('esquerda','centro-esquerda','centro','centro-direita','direita')),
  score         INTEGER NOT NULL CHECK (score BETWEEN 1 AND 10), -- 1=extrema-esq, 10=extrema-dir
  ativo_2026    BOOLEAN NOT NULL DEFAULT TRUE,
  observacoes   TEXT,
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ESQUERDA (score 1-3)
INSERT INTO partidos_espectro (nr_partido, sg_partido, nm_partido, espectro, score, observacoes) VALUES
(13,  'PT',       'Partido dos Trabalhadores',           'esquerda',         2, 'Maior partido da esquerda brasileira'),
(50,  'PSOL',     'Partido Socialismo e Liberdade',      'esquerda',         1, 'Esquerda radical'),
(65,  'PCdoB',    'Partido Comunista do Brasil',         'esquerda',         1, 'Partido comunista histórico'),
(80,  'UP',       'Unidade Popular',                     'esquerda',         1, NULL),
(16,  'PSTU',     'Partido Socialista dos Trabalhadores','esquerda',         1, NULL)

ON CONFLICT (nr_partido) DO UPDATE SET
  sg_partido=EXCLUDED.sg_partido, espectro=EXCLUDED.espectro, score=EXCLUDED.score, updated_at=NOW();

-- CENTRO-ESQUERDA (score 3-4)
INSERT INTO partidos_espectro (nr_partido, sg_partido, nm_partido, espectro, score, observacoes) VALUES
(40,  'PSB',      'Partido Socialista Brasileiro',       'centro-esquerda',  4, 'Partido do Galo em Paranagua 2024'),
(12,  'PDT',      'Partido Democrático Trabalhista',     'centro-esquerda',  4, 'Herdeiro do trabalhismo de Brizola'),
(18,  'REDE',     'Rede Sustentabilidade',               'centro-esquerda',  3, 'Marina Silva'),
(43,  'PV',       'Partido Verde',                       'centro-esquerda',  4, NULL),
(77,  'Solidariedade','Solidariedade',                   'centro-esquerda',  5, 'Centro-esquerda sindical'),
(23,  'CIDADANIA', 'Cidadania',                          'centro-esquerda',  5, NULL)

ON CONFLICT (nr_partido) DO UPDATE SET
  sg_partido=EXCLUDED.sg_partido, espectro=EXCLUDED.espectro, score=EXCLUDED.score, updated_at=NOW();

-- CENTRO (score 5)
INSERT INTO partidos_espectro (nr_partido, sg_partido, nm_partido, espectro, score, observacoes) VALUES
(15,  'MDB',      'Movimento Democrático Brasileiro',    'centro',           5, 'Partido do centro histórico'),
(45,  'PSDB',     'Partido da Social Democracia Brasileira','centro',        5, 'FHC, centro-liberal'),
(20,  'PODE',     'Podemos',                             'centro',           5, NULL),
(70,  'AVANTE',   'Avante',                              'centro',           5, NULL),
(35,  'PMB',      'Partido da Mulher Brasileira',        'centro',           5, NULL),
(36,  'AGIR',     'Agir',                                'centro',           5, NULL)

ON CONFLICT (nr_partido) DO UPDATE SET
  sg_partido=EXCLUDED.sg_partido, espectro=EXCLUDED.espectro, score=EXCLUDED.score, updated_at=NOW();

-- CENTRO-DIREITA (score 6-7)
INSERT INTO partidos_espectro (nr_partido, sg_partido, nm_partido, espectro, score, observacoes) VALUES
(55,  'PSD',      'Partido Social Democrático',          'centro-direita',   6, 'Maior partido do Congresso 2024'),
(11,  'PP',       'Progressistas',                       'centro-direita',   7, 'Histórico PPB/PDS/Arena'),
(10,  'Republicanos','Republicanos',                     'centro-direita',   7, 'Partido do prefeito Adriano Ramos (Paranaguá)'),
(44,  'UNIÃO',    'União Brasil',                        'centro-direita',   7, 'Fusão DEM+PSL'),
(25,  'DEM',      'Democratas',                          'centro-direita',   7, 'Incorporado ao União Brasil'),
(33,  'HB',       'Hora do Povo',                        'centro-direita',   6, NULL),
(90,  'PROS',     'Partido Republicano da Ordem Social', 'centro-direita',   6, NULL),
(30,  'NOVO',     'Novo',                                'centro-direita',   8, 'Liberal-conservador'),
(14,  'PTB',      'Partido Trabalhista Brasileiro',      'centro-direita',   7, NULL)

ON CONFLICT (nr_partido) DO UPDATE SET
  sg_partido=EXCLUDED.sg_partido, espectro=EXCLUDED.espectro, score=EXCLUDED.score, updated_at=NOW();

-- DIREITA (score 8-10)
INSERT INTO partidos_espectro (nr_partido, sg_partido, nm_partido, espectro, score, observacoes) VALUES
(22,  'PL',       'Partido Liberal',                     'direita',          9, 'Bolsonaro — maior partido do Brasil em filiados'),
(17,  'PSL',      'Partido Social Liberal',              'direita',          8, 'Incorporado ao União Brasil'),
(54,  'PPL',      'Partido Pátria Livre',                'direita',          9, NULL),
(51,  'PATRIOTA', 'Patriota',                            'direita',          9, NULL),
(52,  'PRD',      'Partido Renovação Democrática',       'direita',          8, 'Ex-Patriota/PRP'),
(28,  'PRB',      'Partido Republicano Brasileiro',      'direita',          8, NULL),
(56,  'PTC',      'Partido Trabalhista Cristão',         'direita',          8, NULL),
(19,  'PODE',     'Pode',                                'direita',          8, NULL)

ON CONFLICT (nr_partido) DO UPDATE SET
  sg_partido=EXCLUDED.sg_partido, espectro=EXCLUDED.espectro, score=EXCLUDED.score, updated_at=NOW();

-- INDEX
CREATE INDEX IF NOT EXISTS partidos_espectro_idx ON partidos_espectro(espectro);
CREATE INDEX IF NOT EXISTS partidos_espectro_nr_idx ON partidos_espectro(nr_partido);

-- VIEW: votos por espectro por zona (usa tse_votacao_secao + partidos_espectro)
CREATE OR REPLACE VIEW vw_espectro_por_zona AS
SELECT
  v.sg_uf,
  v.cd_municipio,
  v.nr_zona,
  pe.espectro,
  pe.score,
  SUM(v.qt_votos) AS total_votos,
  COUNT(DISTINCT v.nr_candidato) AS candidatos
FROM tse_votacao_secao v
JOIN partidos_espectro pe ON pe.sg_partido = v.sg_partido
GROUP BY v.sg_uf, v.cd_municipio, v.nr_zona, pe.espectro, pe.score;

-- VIEW: índice ideológico por zona (-100 esquerda / +100 direita)
CREATE OR REPLACE VIEW vw_indice_ideologico_zona AS
SELECT
  sg_uf,
  cd_municipio,
  nr_zona,
  SUM(total_votos * (score - 5)) / NULLIF(SUM(total_votos), 0) AS indice_ideologico,
  -- negativo = esquerda, positivo = direita
  CASE
    WHEN SUM(total_votos * (score - 5)) / NULLIF(SUM(total_votos), 0) < -1.5 THEN 'esquerda'
    WHEN SUM(total_votos * (score - 5)) / NULLIF(SUM(total_votos), 0) < -0.5 THEN 'centro-esquerda'
    WHEN SUM(total_votos * (score - 5)) / NULLIF(SUM(total_votos), 0) < 0.5  THEN 'centro'
    WHEN SUM(total_votos * (score - 5)) / NULLIF(SUM(total_votos), 0) < 1.5  THEN 'centro-direita'
    ELSE 'direita'
  END AS classificacao_zona,
  SUM(total_votos) AS total_votos_zona
FROM vw_espectro_por_zona
GROUP BY sg_uf, cd_municipio, nr_zona;

-- VIEW: mapa ideológico por município
CREATE OR REPLACE VIEW vw_indice_ideologico_municipio AS
SELECT
  sg_uf,
  cd_municipio,
  SUM(total_votos * (score - 5)) / NULLIF(SUM(total_votos), 0) AS indice_ideologico,
  CASE
    WHEN SUM(total_votos * (score - 5)) / NULLIF(SUM(total_votos), 0) < -1.5 THEN 'esquerda'
    WHEN SUM(total_votos * (score - 5)) / NULLIF(SUM(total_votos), 0) < -0.5 THEN 'centro-esquerda'
    WHEN SUM(total_votos * (score - 5)) / NULLIF(SUM(total_votos), 0) < 0.5  THEN 'centro'
    WHEN SUM(total_votos * (score - 5)) / NULLIF(SUM(total_votos), 0) < 1.5  THEN 'centro-direita'
    ELSE 'direita'
  END AS classificacao,
  SUM(total_votos) AS total_votos
FROM vw_espectro_por_zona
GROUP BY sg_uf, cd_municipio;
