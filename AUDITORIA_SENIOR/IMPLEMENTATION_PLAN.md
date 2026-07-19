# IMPLEMENTATION_PLAN - Loop 2 (Modo B, SOMENTE P0 confirmados)

Data: 19/07/2026. Autorização: Theo pré-autorizou correção de P0 confirmados. Escopo deste Loop 2: **escrever arquivos de migration + smoke tests** para os 2 P0. **NADA é aplicado no banco** (regra "executa" do CLAUDE.md + piloto ao vivo do Beny). O Theo revisa o SQL e aplica quando decidir.

## Arquivos que PODEM ser criados/alterados
- `app/supabase/migrations/073_fix_rls_cross_tenant_rpcs_p0.sql` (novo)
- `app/supabase/migrations/074_fix_security_invoker_views_p0.sql` (novo)
- `AUDITORIA_SENIOR/P0_SMOKE_TESTS.sql` (novo - roteiro de teste manual para o Theo)

## Arquivos que NÃO podem ser tocados
- Qualquer function TypeScript, qualquer arquivo do frontend, `config.toml`, os 3 arquivos não commitados do Theo, qualquer migration existente (000-072), `production/*.sql`.
- Proibido: aplicar migration, deploy, rede, MCP, git add/commit/push.

## Item A1 - `073_fix_rls_cross_tenant_rpcs_p0.sql`

Contexto verificado (não presumir - está confirmado por leitura):
- `fn_dossie_candidato(uuid)` (def. em `046`): `security definer`, owner=postgres, `grant execute to authenticated, service_role`. Chamada por service_role em `inteligencia-superior/index.ts:116` e `situacao-diaria/index.ts:101` (via adminClient) E acessível a authenticated via RPC. O gate atual `current_user not in ('postgres','service_role')` NUNCA dispara porque em `security definer` `current_user` é o owner (postgres) - logo o check de acesso é pulado pra todo mundo.
- `fn_decompor_meta(uuid,integer)` (def. em `054`): `security definer`, `grant execute to authenticated, service_role`, SEM check de acesso. Chamada SOMENTE pelo frontend authenticated (`app/src/routes/meta/index.tsx:75`). Nunca por service_role.
- `user_has_campaign_access(uuid)` usa `auth.uid()` (def. em `production/01A:27` - retorna FALSE quando auth.uid() é NULL, i.e. para service_role). Por isso NÃO se pode simplesmente exigir `user_has_campaign_access` incondicional em `fn_dossie_candidato`: quebraria a chamada service_role do motor.

Comportamento esperado do fix:
- `fn_dossie_candidato`: substituir o gate por distinção via ROLE do JWT, não `current_user`:
  ```
  if coalesce(auth.jwt() ->> 'role','') <> 'service_role'
     and not public.user_has_campaign_access(p_campanha_id) then
     raise exception 'Campanha nao encontrada ou sem acesso';
  end if;
  ```
  Preservar TODO o resto do corpo da 046 sem alteração (só troca o bloco do gate). Recriar a função inteira com `create or replace` copiando o corpo atual da 046 e trocando apenas o gate. Manter `set search_path = public, pg_temp` e o grant existente.
- `fn_decompor_meta`: adicionar no início do corpo (é `language sql`, então usar um wrapper: reescrever como `language plpgsql` OU adicionar `where ... and user_has_campaign_access(p_campanha_id)`; a forma mais segura é transformar em plpgsql com o guard no topo):
  ```
  if not public.user_has_campaign_access(p_campanha_id) then
     raise exception 'Campanha nao encontrada ou sem acesso';
  end if;
  ```
  Como é sempre chamada por authenticated, `auth.uid()` está presente - guard incondicional é correto e suficiente. Preservar a query de decomposição idêntica.

Compatibilidade obrigatória:
- A chamada service_role de `fn_dossie_candidato` (motor IS e situação diária) DEVE continuar funcionando.
- A chamada authenticated legítima (dono/membro) DEVE continuar funcionando em ambas.
- Idempotência: usar `create or replace function`.

Rollback: como não é aplicada, rollback = não aplicar. Se aplicada e algo quebrar, reverter recriando as versões da 046/054 (documentar o SQL de reversão como comentário no topo da 073).

## Item A2 - `074_fix_security_invoker_views_p0.sql`

- Para `vw_territorio_abandonado`, `vw_eficiencia_agenda`, `vw_cobertura_lideranca` (def. em `051`):
  ```
  alter view public.vw_territorio_abandonado set (security_invoker = true);
  alter view public.vw_eficiencia_agenda set (security_invoker = true);
  alter view public.vw_cobertura_lideranca set (security_invoker = true);
  ```
- Idempotente. Comentar no topo que isto reconcilia o hardening que já pode existir em produção (aplicado fora do Git em 17/07) - se já aplicado, é no-op.
- NÃO alterar grants sem instrução (regra "executa"); apenas registrar em comentário que convém revisar se `anon` tem select nessas views.

## P0_SMOKE_TESTS.sql (roteiro manual para o Theo)
Script SQL comentado, NÃO destrutivo, para o Theo rodar no SQL editor do Supabase APÓS aplicar 073/074, provando:
1. Como service_role: `select public.fn_dossie_candidato('<campanha_beny>')` retorna dossiê (motor intacto).
2. Simulando authenticated de outra campanha (via `set request.jwt.claims` / `set role`): `fn_dossie_candidato` e `fn_decompor_meta` de campanha alheia → exceção.
3. View `vw_territorio_abandonado` sob JWT de usuário sem acesso → 0 linhas.
Incluir instruções de como setar o contexto de role no editor (comentado), já que o Theo não é técnico avançado.

## Critérios objetivos de aprovação (Fable)
- 073 recria as 2 functions trocando SÓ o gate; corpo restante idêntico ao versionado (046/054) - verificável por diff.
- 073 usa `auth.jwt() ->> 'role'` para service_role em `fn_dossie_candidato` (NÃO `current_user`), e guard incondicional em `fn_decompor_meta`.
- 074 só faz os 3 `alter view ... security_invoker`.
- Nenhum arquivo fora da lista permitida foi tocado (snapshot git).
- Nenhum grant/DDL destrutivo; nada aplicado no banco.
- SQL sintaticamente coerente com o dialeto Postgres/Supabase do repo.
