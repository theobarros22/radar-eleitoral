-- 29 (24/09/2026): planos e recomendacoes consultaveis dentro do painel.
-- Pedido do Theo: os planos que o Claude entrega (ex.: plano de escalada da
-- Natthalia, mensagem pro Thiago) tem que aparecer no proprio programa, na
-- janela vazia da direita da Secao B, sem precisar abrir arquivo ou historico
-- de conversa.
--
-- Objetos novos:
--   campanha_planos                          -- texto dos planos (markdown), por campanha
--   fn_radar2_planos_campanha(uuid)          -- leitura dos planos (painel)
--   fn_radar2_plano_escalada_acompanhamento(uuid) -- alvo x gasto real por dia, ao vivo
--   fn_radar2_alertas_campanha(uuid)         -- alertas do dia so da campanha pedida
--
-- Seguranca: tabela sem acesso direto para anon/authenticated (mesmo contrato
-- da Secao F); leitura so pelas RPCs SECURITY DEFINER, com p_campanha_id
-- obrigatorio (sem default) -- nunca devolve planos de campanhas misturadas.
-- Tudo somente leitura: nenhuma RPC nova escreve nada.
--
-- Rollback: rollback_29_planos_campanha_painel_20260924.sql

\set ON_ERROR_STOP on
BEGIN;

CREATE TABLE public.campanha_planos (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campanha_id   uuid NOT NULL REFERENCES public.campanhas(id) ON DELETE CASCADE,
  slug          text NOT NULL CHECK (slug ~ '^[a-z0-9-]+$'),
  titulo        text NOT NULL,
  categoria     text NOT NULL CHECK (categoria IN ('plano','mensagem','diagnostico','guia')),
  resumo        text,
  conteudo_md   text NOT NULL,
  bloco_ao_vivo text CHECK (bloco_ao_vivo IN ('plano_escalada','alertas_dia')),
  status        text NOT NULL DEFAULT 'vigente' CHECK (status IN ('vigente','substituido','arquivado')),
  ordem         integer NOT NULL DEFAULT 100,
  autor         text NOT NULL,
  aprovado_por  text,
  criado_em     timestamptz NOT NULL DEFAULT now(),
  atualizado_em timestamptz NOT NULL DEFAULT now(),
  UNIQUE (campanha_id, slug)
);

REVOKE ALL ON public.campanha_planos FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.fn_radar2_planos_campanha(p_campanha_id uuid)
RETURNS TABLE(slug text, titulo text, categoria text, resumo text, conteudo_md text,
              bloco_ao_vivo text, status text, ordem integer, autor text,
              aprovado_por text, atualizado_em timestamptz)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT p.slug, p.titulo, p.categoria, p.resumo, p.conteudo_md, p.bloco_ao_vivo,
         p.status, p.ordem, p.autor, p.aprovado_por, p.atualizado_em
  FROM public.campanha_planos p
  WHERE p.campanha_id = p_campanha_id
    AND p.status <> 'arquivado'
  ORDER BY (p.status = 'vigente') DESC, p.ordem, p.atualizado_em DESC;
$function$;

-- Alvo x gasto real por dia. Gasto real sempre com grao='posicionamento'
-- (a outra granularidade se sobrepoe em 09-12/09 e dobraria o valor).
CREATE OR REPLACE FUNCTION public.fn_radar2_plano_escalada_acompanhamento(p_campanha_id uuid)
RETURNS TABLE(data date, gasto_alvo numeric, gasto_real numeric, pct_alvo numeric, situacao text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
  WITH real AS (
    SELECT f.data, sum(f.gasto) AS g
    FROM public.midia_fato_dia f
    JOIN public.midia_conta mc ON mc.id = f.conta_id
    WHERE mc.campanha_id = p_campanha_id
      AND f.grao = 'posicionamento'
    GROUP BY f.data
  )
  SELECT p.data,
         p.gasto_alvo,
         round(r.g, 2),
         CASE WHEN r.g IS NOT NULL AND p.gasto_alvo > 0 THEN round(r.g / p.gasto_alvo * 100) END,
         CASE WHEN p.data > current_date THEN 'futuro'
              WHEN p.data = current_date THEN 'hoje (parcial)'
              WHEN r.g IS NULL THEN 'sem dado'
              WHEN r.g < p.gasto_alvo * 0.85 THEN 'abaixo'
              WHEN r.g > p.gasto_alvo * 1.15 THEN 'acima'
              ELSE 'no alvo' END
  FROM public.midia_plano_escalada p
  LEFT JOIN real r ON r.data = p.data
  WHERE p.campanha_id = p_campanha_id
  ORDER BY p.data;
$function$;

-- Alertas do dia so da campanha pedida. fn_radar2_alertas_diarios() devolve
-- o nome_candidato na coluna "campanha" (unico entre as campanhas hoje).
CREATE OR REPLACE FUNCTION public.fn_radar2_alertas_campanha(p_campanha_id uuid)
RETURNS TABLE(severidade text, tipo text, mensagem text)
LANGUAGE sql
VOLATILE
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT a.severidade, a.tipo, a.mensagem
  FROM public.fn_radar2_alertas_diarios() a
  JOIN public.campanhas c ON c.nome_candidato = a.campanha
  WHERE c.id = p_campanha_id
  ORDER BY CASE a.severidade WHEN 'ALTA' THEN 1 WHEN 'MEDIA' THEN 2 WHEN 'BAIXA' THEN 3 ELSE 4 END, a.tipo;
$function$;

REVOKE ALL ON FUNCTION public.fn_radar2_planos_campanha(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.fn_radar2_plano_escalada_acompanhamento(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.fn_radar2_alertas_campanha(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.fn_radar2_planos_campanha(uuid) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.fn_radar2_plano_escalada_acompanhamento(uuid) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.fn_radar2_alertas_campanha(uuid) TO anon, authenticated, service_role;

COMMIT;

NOTIFY pgrst, 'reload schema';
