-- 071: destrava o Espectro Ideológico pra usuários logados.
-- vw_indice_ideologico_municipio/zona são security_invoker (hardening 17/07)
-- e leem de mv_espectro_por_zona / mv_espectro_zona — materialized views SEM
-- NENHUM grant (nem authenticated). Resultado: "permission denied" pra todo
-- usuário logado e página com 0 municípios. anon segue sem acesso.

grant select on public.mv_espectro_por_zona to authenticated, service_role;
grant select on public.mv_espectro_zona to authenticated, service_role;
