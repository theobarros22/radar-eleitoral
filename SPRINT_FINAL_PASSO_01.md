# SPRINT FINAL — PASSO 01: BANCO E FUNÇÕES DE PRODUÇÃO

Data: 14/06/2026

## Status

Pacote local consolidado, endurecido e validado. Ainda não aplicado ao Supabase remoto.

## Correções concluídas

- Funções `analisar-crise` e `gerar-narrativa` agora exigem usuário autenticado.
- Todas as funções de IA, notícias e scores agora validam cotas antes de consumir recursos.
- `monitor-reputation` valida sessão, acesso à campanha e cotas.
- `config.toml` exige JWT para todas as funções privadas.
- Monitor reputacional recebeu RLS real por campanha.
- Migration reputacional deixou de apagar tabelas e passou a preservar dados antigos.
- Criado pre-flight SQL somente leitura para verificar o Supabase remoto.
- TypeScript e build de produção aprovados.
- Árvore de rotas regenerada.
- Erros encontrados no War Room e monitoramento corrigidos.

## Atenção: histórico de migrations

Não executar `supabase db push` ainda. Existem versões locais duplicadas:

- `004_campanha_scores.sql` e `004_inteligencia_territorial.sql`
- `007_security_hardening.sql` e `007_varredura_noticias_fixes.sql`
- `008_access_gateway.sql` e `008_fn_zonas_com_votacao.sql`
- `009_add_unique_constraint_scores.sql` e `009_usage_limits.sql`

Primeiro precisamos comparar o histórico remoto com o pre-flight e então
normalizar os nomes sem reaplicar migrations antigas.

## Ordem segura de execução remota

1. Executar `app/supabase/production/00_preflight_readonly.sql`.
2. Confirmar que `campaign_members`, `user_has_campaign_access` e `user_campaign_role` existem.
3. Aplicar `007_security_hardening.sql`.
4. Aplicar `008_access_gateway.sql`.
5. Aplicar `009_usage_limits.sql`.
6. Aplicar `014_reputation_monitor_english.sql`.
7. Aplicar `015_reputation_rls_hardening.sql`.
8. Republicar todas as Edge Functions listadas em `app/supabase/config.toml`.
9. Executar novamente o pre-flight.

## Regra de parada

Se o primeiro pre-flight mostrar `FALTANDO` em `campaign_members`,
`user_has_campaign_access` ou `user_campaign_role`, não aplicar as migrations.
Primeiro executar os schemas base:

- `SUPABASE_SCHEMA_RADAR.sql`
- `SUPABASE_SCHEMA_RADAR_V2_INDEPENDENTE.sql`
- `SUPABASE_RLS_POLICIES_RADAR.sql`
- `SUPABASE_RLS_V2_PRODUCT_ISOLATION.sql`

## Validação necessária após deploy

- Login e ativação de acesso.
- Duas contas sem acesso cruzado.
- Uma chamada de IA registrada na cota.
- Uma varredura registrada na cota.
- Bloqueio ao ultrapassar limite.

## Validação local

- `npx tsc --noEmit`: aprovado.
- `npm run build`: aprovado.
- Funções com `service_role` protegidas por autenticação, exceto
  `ativar-acesso`, que é pública por desenho e protegida por chave de uso único
  e limite de tentativas.
