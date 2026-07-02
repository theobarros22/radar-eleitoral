# Auditoria de Segurança — Radar Eleitoral

Data: 2026-06-14

## Status

Build de produção e TypeScript aprovados. Bundle final sem marcadores de chaves privadas.

## Correções aplicadas

- Removida chamada direta ao Gemini pelo frontend.
- Removidas credenciais Gemini e Google Search encontradas em código/documentação.
- Edge Functions com `service_role` agora exigem usuário autenticado.
- Verificação JWT explicitada em `app/supabase/config.toml`.
- Criada migration `007_security_hardening.sql`.
- RLS forçado nas tabelas multi-tenant.
- Dados TSE/IBGE/DataSUS limitados a leitura pública.
- Escrita anônima revogada em tabelas públicas.
- `data_sources` bloqueada para clientes.
- `audit_logs` bloqueada para escrita pelo cliente.
- `search_path` fixado em funções `SECURITY DEFINER`.
- Cabeçalhos CSP, anti-frame, nosniff e Permissions Policy adicionados à Vercel.
- Criados `.gitignore` raiz e `.vercelignore`.

## Ações externas obrigatórias

1. Rotacionar a antiga `GEMINI_API_KEY`.
2. Rotacionar a chave `GOOGLE_SEARCH_API_KEY` encontrada em documentação.
3. Aplicar `app/supabase/migrations/007_security_hardening.sql`.
4. Republicar todas as Edge Functions.
5. Configurar os novos secrets somente no Supabase.
6. Executar `npm audit` em ambiente com acesso ao registry npm.

## Comandos

```powershell
Set-Location app
supabase db push
supabase functions deploy calcular-scores
supabase functions deploy classify-risk
supabase functions deploy explain-recommendation
supabase functions deploy generate-narrative
supabase functions deploy gerar-briefing
supabase functions deploy gerar-estrategia-midia
supabase functions deploy varrer-noticias
npm audit
```

## Risco residual

- Dependências npm não puderam ser auditadas nesta sessão porque o registry estava indisponível.
- As chaves expostas devem ser consideradas comprometidas até serem rotacionadas.
- A migration de segurança só protege o banco remoto depois de aplicada.
