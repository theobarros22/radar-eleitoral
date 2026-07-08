-- ============================================================
-- MIGRATION 047: Integridade definitiva de scores_territoriais.modelo_versao
-- Aplicada em producao em 2026-07-08 via Supabase MCP apply_migration
-- (nome remoto: fix_modelo_versao_integrity).
--
-- CAUSA RAIZ DO BUG:
--   - A coluna modelo_versao tinha DEFAULT 'v1'.
--   - A edge function calcular-scores fazia upsert SEM informar modelo_versao.
--   - Resultado: todo recalculo de score renascia com rotulo falso 'v1',
--     mesmo depois da migration 033 ter corrigido o historico.
--   - Alem disso, 963 registros orfaos 'v2.0-real-data' (campanha_id NULL,
--     inseridos manualmente em 18/06, sem origem em nenhum codigo do repo)
--     poluiam a tabela.
--
-- CORRECAO EM 4 PASSOS (nesta ordem):
-- ============================================================

-- 1. Corrigir as 40 linhas que renasceram como 'v1' apos a 033
--    (recalculadas por calcular-scores, que implementa o motor territorial_v0)
UPDATE scores_territoriais
SET modelo_versao = 'territorial_v0'
WHERE modelo_versao = 'v1';

-- 2. Remover os 963 registros orfaos 'v2.0-real-data'
DELETE FROM scores_territoriais
WHERE modelo_versao = 'v2.0-real-data' AND campanha_id IS NULL;

-- 3. Remover o DEFAULT mentiroso: sem versao explicita => erro imediato,
--    nunca mais rotulo silenciosamente inventado (principios P1/P2)
ALTER TABLE scores_territoriais ALTER COLUMN modelo_versao DROP DEFAULT;
ALTER TABLE scores_territoriais ALTER COLUMN modelo_versao SET NOT NULL;

-- 4. FK para o catalogo: so aceita versao registrada em modelos_score
ALTER TABLE modelos_score ADD CONSTRAINT uq_modelos_score_codigo UNIQUE (codigo);
ALTER TABLE scores_territoriais
  ADD CONSTRAINT fk_scores_modelo_versao
  FOREIGN KEY (modelo_versao) REFERENCES modelos_score(codigo);

-- VALIDACAO EXECUTADA EM PRODUCAO (2026-07-08):
--   SELECT modelo_versao, count(*) FROM scores_territoriais GROUP BY 1;
--     => territorial_v0 | 685  (unico rotulo restante)
--   INSERT com modelo_versao invalido  => ERRO 23503 (FK)      [OK]
--   INSERT sem modelo_versao           => ERRO 23502 (NOT NULL) [OK]
--
-- CONTRAPARTE NO CODIGO: calcular-scores/index.ts v17 agora grava
-- modelo_versao explicito (const MODELO_VERSAO = 'territorial_v0').
-- Qualquer motor novo DEVE registrar seu codigo em modelos_score antes
-- de gravar scores, ou o insert falha.
