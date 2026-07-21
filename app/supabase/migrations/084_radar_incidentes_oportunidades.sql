-- 084: núcleo persistente do Radar de Incidentes e Oportunidades.
-- Sinal público não é fato confirmado. Publicação e mídia paga permanecem fora
-- desta migration e exigem aprovação humana/jurídica no fluxo da aplicação.

CREATE TABLE IF NOT EXISTS public.incidentes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campanha_id UUID NOT NULL REFERENCES public.campanhas(id) ON DELETE CASCADE,
  titulo TEXT NOT NULL,
  resumo TEXT,
  tema public.tema_territorial,
  bairro TEXT,
  municipio TEXT,
  sg_uf CHAR(2),
  classificacao TEXT NOT NULL DEFAULT 'observacao'
    CHECK (classificacao IN ('risco', 'oportunidade', 'observacao')),
  prioridade SMALLINT NOT NULL DEFAULT 5 CHECK (prioridade BETWEEN 1 AND 10),
  nivel_verificacao SMALLINT NOT NULL DEFAULT 0 CHECK (nivel_verificacao BETWEEN 0 AND 4),
  status TEXT NOT NULL DEFAULT 'triagem'
    CHECK (status IN ('triagem', 'verificando', 'aguarda_aprovacao', 'aprovado', 'arquivado', 'rejeitado')),
  risco_juridico SMALLINT NOT NULL DEFAULT 0 CHECK (risco_juridico BETWEEN 0 AND 10),
  criado_por UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_incidentes_campanha_status_prioridade
  ON public.incidentes (campanha_id, status, prioridade DESC, criado_em DESC);

CREATE TABLE IF NOT EXISTS public.incidente_evidencias (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  incidente_id UUID NOT NULL REFERENCES public.incidentes(id) ON DELETE CASCADE,
  inteligencia_territorial_id UUID REFERENCES public.inteligencia_territorial(id) ON DELETE SET NULL,
  titulo TEXT NOT NULL,
  url_fonte TEXT,
  fonte TEXT,
  publicado_em TIMESTAMPTZ,
  confianca NUMERIC(3,2) CHECK (confianca BETWEEN 0 AND 1),
  verificada BOOLEAN NOT NULL DEFAULT false,
  observacao_verificacao TEXT,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (incidente_id, inteligencia_territorial_id)
);

CREATE TABLE IF NOT EXISTS public.planos_resposta_incidente (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  incidente_id UUID NOT NULL REFERENCES public.incidentes(id) ON DELETE CASCADE,
  tipo_acao TEXT NOT NULL
    CHECK (tipo_acao IN ('monitorar', 'informar', 'explicar', 'vistoriar', 'propor', 'mobilizar', 'visitar', 'responder', 'contrapor', 'denunciar', 'nenhuma')),
  objetivo TEXT NOT NULL,
  orientacao TEXT,
  cta TEXT,
  requer_juridico BOOLEAN NOT NULL DEFAULT true,
  aprovado_por UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  aprovado_em TIMESTAMPTZ,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.incidente_decisoes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  incidente_id UUID NOT NULL REFERENCES public.incidentes(id) ON DELETE CASCADE,
  decisao TEXT NOT NULL CHECK (decisao IN ('criado', 'verificado', 'rejeitado', 'plano_criado', 'aprovado', 'arquivado')),
  justificativa TEXT,
  autor_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION public.atualizar_incidentes_atualizado_em()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.atualizado_em = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_incidentes_atualizado_em ON public.incidentes;
CREATE TRIGGER trg_incidentes_atualizado_em
  BEFORE UPDATE ON public.incidentes
  FOR EACH ROW EXECUTE FUNCTION public.atualizar_incidentes_atualizado_em();

DROP TRIGGER IF EXISTS trg_planos_resposta_incidente_atualizado_em ON public.planos_resposta_incidente;
CREATE TRIGGER trg_planos_resposta_incidente_atualizado_em
  BEFORE UPDATE ON public.planos_resposta_incidente
  FOR EACH ROW EXECUTE FUNCTION public.atualizar_incidentes_atualizado_em();

ALTER TABLE public.incidentes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.incidente_evidencias ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.planos_resposta_incidente ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.incidente_decisoes ENABLE ROW LEVEL SECURITY;

CREATE POLICY incidentes_ler_propria_campanha ON public.incidentes
  FOR SELECT TO authenticated
  USING (public.user_has_campaign_access(campanha_id));
CREATE POLICY incidentes_gerir_propria_campanha ON public.incidentes
  FOR ALL TO authenticated
  USING (public.user_campaign_role(campanha_id) IN ('admin', 'coordenador', 'marketing', 'juridico'))
  WITH CHECK (public.user_campaign_role(campanha_id) IN ('admin', 'coordenador', 'marketing', 'juridico'));

CREATE POLICY incidente_evidencias_ler_propria_campanha ON public.incidente_evidencias
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.incidentes i WHERE i.id = incidente_id AND public.user_has_campaign_access(i.campanha_id)));
CREATE POLICY incidente_evidencias_gerir_propria_campanha ON public.incidente_evidencias
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.incidentes i WHERE i.id = incidente_id AND public.user_campaign_role(i.campanha_id) IN ('admin', 'coordenador', 'marketing', 'juridico')))
  WITH CHECK (EXISTS (SELECT 1 FROM public.incidentes i WHERE i.id = incidente_id AND public.user_campaign_role(i.campanha_id) IN ('admin', 'coordenador', 'marketing', 'juridico')));

CREATE POLICY planos_resposta_ler_propria_campanha ON public.planos_resposta_incidente
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.incidentes i WHERE i.id = incidente_id AND public.user_has_campaign_access(i.campanha_id)));
CREATE POLICY planos_resposta_gerir_propria_campanha ON public.planos_resposta_incidente
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.incidentes i WHERE i.id = incidente_id AND public.user_campaign_role(i.campanha_id) IN ('admin', 'coordenador', 'marketing', 'juridico')))
  WITH CHECK (EXISTS (SELECT 1 FROM public.incidentes i WHERE i.id = incidente_id AND public.user_campaign_role(i.campanha_id) IN ('admin', 'coordenador', 'marketing', 'juridico')));

CREATE POLICY incidente_decisoes_ler_propria_campanha ON public.incidente_decisoes
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.incidentes i WHERE i.id = incidente_id AND public.user_has_campaign_access(i.campanha_id)));
CREATE POLICY incidente_decisoes_criar_propria_campanha ON public.incidente_decisoes
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.incidentes i WHERE i.id = incidente_id AND public.user_campaign_role(i.campanha_id) IN ('admin', 'coordenador', 'marketing', 'juridico')));

REVOKE ALL ON public.incidentes, public.incidente_evidencias, public.planos_resposta_incidente, public.incidente_decisoes FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.incidentes, public.incidente_evidencias, public.planos_resposta_incidente TO authenticated;
GRANT SELECT, INSERT ON public.incidente_decisoes TO authenticated;
