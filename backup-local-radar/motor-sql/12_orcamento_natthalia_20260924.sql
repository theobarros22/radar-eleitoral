-- Correção do orçamento da campanha Natthalia Paccola (24/09/2026)
-- Evidência:
--   * Gasto real Meta Ads já registrado em midia_fato_dia: R$ 31.581,00 (27/07 a 24/09) > R$ 20.000 armazenado.
--     Logo R$ 20.000 é impossível como orçamento total.
--   * Histórico de edição feito pela interface (campanha_perfil_historico, 06/09): 300000 -> 242 -> 242000 -> 242.
--     "242" aparece como digitação em milhares; 242000 é o único valor completo digitado por último.
--   * R$ 20.000 não tem registro no histórico (alteração fora da interface).
-- Rollback: rollback_orcamento_natthalia_20260924.sql
\set ON_ERROR_STOP on
BEGIN;
SELECT tgname FROM pg_trigger WHERE tgrelid = 'public.campanhas'::regclass AND NOT tgisinternal;
UPDATE public.campanhas SET orcamento = 242000.00
 WHERE id = 'da2be10c-39b1-4f10-91cc-c6df67db32d3' AND orcamento = 20000.00;
SELECT id, orcamento, meta_votos FROM public.campanhas WHERE id = 'da2be10c-39b1-4f10-91cc-c6df67db32d3';
SELECT campo, valor_anterior, valor_novo, alterado_em FROM public.campanha_perfil_historico
 WHERE campanha_id = 'da2be10c-39b1-4f10-91cc-c6df67db32d3' AND campo = 'orcamento' ORDER BY alterado_em DESC LIMIT 1;
COMMIT;
