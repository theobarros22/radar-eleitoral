# CHECKPOINT 11 — CONTROLE DE CRESCIMENTO E CUSTOS

Data: 14/06/2026

## Concluído

- Criada migration `app/supabase/migrations/009_usage_limits.sql`.
- Criados planos de conta e cotas mensais por recurso.
- Criado registro agregado mensal de consumo por cliente.
- Criado bloqueio transacional antes de executar recursos caros.
- Criado painel de consumo em Configurações.
- Criados alertas automáticos ao atingir 70%, 90% e 100% da cota.
- Build de produção e TypeScript executados sem erros.
- Varredura de segredos literais concluída:
  - Nenhuma chave privada ou service role encontrada no código/bundle.
  - Bundle contém apenas a chave pública `anon` do Supabase, comportamento esperado.

## Recursos protegidos

- IA: geração de estratégia de mídia.
- IA: geração de narrativa.
- IA: classificação de risco.
- IA: explicação de recomendação.
- IA: geração de briefing.
- Notícias: varredura territorial.
- Scores: recálculo territorial.

## Limites iniciais do plano Starter

| Recurso | Limite mensal |
|---|---:|
| Chamadas de IA | 500 |
| Varreduras de notícias | 30 |
| Relatórios | 100 |
| Recálculos de scores | 200 |

## Arquivos principais

- `app/supabase/migrations/009_usage_limits.sql`
- `app/supabase/functions/_shared/usage.ts`
- `app/src/hooks/useUsage.ts`
- `app/src/routes/config/index.tsx`

## Próxima execução obrigatória

1. Aplicar `009_usage_limits.sql` no Supabase de produção.
2. Publicar novamente as Edge Functions alteradas.
3. Fazer novo deploy Vercel do frontend.
4. Testar consumo com uma campanha autenticada.
5. Conectar alertas de 70%, 90% e 100% a e-mail/WhatsApp administrativo.

## Validação

- `npm run build`: aprovado.
- `npx tsc --noEmit`: aprovado.
- Servidor local Vite: iniciado em `http://localhost:3000`.
- Validação remota `supabase db push --dry-run`: bloqueada pela restrição de rede/permissão desta sessão; migration ainda não aplicada em produção.
