# ANTIGRAVITY — INTEGRAR PAGAMENTOS AO RADAR ELEITORAL

## Objetivo

Conectar a página de vendas/planos do Radar a uma plataforma de pagamento externa e liberar acesso automaticamente após pagamento confirmado.

## Escopo MVP

- Não processar cartão dentro do Radar.
- Usar checkout externo.
- Receber confirmação via webhook.
- Criar/liberar acesso no Radar após pagamento aprovado.
- Mostrar status no Console Mestre.

## Arquitetura existente

Já existem no Radar:

- `access_keys`
- Edge Function `ativar-acesso`
- `account_plans`
- `account_usage_monthly`
- `audit_logs`
- `admin-console`
- Console Mestre em `/master`

Não criar sistema paralelo de clientes. Pagamento deve alimentar essas estruturas.

## Implementação sugerida

### 1. Banco

Criar migration:

`app/supabase/migrations/016_payment_gateway.sql`

Tabelas:

- `payment_customers`
- `payment_orders`
- `payment_webhook_events`
- `payment_entitlements`

Campos mínimos:

- `provider`
- `provider_customer_id`
- `provider_payment_id`
- `email`
- `product`
- `plan_code`
- `amount_cents`
- `currency`
- `status`
- `paid_at`
- `raw_payload`
- `created_at`
- `updated_at`

### 2. Edge Function `create-checkout`

Entrada:

```json
{
  "email": "cliente@email.com",
  "plan_code": "radar_campanha",
  "success_url": "https://radareleitoral.ia.br/login?mode=activate",
  "cancel_url": "https://radareleitoral.ia.br/#planos"
}
```

Saída:

```json
{
  "checkout_url": "https://..."
}
```

### 3. Edge Function `payment-webhook`

Responsabilidades:

- Validar segredo/assinatura do provedor.
- Registrar payload bruto.
- Confirmar status pago.
- Atualizar `payment_orders`.
- Criar liberação em `payment_entitlements`.
- Criar ou atualizar plano em `account_plans` quando usuário já existir.
- Registrar `audit_logs`.

### 4. Liberação de acesso

Opção MVP segura:

- Após pagamento aprovado, gerar uma chave única de ativação.
- Salvar apenas `code_hash` em `access_keys`.
- Enviar a chave ao cliente por e-mail transacional ou exibir no painel administrativo para envio manual.

Não liberar acesso apenas pelo redirecionamento do checkout.

### 5. Frontend

Na seção `#planos` de:

`app/src/routes/index.tsx`

Trocar CTAs de contratação por chamada para `create-checkout`.

Se a Edge Function falhar, fallback:

- abrir WhatsApp comercial;
- registrar erro no console apenas em dev.

### 6. Console Mestre

Adicionar em `/master`:

- Vendas recentes.
- Pagamentos pendentes.
- Pagamentos aprovados.
- Plano contratado.
- Status da liberação.
- Botão “reenviar chave de acesso”.

## Segurança

- Chave secreta do provedor somente em Supabase Secrets.
- Frontend usa apenas Supabase anon/public.
- Webhook com validação obrigatória.
- Logs financeiros não podem ser editáveis pelo usuário comum.
- `payment_*` com RLS ativo e escrita apenas via service role.

## Provedor recomendado

Prioridade 1: **Asaas**.

Motivo:

- PIX.
- Boleto.
- Cartão.
- Assinatura recorrente.
- Mais aderente ao mercado brasileiro.

Fallback rápido: **Mercado Pago** para link simples de pagamento.

## Antes de publicar

Validar em ambiente sandbox do provedor:

- pagamento aprovado;
- pagamento recusado;
- boleto pendente;
- assinatura cancelada;
- webhook duplicado;
- tentativa com payload inválido.

