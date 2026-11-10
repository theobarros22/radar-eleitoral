-- Correção do orçamento da campanha Natthalia Paccola (24/09/2026, mesmo dia
-- da correção anterior para R$ 242.000).
--
-- Fonte: confirmação direta do Theo Barros no chat, 24/09/2026 --
--   "O ORÇAMENTO DELA PARA TRÁFEGO É DE 100 MIL O TOTAL SÓ PARA O TRAFEGO PAGO"
--
-- R$ 242.000 era uma DEDUÇÃO minha (histórico de edição da interface),
-- sinalizada explicitamente como precisando de confirmação do Theo -- ele
-- confirmou um valor diferente. R$ 100.000 agora é o valor AUTORITATIVO
-- (declarado por ele, não deduzido).
--
-- Cadeia completa do campo orcamento nesta campanha: 20.000 (pré-sessão,
-- impossível -- gasto real já ultrapassava) -> 242.000 (minha dedução,
-- 24/09 cedo) -> 100.000 (confirmação do Theo, 24/09).
--
-- Rollback: rollback_13_orcamento_natthalia_correcao_100k_20260924.sql

\set ON_ERROR_STOP on
BEGIN;

UPDATE public.campanhas SET orcamento = 100000.00
 WHERE id = 'da2be10c-39b1-4f10-91cc-c6df67db32d3' AND orcamento = 242000.00;

INSERT INTO public.campanha_perfil_historico (id, campanha_id, campo, valor_anterior, valor_novo, alterado_em)
VALUES (gen_random_uuid(), 'da2be10c-39b1-4f10-91cc-c6df67db32d3', 'orcamento', '242000.00'::jsonb, '100000.00'::jsonb, now());

SELECT id, orcamento, meta_votos FROM public.campanhas WHERE id = 'da2be10c-39b1-4f10-91cc-c6df67db32d3';

COMMIT;
