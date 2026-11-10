-- Task 7 (2026-09-24): Consolidar e proteger Secao F
-- Remove o acesso direto de SELECT da role anon sobre public.recomendacoes.
-- Motivo: PostgREST expunha /rest/v1/recomendacoes diretamente para a chave
-- anon (publica), permitindo ler TODAS as recomendacoes de TODAS as campanhas
-- de uma so vez, sem qualquer filtro por campanha. A RLS por user_id NAO
-- protege isso sozinha porque 5 das 6 campanhas ativas compartilham o mesmo
-- user_id (conta operadora unica de Theo Barros), entao qualquer sessao
-- autenticada como esse usuario tambem enxergaria as 5 campanhas misturadas
-- via SELECT direto -- so o acesso ANON (sem JWT) esta sendo fechado aqui,
-- por ser a superficie mais aberta e o item explicito do plano.
-- O caminho correto e obrigatorio de leitura do Secao F continua sendo a RPC
-- rpc_recomendacoes_campanha(p_campanha_id, p_status, p_limite), que e
-- SECURITY DEFINER, filtra por p_campanha_id (obrigatorio) e ja tem
-- p_limite/p_status validados e clampados (least/greatest 1..200) desde a
-- alteracao de 23/09/2026.
-- Rollback: motor\sql\rollback_task7_grant_anon_recomendacoes.sql

\set ON_ERROR_STOP on
BEGIN;

REVOKE SELECT ON public.recomendacoes FROM anon;

COMMIT;
