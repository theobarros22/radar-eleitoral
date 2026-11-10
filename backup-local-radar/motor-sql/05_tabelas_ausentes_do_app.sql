-- ============================================================
-- Tabelas que o CODIGO do Radar Eleitoral usa mas que nunca
-- foram criadas no banco (nem local, nem na nuvem).
-- Efeito hoje: 3 telas retornam vazio e a geracao de narrativa
-- perde o resultado silenciosamente.
-- Colunas derivadas do proprio codigo que le/grava nelas.
-- Criado em 05/09/2026.
-- ============================================================

-- 1) narratives
--    Escrita por: supabase/functions/generate-narrative/index.ts:152
--    Lida por:    src/routes/config/index.tsx:286 (contador de narrativas)
CREATE TABLE IF NOT EXISTS public.narratives (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campanha_id uuid NOT NULL REFERENCES public.campanhas(id) ON DELETE CASCADE,
  tipo text NOT NULL,
  titulo text NOT NULL,
  conteudo text,
  tom text,
  tema text,
  territorio text,
  sg_uf character(2),
  prompt_usado text,
  risco_politico smallint DEFAULT 0,
  risco_juridico smallint DEFAULT 0,
  risco_comunicacional smallint DEFAULT 0,
  compliance_status text DEFAULT 'aguardando_validacao',
  salvo_biblioteca boolean DEFAULT false,
  metadata jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_narratives_campanha ON public.narratives (campanha_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_narratives_compliance ON public.narratives (compliance_status) WHERE compliance_status <> 'aprovado';
COMMENT ON TABLE public.narratives IS 'Narrativas geradas por IA. Criada em 05/09/2026 - o codigo gravava aqui desde sempre, mas a tabela nao existia e o insert falhava em silencio.';

-- 2) library_assets
--    Escrita por: supabase/functions/generate-narrative/index.ts:181
CREATE TABLE IF NOT EXISTS public.library_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campanha_id uuid NOT NULL REFERENCES public.campanhas(id) ON DELETE CASCADE,
  titulo text NOT NULL,
  tipo text,
  tema text,
  territorio text,
  sg_uf character(2),
  conteudo text,
  origem text,
  origem_id uuid,
  risco_politico smallint DEFAULT 0,
  risco_juridico smallint DEFAULT 0,
  risco_comunicacional smallint DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_library_assets_campanha ON public.library_assets (campanha_id, created_at DESC);
COMMENT ON TABLE public.library_assets IS 'Biblioteca de pecas salvas. Criada em 05/09/2026 pelo mesmo motivo de narratives.';

-- 3) performance_redes_sociais
--    Lida e gravada por: src/hooks/useRedesSociais.ts
--    Nao confundir com social_analytics (metricas de midia paga por periodo).
--    Esta aqui e o retrato de seguidores/alcance/engajamento por plataforma.
CREATE TABLE IF NOT EXISTS public.performance_redes_sociais (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campanha_id uuid NOT NULL REFERENCES public.campanhas(id) ON DELETE CASCADE,
  plataforma text NOT NULL,
  seguidores bigint DEFAULT 0,
  alcance bigint DEFAULT 0,
  engajamento numeric DEFAULT 0,
  distribuicao_idade jsonb DEFAULT '{}'::jsonb,
  relatorio_postagens jsonb DEFAULT '[]'::jsonb,
  dados_analise jsonb DEFAULT '{}'::jsonb,
  coletado_em timestamptz NOT NULL DEFAULT now(),
  atualizado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT performance_redes_sociais_campanha_plataforma_key UNIQUE (campanha_id, plataforma)
);
COMMENT ON TABLE public.performance_redes_sociais IS 'Retrato por plataforma (seguidores/alcance/engajamento). Criada em 05/09/2026 - o hook useRedesSociais fazia upsert com onConflict campanha_id,plataforma numa tabela inexistente.';
