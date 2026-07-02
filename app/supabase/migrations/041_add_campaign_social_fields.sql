-- Adiciona campos usados pelo onboarding e pela tela de configuração
-- sem quebrar os registros existentes.

ALTER TABLE campanhas
ADD COLUMN IF NOT EXISTS nm_municipio VARCHAR(200),
ADD COLUMN IF NOT EXISTS url_foto TEXT,
ADD COLUMN IF NOT EXISTS links_redes JSONB DEFAULT '{}'::jsonb;

UPDATE campanhas
SET links_redes = COALESCE(links_redes, '{}'::jsonb)
WHERE links_redes IS NULL;
