-- Migration 018: Social Analytics — dados de redes sociais dos candidatos
-- Suporta: Meta (Facebook/Instagram), Google Ads, TikTok Ads

CREATE TABLE IF NOT EXISTS public.social_analytics (
  id              uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  campanha_id     uuid NOT NULL REFERENCES public.campanhas(id) ON DELETE CASCADE,
  plataforma      text NOT NULL CHECK (plataforma IN ('facebook', 'instagram', 'google_ads', 'tiktok', 'outro')),
  periodo_inicio  date NOT NULL,
  periodo_fim     date NOT NULL,

  -- Métricas de alcance
  alcance_total   bigint DEFAULT 0,
  impressoes      bigint DEFAULT 0,
  seguidores      bigint DEFAULT 0,
  novos_seguidores int DEFAULT 0,

  -- Métricas de engajamento
  engajamento_total  bigint DEFAULT 0,
  taxa_engajamento   numeric(6,4) DEFAULT 0,  -- ex: 0.0312 = 3.12%
  curtidas           bigint DEFAULT 0,
  comentarios        bigint DEFAULT 0,
  compartilhamentos  bigint DEFAULT 0,
  salvamentos        bigint DEFAULT 0,

  -- Métricas de tráfego pago
  cliques          bigint DEFAULT 0,
  ctr              numeric(6,4) DEFAULT 0,   -- click-through rate
  custo_total      numeric(12,2) DEFAULT 0,
  cpm              numeric(10,2) DEFAULT 0,  -- custo por mil impressões
  cpc              numeric(10,2) DEFAULT 0,  -- custo por clique
  conversoes       int DEFAULT 0,
  custo_conversao  numeric(10,2) DEFAULT 0,

  -- Dados brutos normalizados (JSON do arquivo original)
  dados_brutos     jsonb,

  -- Arquivo original
  arquivo_nome     text,
  arquivo_tipo     text, -- 'csv' | 'xlsx' | 'pdf'

  created_at       timestamptz DEFAULT now(),
  updated_at       timestamptz DEFAULT now()
);

-- Índices
CREATE INDEX idx_social_analytics_campanha ON public.social_analytics(campanha_id);
CREATE INDEX idx_social_analytics_plataforma ON public.social_analytics(plataforma);
CREATE INDEX idx_social_analytics_periodo ON public.social_analytics(periodo_inicio, periodo_fim);

-- Updated_at automático
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_social_analytics_updated_at
  BEFORE UPDATE ON public.social_analytics
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- RLS
ALTER TABLE public.social_analytics ENABLE ROW LEVEL SECURITY;

-- Usuário vê apenas dados da própria campanha
CREATE POLICY "social_analytics_select"
  ON public.social_analytics FOR SELECT
  USING (
    campanha_id IN (
      SELECT id FROM public.campanhas WHERE usuario_id = auth.uid()
    )
  );

CREATE POLICY "social_analytics_insert"
  ON public.social_analytics FOR INSERT
  WITH CHECK (
    campanha_id IN (
      SELECT id FROM public.campanhas WHERE usuario_id = auth.uid()
    )
  );

CREATE POLICY "social_analytics_delete"
  ON public.social_analytics FOR DELETE
  USING (
    campanha_id IN (
      SELECT id FROM public.campanhas WHERE usuario_id = auth.uid()
    )
  );

-- Admin vê tudo
CREATE POLICY "social_analytics_admin"
  ON public.social_analytics FOR ALL
  USING (
    EXISTS (SELECT 1 FROM public.usuarios WHERE id = auth.uid() AND papel = 'admin')
  );
