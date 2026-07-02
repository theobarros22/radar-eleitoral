# Plano de Ação de Crescimento — Radar Eleitoral

Data-base: 14/06/2026  
Conversão usada para planejamento: US$ 1 = R$ 5,50. Revisar mensalmente.

## Regra financeira

- Infraestrutura máxima: 10% da receita recorrente mensal.
- IA máxima: 5% da receita recorrente mensal.
- Não contratar infraestrutura antecipadamente.
- Subir de fase somente após atingir o gatilho por dois meses consecutivos.
- Meta de margem bruta: mínimo 75%.

## Fase 1 — Validação comercial

**Meta:** 1–30 clientes, até 150 operadores.  
**Prazo:** agora até 60 dias.

### Ações

1. Finalizar login, ativação, onboarding e cobrança.
2. Aplicar migrations de segurança e publicar Edge Functions.
3. Remover mocks das telas críticas.
4. Criar limites por cliente: campanhas, usuários, varreduras e IA.
5. Criar monitoramento semanal de CPU, memória, banco, erros e custos.
6. Vender planos com onboarding assistido.

### Infraestrutura mensal estimada

| Item | Configuração | Estimativa |
|---|---|---:|
| Supabase | Pro + Micro | US$ 25 / R$ 138 |
| Vercel | Pro, 1 desenvolvedor | US$ 20 / R$ 110 |
| Gemini | Flash-Lite para classificação; Flash para relatórios | R$ 100–400 |
| Monitoramento/domínio/e-mail | Básico | R$ 100–250 |
| **Total** | | **R$ 450–900/mês** |

### Gatilho para próxima fase

- 30 clientes ativos; ou
- CPU/memória acima de 70% continuamente; ou
- receita recorrente acima de R$ 30 mil.

---

## Fase 2 — Operação repetível

**Meta:** 31–100 clientes, até 500 operadores.  
**Prazo:** 60–120 dias.

### Ações

1. Implementar fila para varreduras, relatórios e cálculos.
2. Criar cache de consultas territoriais e materialized views.
3. Paginar mapas, rankings, notícias e auditoria.
4. Implantar painel de consumo por cliente.
5. Automatizar onboarding, cobrança, suspensão e reativação.
6. Criar alertas de custo e disponibilidade.
7. Contratar suporte operacional júnior.

### Infraestrutura mensal estimada

| Item | Configuração | Estimativa |
|---|---|---:|
| Supabase | Pro + Small | US$ 30 / R$ 165 |
| Vercel | Pro + uso adicional | R$ 150–400 |
| Gemini | Classificação em Flash-Lite; geração em Flash | R$ 500–1.500 |
| Filas/cache/monitoramento | Serviço gerenciado | R$ 200–600 |
| Suporte operacional | Freelancer/part-time | R$ 2.000–4.000 |
| **Total** | | **R$ 3.000–6.700/mês** |

### Gatilho para próxima fase

- 100 clientes ativos; ou
- receita recorrente acima de R$ 100 mil; ou
- banco Small acima de 70% de utilização.

---

## Fase 3 — Escala nacional

**Meta:** 101–500 clientes, até 3.000 operadores.  
**Prazo:** 4–9 meses.

### Ações

1. Subir Supabase para Medium.
2. Separar processamento pesado do fluxo interativo.
3. Criar workers para coleta, IA e relatórios.
4. Implementar observabilidade completa, SLO e resposta a incidentes.
5. Executar testes de carga mensais.
6. Criar backups testados e plano de recuperação.
7. Contratar suporte, DevOps parcial e analista de dados.
8. Criar API e planos para agências/partidos.

### Infraestrutura mensal estimada

| Item | Configuração | Estimativa |
|---|---|---:|
| Supabase | Pro + Medium | US$ 75 / R$ 413 |
| Vercel | Pro + maior consumo | R$ 500–1.500 |
| Gemini | Flash-Lite, Flash e lotes | R$ 2.000–8.000 |
| Filas/cache/logs/backups | Produção | R$ 1.000–4.000 |
| Equipe adicional | Suporte + dados + DevOps parcial | R$ 12.000–25.000 |
| **Total** | | **R$ 16.000–39.000/mês** |

### Gatilho para próxima fase

- 500 clientes ativos; ou
- contratos com partidos/agências nacionais; ou
- necessidade comprovada de alta disponibilidade.

---

## Fase 4 — Plataforma enterprise

**Meta:** 500–1.000+ clientes e contratos nacionais.

### Ações

1. Avaliar Supabase Large, réplicas de leitura e PITR.
2. Separar banco transacional de analytics.
3. Implementar isolamento enterprise, SSO e contratos de SLA.
4. Criar equipe permanente de segurança, dados e infraestrutura.
5. Adotar suporte 24/7 durante o período eleitoral.

### Orçamento mensal estimado

**R$ 50.000–150.000+**, condicionado a contratos enterprise e SLA.

---

## Política de IA

- Usar Gemini 2.5 Flash-Lite para classificação em massa.
- Usar Gemini 2.5 Flash somente para recomendações e relatórios finais.
- Usar processamento batch quando não houver necessidade de tempo real.
- Limitar tokens, armazenar resultados e evitar reprocessamento.
- Não usar grounding pago sem aprovação por plano/cliente.

## Plano dos próximos 30 dias

| Semana | Entrega | Responsável |
|---|---|---|
| 1 | Publicar segurança, login, ativação e migrations | Tecnologia |
| 1 | Configurar limites e alertas de custo | Tecnologia |
| 2 | Remover mocks de Dashboard, Mapa e War Room | Produto/Tecnologia |
| 2 | Criar métricas de consumo por campanha | Dados |
| 3 | Implantar cobrança e planos comerciais | Produto/Financeiro |
| 3 | Teste de carga para 150 usuários simultâneos | Tecnologia |
| 4 | Onboarding dos primeiros 10 clientes | Comercial/Suporte |
| 4 | Revisão de custos, margem e gargalos | Direção |

## Fontes oficiais de preço

- Supabase Pro: US$ 25/mês; compute Micro ~US$ 10 coberto pelo crédito mensal; Small ~US$ 15; Medium ~US$ 60.
- Vercel Pro: US$ 20/mês, com US$ 20 de crédito de uso.
- Gemini 2.5 Flash-Lite: US$ 0,10 por 1 milhão de tokens de entrada e US$ 0,40 de saída.
- Gemini 2.5 Flash: US$ 0,30 por 1 milhão de tokens de entrada e US$ 2,50 de saída.

Os custos reais variam conforme câmbio, impostos, volume de tokens, armazenamento, egress e quantidade de usuários.
