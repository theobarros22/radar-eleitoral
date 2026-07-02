-- ============================================================
-- SEED: Campanha de teste para o Radar Eleitoral
-- Rodar no SQL Editor do Supabase
-- ============================================================

-- Criar um user fake para testes (bypass auth.users FK)
INSERT INTO auth.users (id, email, raw_user_meta_data, role, aud, created_at, updated_at)
VALUES (
  'a0000000-0000-0000-0000-000000000001',
  'teste@radareleitoral.dev',
  '{"name": "Teste Radar"}',
  'authenticated',
  'authenticated',
  NOW(),
  NOW()
)
ON CONFLICT (id) DO NOTHING;

-- Criar campanha de teste em Maricá/RJ
INSERT INTO campanhas (id, user_id, nome_candidato, cargo, sg_uf, sg_partido, nr_candidato, status)
VALUES (
  'c0000000-0000-0000-0000-000000000001',
  'a0000000-0000-0000-0000-000000000001',
  'CANDIDATO TESTE RADAR',
  'Deputado Federal',
  'RJ',
  'TEST',
  '99',
  'ativa'
)
ON CONFLICT (id) DO NOTHING;

-- Vincular território: Maricá/RJ
INSERT INTO campanha_territorios (campanha_id, cd_municipio, nm_municipio, sg_uf, ativo)
VALUES (
  'c0000000-0000-0000-0000-000000000001',
  33025, -- código IBGE de Maricá
  'Maricá',
  'RJ',
  true
)
ON CONFLICT DO NOTHING;

-- Criar unique index para upsert de notícias
CREATE UNIQUE INDEX IF NOT EXISTS idx_intel_url_unica
ON inteligencia_territorial(campanha_id, url_fonte)
WHERE url_fonte IS NOT NULL;

-- Verificar
SELECT id, nome_candidato, cargo, sg_uf, status FROM campanhas WHERE id = 'c0000000-0000-0000-0000-000000000001';
