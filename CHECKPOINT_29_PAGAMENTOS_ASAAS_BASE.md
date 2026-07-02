# CHECKPOINT 29 — Pagamentos Asaas base

Data: 2026-06-17

## Status

Base de monetizacao do Radar Eleitoral implementada no codigo e validada com build local.

## Arquivos alterados

- `app/supabase/migrations/016_payment_gateway.sql`
- `app/supabase/functions/create-checkout/index.ts`
- `app/supabase/functions/payment-webhook/index.ts`
- `app/supabase/functions/ativar-acesso/index.ts`
- `app/supabase/functions/admin-console/index.ts`
- `app/src/routes/index.tsx`
- `app/src/routes/master/index.tsx`

## O que foi implementado

1. Tabelas de pagamento:
   - `payment_customers`
   - `payment_orders`
   - `payment_webhook_events`
   - `payment_entitlements`

2. Checkout Asaas:
   - Edge Function `create-checkout`
   - Cria ou reutiliza cliente no Asaas
   - Cria cobranca
   - Salva pedido no Supabase
   - Retorna `checkout_url`

3. Webhook Asaas:
   - Edge Function `payment-webhook`
   - Registra evento bruto
   - Atualiza status do pedido
   - Gera chave de acesso quando pagamento for confirmado
   - Registra telemetria/auditoria

4. Tela de vendas:
   - Formulario principal agora envia o lead para `create-checkout`
   - Planos conectados:
     - `diagnostico_express` — R$ 997
     - `radar_starter` — R$ 997/mes
     - `radar_campanha` — R$ 1.997/mes
     - `war_room` — R$ 2.997/mes

5. Console Mestre:
   - `admin-console` agora retorna pagamentos e entitlements
   - `/master` agora mostra:
     - pagamentos pendentes
     - receita confirmada
     - vendas e pagamentos recentes

6. Ativacao:
   - `ativar-acesso` foi ajustada para aceitar chaves pagas sem campanha vinculada.
   - Isso permite compra antes da criacao/onboarding da campanha.

## Validacao

Executado:

```powershell
cd "C:\Users\Theo Barros\Claude\Projects\RADAR ELEITORAL\app"
npm run build
```

Resultado:

- Build concluido com sucesso.
- Sem erro TypeScript/React.
- Apenas avisos de chunk grande e plugin `vite-tsconfig-paths`.

## Proximo passo obrigatorio

Aplicar no Supabase:

```sql
-- executar o conteudo de:
app/supabase/migrations/016_payment_gateway.sql
```

Configurar secrets no Supabase:

```powershell
supabase secrets set ASAAS_API_URL="https://sandbox.asaas.com/api/v3"
supabase secrets set ASAAS_API_KEY="SUA_CHAVE_ASAAS"
supabase secrets set ASAAS_WEBHOOK_SECRET="SEGREDO_DO_WEBHOOK_ASAAS"
supabase secrets set PAYMENT_SUCCESS_URL="https://radareleitoral.ia.br/login?mode=activate"
```

Publicar funcoes:

```powershell
supabase functions deploy create-checkout --no-verify-jwt
supabase functions deploy payment-webhook --no-verify-jwt
supabase functions deploy ativar-acesso --no-verify-jwt
supabase functions deploy admin-console --no-verify-jwt
```

Configurar webhook no Asaas:

```text
https://oshiovjmopuyrxzborli.supabase.co/functions/v1/payment-webhook
```

## Ponto de atencao

O webhook gera a chave de acesso e salva apenas o hash por seguranca.

Ainda falta implementar a entrega da chave para o cliente:

1. Envio por e-mail via Resend, ou
2. Botao no Console Mestre para gerar/reemitir chave, ou
3. Fluxo automatizado de criacao de usuario sem chave manual.

Recomendacao MVP: usar Resend para enviar a chave assim que o pagamento for confirmado.

