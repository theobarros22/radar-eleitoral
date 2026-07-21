-- 089: fecha permissões padrão do Supabase nas funções internas do relatório semanal.
revoke all on function public.fn_gerar_relatorio_semanal(uuid, date) from public, anon, authenticated;
grant execute on function public.fn_gerar_relatorio_semanal(uuid, date) to service_role;

revoke all on function public.fn_cron_relatorio_semanal() from public, anon, authenticated;
grant execute on function public.fn_cron_relatorio_semanal() to service_role;
