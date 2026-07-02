# CHECKPOINT 30 - PLANOS TRIMESTRAIS DO RADAR

## Concluido

- Pagina comercial atualizada para licencas de 90 dias.
- Checkout Asaas atualizado:
  - Diagnostico Express: R$ 997, acesso por 14 dias.
  - Radar Starter: R$ 4.497, acesso por 90 dias.
  - Radar Campanha: R$ 8.997, acesso por 90 dias.
  - Radar War Room: R$ 14.997, acesso por 90 dias.
- Criado catalogo central `plan_catalog`.
- Pedidos agora armazenam:
  - periodo de cobranca;
  - duracao da licenca;
  - fotografia do plano e limites no momento da compra.
- Webhook Asaas:
  - evita gerar dois acessos em reenvios do mesmo pagamento;
  - cria entitlement com inicio, fim e limites;
  - libera 90 dias nos planos trimestrais.
- Ativacao de acesso:
  - vincula usuario ao entitlement;
  - cria `account_plans` com plano, limites e validade.
- Limites comerciais visiveis na pagina e tabela comparativa.

## Limites

| Plano | Usuarios | Campanhas | Municipios | Relatorios | IA |
|---|---:|---:|---:|---:|---:|
| Diagnostico | 1 | 1 | 3 | 1 | 20 |
| Starter | 3 | 1 | 15 | 12 | 300 |
| Campanha | 8 | 1 | 75 | 36 | 1.200 |
| War Room | 15 | 2 | 200 | 90 | 3.000 |

## Arquivos

- `app/src/routes/index.tsx`
- `app/supabase/migrations/017_quarterly_plan_catalog.sql`
- `app/supabase/functions/create-checkout/index.ts`
- `app/supabase/functions/payment-webhook/index.ts`
- `app/supabase/functions/ativar-acesso/index.ts`

## Validacao

`npm run build` executado com sucesso.

## Proximo passo

1. Aplicar `017_quarterly_plan_catalog.sql` no Supabase.
2. Republicar `create-checkout`, `payment-webhook` e `ativar-acesso`.
3. Fazer uma compra de teste no sandbox Asaas.
4. Confirmar pedido, entitlement e validade no Console Mestre.

