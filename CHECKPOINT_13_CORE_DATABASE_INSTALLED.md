# CHECKPOINT 13 — NÚCLEO DO BANCO INSTALADO

Data: 14/06/2026

## Confirmado no Supabase

- `campaign_members`
- `audit_logs`
- `access_keys`
- `account_plans`
- `account_usage_monthly`
- `user_has_campaign_access`
- `user_campaign_role`
- `consume_campaign_usage`
- `get_campaign_usage`
- `monitored_terms`
- `reputation_mentions`
- `crisis_alerts`
- `monitoring_jobs`
- RLS ativo e forçado nas tabelas sensíveis.
- Políticas multi-tenant aplicadas.
- `access_keys` e `access_activation_attempts` sem políticas públicas, conforme esperado.

## Próximas ações

1. Publicar Edge Functions atualizadas com `app/scripts/deploy-edge-functions.ps1`.
2. Verificar disponibilidade com `app/scripts/verify-edge-functions.ps1`.
3. Testar login, ativação por chave, cotas e monitoramento.
4. Avançar para substituição de mocks das telas principais.
