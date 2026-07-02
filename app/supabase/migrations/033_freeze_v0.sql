-- ============================================================
-- MIGRATION 033: Congelamento do Modelo v0 + classificação de origem
-- Radar Eleitoral | Volare Intelligence | Ciclo A
-- Aplicar: Antigravity (staging → prod). NÃO destrutiva.
-- NÃO altera valores de score. Apenas rotula e cataloga.
-- ============================================================

-- ── 1. Registrar v0 no catálogo de modelos ───────────────────
INSERT INTO modelos_score (codigo, nome, versao, descricao, status, formula_json, criado_por)
VALUES
('territorial_v0', 'Modelo Territorial v0 (congelado)', '0.0',
 'Modelo legado. IOC=score_medio; IAT=0.8*score_medio; risco=100-score_medio; '
 'prioridade=combinacao linear de score_medio. Colinearidade ~85%. '
 'Ver docs/MODEL_AUDIT_V0.md. NÃO usar como referência de acurácia.',
 'deprecated',
 jsonb_build_object(
   'ioc','score_medio',
   'iat','0.80*score_medio',
   'risco','100-score_medio',
   'cvp','degraus(total_votos_proxy)',
   'concorrencia','constante=30',
   'score_prioridade','0.40*ioc+0.25*iat+0.15*score_medio+0.10*(100-risco)+0.10*70',
   'fonte','migration_028_seed_scores_natthalia'
 ),
 'claude_auditoria'),
('receptividade_proxy_v0', 'Receptividade Proxy SP v0', '1.0',
 'Pesos partidários atribuídos manualmente; normalização por MAX(votos_ponderados) global '
 '(dominada por volume). Construída sobre SP 2024 (vazamento de alvo para previsões 2024). '
 'Ver docs/MODEL_AUDIT_V0.md Achados 4 e 7.',
 'deprecated',
 jsonb_build_object('fonte','migration_027_receptividade_proxy','pesos','manuais_hipotese'),
 'claude_auditoria')
ON CONFLICT (codigo) DO NOTHING;

-- ── 2. Rotular scores existentes como v0 (sem mudar valores) ──
UPDATE scores_territoriais
SET modelo_versao = 'territorial_v0'
WHERE modelo_versao IS NULL OR modelo_versao = 'v1';
-- nota: o DEFAULT 'v1' da migration 004 era rótulo enganoso; aqui corrigimos a etiqueta, não o dado.

-- ── 3. Classificar origem das recomendações (Achado 6) ───────
-- Adiciona colunas de origem se ainda não existirem (não destrutivo).
ALTER TABLE recomendacoes ADD COLUMN IF NOT EXISTS origem      TEXT;
ALTER TABLE recomendacoes ADD COLUMN IF NOT EXISTS autor_tipo  TEXT;

-- Tudo que existe hoje foi inserido manualmente via migration 030.
UPDATE recomendacoes
SET origem = COALESCE(origem, 'manual'),
    autor_tipo = COALESCE(autor_tipo, 'humano')
WHERE origem IS NULL;

-- Constraint de valores válidos (aplicada após backfill).
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'recomendacoes_origem_chk') THEN
    ALTER TABLE recomendacoes
      ADD CONSTRAINT recomendacoes_origem_chk
      CHECK (origem IN ('manual','regra','modelo','ia'));
  END IF;
END$$;

COMMENT ON COLUMN recomendacoes.origem IS
 'manual=escrita por humano; regra=heurística determinística; modelo=score calculado; ia=geração por LLM. '
 'NUNCA exibir origem=manual como descoberta do modelo.';

-- ── 4. Verificação (não destrutiva) ──────────────────────────
SELECT 'modelos registrados' AS check, COUNT(*) FROM modelos_score
UNION ALL
SELECT 'scores rotulados v0', COUNT(*) FROM scores_territoriais WHERE modelo_versao = 'territorial_v0'
UNION ALL
SELECT 'recomendacoes manuais', COUNT(*) FROM recomendacoes WHERE origem = 'manual';
