-- P0 smoke tests manuais, nao destrutivos.
-- Rodar SOMENTE depois de aplicar as migrations 073 e 074.
-- No SQL Editor do Supabase, selecione e execute UM bloco por vez.
-- BEGIN + SET LOCAL limitam o JWT simulado ao bloco; ROLLBACK restaura o contexto.
--
-- Campanha piloto Beny:
--   520f0a6e-98e2-4f15-bcd2-f474736bd9eb
--
-- Antes dos testes 2 e 3, substitua UUID_USUARIO_SEM_ACESSO por um UUID real de
-- auth.users que NAO seja dono nem membro da campanha Beny. Mantenha as aspas.

-- ============================================================
-- 1. service_role: o motor continua recebendo o dossie.
-- Esperado: uma linha JSON (nao erro e nao NULL).
-- ============================================================
begin;
set local role service_role;
select set_config(
  'request.jwt.claims',
  '{"role":"service_role"}',
  true
);
select public.fn_dossie_candidato(
  '520f0a6e-98e2-4f15-bcd2-f474736bd9eb'::uuid
) as dossie_beny;
rollback;

-- ============================================================
-- 2A. authenticated sem acesso: fn_dossie_candidato bloqueia.
-- Esperado no painel Messages: NOTICE "PASS: fn_dossie_candidato bloqueou acesso".
-- ============================================================
begin;
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"UUID_USUARIO_SEM_ACESSO","role":"authenticated"}',
  true
);
do $$
declare
  v_bloqueou boolean := false;
begin
  begin
    perform public.fn_dossie_candidato(
      '520f0a6e-98e2-4f15-bcd2-f474736bd9eb'::uuid
    );
  exception
    when others then
      if sqlerrm = 'Campanha nao encontrada ou sem acesso' then
        v_bloqueou := true;
      else
        raise;
      end if;
  end;

  if not v_bloqueou then
    raise exception 'FALHA: fn_dossie_candidato permitiu acesso cross-tenant';
  end if;

  raise notice 'PASS: fn_dossie_candidato bloqueou acesso';
end;
$$;
rollback;

-- ============================================================
-- 2B. authenticated sem acesso: fn_decompor_meta bloqueia.
-- Esperado no painel Messages: NOTICE "PASS: fn_decompor_meta bloqueou acesso".
-- ============================================================
begin;
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"UUID_USUARIO_SEM_ACESSO","role":"authenticated"}',
  true
);
do $$
declare
  v_bloqueou boolean := false;
begin
  begin
    perform 1
    from public.fn_decompor_meta(
      '520f0a6e-98e2-4f15-bcd2-f474736bd9eb'::uuid,
      20000
    );
  exception
    when others then
      if sqlerrm = 'Campanha nao encontrada ou sem acesso' then
        v_bloqueou := true;
      else
        raise;
      end if;
  end;

  if not v_bloqueou then
    raise exception 'FALHA: fn_decompor_meta permitiu acesso cross-tenant';
  end if;

  raise notice 'PASS: fn_decompor_meta bloqueou acesso';
end;
$$;
rollback;

-- ============================================================
-- 3. security_invoker: usuario sem acesso nao enxerga territorios do Beny.
-- Esperado: linhas_visiveis = 0.
-- ============================================================
begin;
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"UUID_USUARIO_SEM_ACESSO","role":"authenticated"}',
  true
);
select count(*) as linhas_visiveis
from public.vw_territorio_abandonado
where campanha_id = '520f0a6e-98e2-4f15-bcd2-f474736bd9eb'::uuid;
rollback;

