-- Rollback: volta o orçamento da Natthalia ao valor anterior à correção de 24/09/2026 (R$ 20.000,00)
\set ON_ERROR_STOP on
BEGIN;
UPDATE public.campanhas SET orcamento = 20000.00
 WHERE id = 'da2be10c-39b1-4f10-91cc-c6df67db32d3' AND orcamento = 242000.00;
COMMIT;
