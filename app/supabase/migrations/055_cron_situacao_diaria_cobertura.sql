-- 055: agendamentos da Central de Comando (PEDIDO_CODEX_10 Tarefas 2 e 3)
-- - situacao-diaria: 06h15 UTC-3 (apos refresh-mvs-diario das 06h), via pg_net -> edge function.
--   A service key e lida do vault (nome 'service_role_key') — inserida fora do repo, nunca aqui.
-- - cobertura: fn_atualizar_cobertura() a cada 6h (fontes nao mudam mais rapido que isso).

create or replace function public.fn_cron_situacao_diaria()
returns void language plpgsql security definer set search_path = public as $$
declare
  v_key text;
begin
  select decrypted_secret into v_key
  from vault.decrypted_secrets where name = 'service_role_key' limit 1;
  if v_key is null then
    raise warning 'vault: service_role_key ausente — cron situacao-diaria abortado';
    return;
  end if;
  perform net.http_post(
    url := 'https://oshiovjmopuyrxzborli.supabase.co/functions/v1/situacao-diaria',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || v_key,
      'apikey', v_key),
    body := '{}'::jsonb,
    timeout_milliseconds := 120000);
end $$;
revoke all on function public.fn_cron_situacao_diaria() from public;

do $$ begin
  perform cron.unschedule('situacao-diaria-manha');
exception when others then null; end $$;
select cron.schedule('situacao-diaria-manha', '15 9 * * *', 'select public.fn_cron_situacao_diaria()');
-- 09:15 UTC = 06:15 America/Sao_Paulo

do $$ begin
  perform cron.unschedule('cobertura-6h');
exception when others then null; end $$;
select cron.schedule('cobertura-6h', '0 */6 * * *', 'select public.fn_atualizar_cobertura()');
