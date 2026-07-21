-- 090: deixa explícita a meta ainda não distribuída em municípios específicos.
create or replace function public.fn_gerar_relatorio_semanal(p_campanha_id uuid, p_semana date default date_trunc('week', current_date)::date)
returns void language sql security definer set search_path = public as $$
  insert into public.relatorios_semanais_campanha (campanha_id, semana_inicio, dados)
  select p_campanha_id, p_semana, jsonb_build_object(
    'metas_campanha', coalesce((select jsonb_object_agg(cenario, votos_meta) from metas_campanha where campanha_id = p_campanha_id), '{}'::jsonb),
    'metas_territorio', coalesce((select jsonb_agg(jsonb_build_object('municipio', cd_municipio, 'zona', nr_zona, 'votos_meta', votos_meta, 'origem', origem, 'votos_proxy_atual', votos_proxy_atual)) from metas_territorio where campanha_id = p_campanha_id), '[]'::jsonb),
    'saldo_cobertura', greatest(
      coalesce((select votos_meta from metas_campanha where campanha_id = p_campanha_id and cenario = 'provavel'), 0)
      - coalesce((select sum(votos_meta) from metas_territorio where campanha_id = p_campanha_id and nr_zona is null), 0),
      0
    ),
    'funil', (select jsonb_build_object('confirmados', coalesce(sum(apoiadores_confirmados), 0), 'provaveis', coalesce(sum(apoiadores_provaveis), 0), 'interessados', coalesce(sum(interessados), 0), 'alcancados', coalesce(sum(alcancados), 0), 'investimento_midia', coalesce(sum(investimento_midia), 0)) from funil_campanha_semanal where campanha_id = p_campanha_id and semana_inicio = p_semana),
    'liderancas_ativas', (select count(*) from liderancas where campanha_id = p_campanha_id and status = 'ativa'),
    'agendas_realizadas', (select count(*) from agendas where campanha_id = p_campanha_id and status = 'realizada' and data_hora >= p_semana and data_hora < p_semana + interval '7 days')
  )
  on conflict (campanha_id, semana_inicio) do update set dados = excluded.dados, atualizado_em = now();
$$;
revoke all on function public.fn_gerar_relatorio_semanal(uuid, date) from public, anon, authenticated;
grant execute on function public.fn_gerar_relatorio_semanal(uuid, date) to service_role;
