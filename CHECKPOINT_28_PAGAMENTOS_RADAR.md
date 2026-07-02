# CHECKPOINT 28 — Integração de Pagamentos do Radar

## Status

Planejamento técnico salvo e pronto para implementação.

## Decisão

O Radar deve usar checkout externo com webhook.

O sistema não deve processar cartão, PIX ou boleto diretamente. A plataforma de pagamento confirma o pagamento e o Radar libera acesso somente após webhook aprovado.

## Arquivos criados

- `PAYMENT_GATEWAY_INTEGRATION_PLAN.md`
- `ANTIGRAVITY_INSTRUCAO_PAGAMENTOS_RADAR.md`

## Recomendação

Usar **Asaas** como provedor principal para o MVP brasileiro.

Fallback rápido: **Mercado Pago** para links simples.

## Próximo passo

Escolher o provedor inicial e configurar:

- chave secreta;
- webhook secret;
- ambiente sandbox;
- URLs de sucesso e cancelamento.

