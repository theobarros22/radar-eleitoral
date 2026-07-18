# PLANO DE EXECUÇÃO — RADAR ELEITORAL ATÉ 16/08/2026

Base: evidência ao vivo no banco (`oshiovjmopuyrxzborli`), no código (device bridge) e nos logs de edge function, levantada em 17/07/2026. Não é projeção — é o que existe agora.

## ACHADO QUE MUDA A PRIORIDADE

O fluxo de pagamento **já está construído e é bom código**: `create-checkout` (Asaas, 4 planos com limites definidos: Diagnóstico Express R$997 único, Starter R$4.497/90d, Campanha R$8.997/90d, War Room R$14.997/90d) + `payment-webhook` (idempotente por `provider_event_id`, fail-closed sem secret, gera `access_key` + `payment_entitlement` + dispara e-mail). Nunca foi chamado — 0 invocações nos logs, sempre.

A landing page hoje só mostra 1 plano (Starter) e o botão não chama `create-checkout`: abre um link estático `VITE_ASAAS_STARTER_LINK` (não configurado no `.env` local) ou cai num fallback de WhatsApp. Ou seja: **hoje, pagar o Radar Eleitoral é 100% manual, fora do sistema, mesmo com o motor pronto por baixo.**

Isso muda o Bloco 2 de "construir" pra "ligar o que já existe + 3 segredos + 1 teste real".

## SEMANA 1 (17–23/07) — BLOCO 2: LIGAR A RECEITA

| Item | Dono | Bloqueio |
|---|---|---|
| Tela de checkout com os 4 planos reais chamando `create-checkout` (substitui o link estático/WhatsApp) | Claude — começo agora, não depende de ninguém | nenhum |
| `ASAAS_API_KEY` configurada nos secrets da edge function | Theo (conta Asaas) | você |
| `ASAAS_WEBHOOK_SECRET` gerado e configurado + webhook cadastrado no painel Asaas apontando pra `payment-webhook` | Theo + Claude (Claude ajuda a montar a URL/config, Theo confirma no painel Asaas) | você |
| `RESEND_API_KEY` configurada | Theo (conta Resend) | você |
| 1 pagamento de teste ponta a ponta (sandbox Asaas → webhook → access_key → e-mail) | Claude, depois dos 3 itens acima | os 3 de cima |

**Sem os 3 segredos do Theo, este bloco não sai do sandbox.** Não adianta eu escrever mais código de checkout sem isso — o gargalo é credencial, não engenharia.

## SEMANA 2 (24–30/07) — BLOCO 1: O QUE O CLIENTE VÊ

| Item | Dono | Nota |
|---|---|---|
| Testar o gerador de relatório (`gerar-briefing`) — UI já existe (752 linhas), tabela vazia porque nunca foi clicado, não porque falta construir | Claude | validar, não construir do zero |
| Card socioeconômico no dashboard do candidato (PEDIDO_07) — dado pronto (`ibge_indicadores`), zero UI hoje | Antigravity (ou Claude se Antigravity não avançar até dia 27) | — |
| Decisão: Bloco 3 (CRM — lideranças/agendas/tarefas) entra no escopo do v1 ou corta | **Theo decide até sexta 24/07** | tabelas existem, 0 registros, 0 UI |

## SEMANA 3 (31/07–06/08) — CONDICIONAL + HARDENING

- Se Bloco 3 entrou: UI mínima de agenda/tarefas/lideranças (Antigravity).
- Se cortou: usa a semana pra segurança pendente — Auth Rate Limits/Attack Protection/Leaked Password Protection (assim que Theo logar na conta Supabase certa nesse Chrome), revisão das 3 views SECURITY DEFINER.

## SEMANA 4 (07–13/08) — TESTE DE PONTA A PONTA

- Jornada completa clicada do zero: visitante desconhecido → trial → paga de verdade → recebe chave por e-mail → ativa → usa o dashboard. Sem isso testado, não sei se o produto vende de verdade.
- Fix de bugs encontrados nessa passada.
- Checklist final de lançamento.

## 14–16/08 — BUFFER + GO-LIVE

## FORA DE ESCOPO DO v1 (não bloqueia 16/08)

SP (regra: só depois de RJ+PR fechados), as outras 24 UFs, social_analytics.

## O QUE EU PRECISO DE VOCÊ, TEXTUALMENTE

1. Chave de API do Asaas (produção ou sandbox pra testar primeiro — recomendo sandbox esta semana).
2. Acesso ao painel Asaas pra cadastrar o webhook (ou você cadastra, eu te dou a URL exata).
3. Chave de API do Resend.
4. Decisão sobre o Bloco 3 até sexta.
5. Login na conta Supabase certa nesse Chrome, quando tiver 2 minutos, pra eu fechar a auditoria de Auth.
