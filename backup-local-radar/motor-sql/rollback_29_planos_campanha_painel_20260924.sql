-- Rollback de 29_planos_campanha_painel_20260924.sql
-- Remove as 3 RPCs de leitura do painel e a tabela campanha_planos (com o
-- conteudo dos planos -- o texto-fonte fica em C:\RadarEleitoral\planos\).
-- O painel continua funcionando: a janela de planos mostra "motor sem a RPC".

\set ON_ERROR_STOP on
BEGIN;
DROP FUNCTION IF EXISTS public.fn_radar2_alertas_campanha(uuid);
DROP FUNCTION IF EXISTS public.fn_radar2_plano_escalada_acompanhamento(uuid);
DROP FUNCTION IF EXISTS public.fn_radar2_planos_campanha(uuid);
DROP TABLE IF EXISTS public.campanha_planos;
COMMIT;

NOTIFY pgrst, 'reload schema';
