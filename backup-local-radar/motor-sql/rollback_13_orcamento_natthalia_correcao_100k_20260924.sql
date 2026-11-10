-- Rollback: volta o orçamento da Natthalia para R$ 242.000,00 (valor anterior
-- a esta correção de 24/09/2026).
\set ON_ERROR_STOP on
BEGIN;

UPDATE public.campanhas SET orcamento = 242000.00
 WHERE id = 'da2be10c-39b1-4f10-91cc-c6df67db32d3' AND orcamento = 100000.00;

INSERT INTO public.campanha_perfil_historico (id, campanha_id, campo, valor_anterior, valor_novo, alterado_em)
VALUES (gen_random_uuid(), 'da2be10c-39b1-4f10-91cc-c6df67db32d3', 'orcamento', '100000.00'::jsonb, '242000.00'::jsonb, now());

COMMIT;
