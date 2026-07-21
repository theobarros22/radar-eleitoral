-- 082: rollback do schema "radar_midia_mvp_planos" (Grok, 19/07, sem autorizacao).
--
-- Contexto: a migration original (082_radar_midia_mvp_planos.sql, ja removida do
-- repo por revert em cdaa245) foi aplicada em producao sem gate. O codigo que a
-- consumia (gerar-plano-midia, import_map.json, reescrita de performance/index.tsx)
-- foi revertido do git. O Grok foi desligado do projeto em 19/07 (decisao do Theo)
-- e ninguem vai terminar essa feature. Manter tabelas orfas sem codigo correspondente
-- e exatamente o drift (repo != producao) que a auditoria senior de 19/07 apontou
-- como o maior risco estrutural do projeto (R-P1-4) -- nao repetir aqui.
--
-- Dado: as 4 tabelas foram criadas vazias nesta mesma sessao (nenhum dado real
-- de campanha foi gravado nelas -- confirmado por contagem antes deste drop).
-- Reversao: reaplicar o SQL original preservado no commit f93fb95 (git show
-- f93fb95:app/supabase/migrations/082_radar_midia_mvp_planos.sql) se a feature
-- for retomada no futuro.

drop table if exists public.media_outcomes cascade;
drop table if exists public.media_territory_allocations cascade;
drop table if exists public.media_strategy_versions cascade;
drop table if exists public.media_strategy_plans cascade;

notify pgrst, 'reload schema';
