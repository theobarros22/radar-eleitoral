-- D1 PREFLIGHT (SOMENTE LEITURA — regra D1 §4). Rodar no Supabase ANTES da 035.
-- Nada de CREATE/ALTER/INSERT/UPDATE/DELETE/DROP/TRUNCATE aqui.
SELECT current_database() AS banco, current_user AS usuario;
-- confirmar projeto correto (esperado conter 'oshiovjmopuyrxzborli' no host — verificar fora do SQL)
SELECT count(*) AS total_votacao FROM tse_votacao_secao;
SELECT ano_eleicao, count(*) FROM tse_votacao_secao GROUP BY 1 ORDER BY 1;
SELECT sg_uf, count(*) FROM tse_votacao_secao GROUP BY 1 ORDER BY 1;
-- cd_cargo existe? (espera-se ausente ANTES da 035)
SELECT column_name, data_type FROM information_schema.columns
 WHERE table_name='tse_votacao_secao' ORDER BY ordinal_position;
-- migrations já registradas (se a tabela existir no schema supabase_migrations)
SELECT version, name FROM supabase_migrations.schema_migrations ORDER BY version DESC LIMIT 20;
-- índices e dependências
SELECT indexname FROM pg_indexes WHERE tablename='tse_votacao_secao';
