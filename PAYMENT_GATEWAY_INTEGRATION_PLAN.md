# Integração de Pagamentos — Radar Eleitoral

## Decisão

Usar checkout externo com webhook.

O Radar não deve processar cartão, PIX ou boleto diretamente. A plataforma de pagamento recebe o dinheiro, confirma o pagamento via webhook e o Radar libera o acesso.

## Provedor recomendado

### MVP Brasil

1. **Asaas**
   - PIX, boleto, cartão e assinatura recorrente.
   - Bom para SaaS brasileiro.
   - Permite cobrança mensal e controle de status.

2. **Mercado Pago**
   - Mais simples para links de pagamento rápidos.
   - Bom para começar com checkout avulso.

3. **Stripe**
   - Melhor para SaaS global.
   - Menos prioritário para MVP brasileiro.

## Fluxo oficial

```text
Página de vendas
↓
Cliente escolhe plano
↓
Checkout externo
↓
Pagamento aprovado
↓
Webhook no Supabase
↓
Radar registra pagamento
↓
Radar libera acesso / plano
↓
Cliente entra em /login?mode=activate
↓
Console Mestre acompanha cliente, plano e status
```

## O que o Radar precisa registrar

- Provedor de pagamento.
- ID externo do pagamento.
- E-mail do comprador.
- Plano comprado.
- Valor.
- Status.
- Data de aprovação.
- Origem da venda.
- Produto: `radar_eleitoral`.
- Auditoria da liberação de acesso.

## Tabelas necessárias

- `payment_customers`
- `payment_orders`
- `payment_webhook_events`
- `payment_entitlements`

## Edge Functions necessárias

- `create-checkout`
  - Recebe plano e e-mail.
  - Cria checkout no provedor.
  - Retorna URL de pagamento.

- `payment-webhook`
  - Recebe confirmação do provedor.
  - Valida assinatura/segredo.
  - Marca pedido como pago.
  - Libera acesso ao Radar.
  - Registra auditoria.

## Integração com acesso atual

O Radar já possui:

- `access_keys`
- `ativar-acesso`
- `account_plans`
- `platform_admins`
- `admin-console`

Portanto o pagamento deve alimentar esses módulos, não criar outro sistema paralelo.

## Regra de segurança

- Nunca colocar chave secreta do provedor no frontend.
- Nunca salvar cartão no Radar.
- Nunca liberar acesso apenas por redirecionamento de checkout.
- Acesso só é liberado após webhook confirmado.
- Todo evento financeiro deve gerar `audit_logs`.

## Variáveis de ambiente

```text
PAYMENT_PROVIDER=asaas | mercado_pago | stripe
PAYMENT_SECRET_KEY=...
PAYMENT_WEBHOOK_SECRET=...
PAYMENT_SUCCESS_URL=https://radareleitoral.ia.br/login?mode=activate
PAYMENT_CANCEL_URL=https://radareleitoral.ia.br/#planos
```

## Planos iniciais sugeridos

| Plano | Uso | Tipo |
|---|---|---|
| Diagnóstico Express | Entrada de cliente | Pagamento único |
| Radar Starter | Candidato pequeno | Mensal |
| Radar Campanha | Operação principal | Mensal |
| War Room | Campanha completa | Mensal/contrato |

## Próximo passo técnico

Escolher o provedor inicial.

Recomendação CTO: **Asaas** se o objetivo for assinatura brasileira com PIX/boleto/cartão. **Mercado Pago** se o objetivo for colocar links simples no ar mais rápido.

