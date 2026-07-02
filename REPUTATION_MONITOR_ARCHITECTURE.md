# MONITOR DE REPUTAÇÃO — ARQUITETURA
**Data:** 2026-06-13
**Status:** Arquitetura definida

---

## VISÃO GERAL

Monitoramento em ciclos de menções ao candidato, partido e temas sensíveis.
Não é "tempo real" — é coleta periódica com frequência configurável.

```
Fontes (RSS/API)
    │
    ▼
monitoring_jobs (cron)
    │
    ▼
Edge Function: monitor-reputation
    │── coleta menções
    │── classifica via Gemini (sentimento + risco)
    │── salva em reputation_mentions
    │── se risco alto → cria crisis_alert
    │── atualiza monitoring_jobs.ultima_execucao
    │
    ▼
Frontend consulta reputation_mentions
```

---

## TABELAS

### monitored_terms
Termos que o sistema busca nas fontes.

| Campo | Tipo | Descrição |
|-------|------|-----------|
| id | UUID | PK |
| campanha_id | UUID | FK campanhas |
| termo | VARCHAR(200) | ex: "João Silva", "Partido X Niterói" |
| tipo | VARCHAR(30) | candidato, partido, tema, adversario |
| ativo | BOOLEAN | |
| created_at | TIMESTAMPTZ | |

**Seed automático no onboarding:**
- Nome do candidato
- Nome de urna
- Partido + UF
- Concorrentes cadastrados
- Temas principais

### reputation_mentions
Menções coletadas e classificadas.

| Campo | Tipo | Descrição |
|-------|------|-----------|
| id | UUID | PK |
| campanha_id | UUID | FK |
| monitored_term_id | UUID | FK |
| titulo | TEXT | |
| conteudo | TEXT | |
| fonte | VARCHAR(200) | nome da fonte |
| url | TEXT | |
| plataforma | ENUM | instagram, facebook, twitter_x, site, etc |
| sentimento | ENUM | positivo, negativo, neutro, critico |
| risco_reputacional | 0-10 | |
| risco_politico | 0-10 | |
| risco_juridico | 0-10 | |
| risco_comunicacional | 0-10 | |
| recomendacao_resposta | TEXT | gerada por IA |
| encaminhado_crise | BOOLEAN | |
| crisis_alert_id | UUID | FK se encaminhado |
| processado_por | VARCHAR | gemini |
| coletado_em | TIMESTAMPTZ | |

### monitoring_jobs
Controle de execução dos ciclos.

| Campo | Tipo | Descrição |
|-------|------|-----------|
| id | UUID | PK |
| campanha_id | UUID | FK |
| tipo | VARCHAR | ciclo, manual |
| status | VARCHAR | ativo, pausado, erro |
| frequencia_minutos | INT | 60 default |
| ultima_execucao | TIMESTAMPTZ | |
| proxima_execucao | TIMESTAMPTZ | |
| mencoes_encontradas | INT | |
| erro | TEXT | |

### crisis_alerts (já definida no schema)
Alertas gerados automaticamente quando risco > 7.

---

## FONTES DE DADOS

### Fase 1 (MVP — sem custo)
| Fonte | Método | Frequência |
|-------|--------|-----------|
| Google News RSS | RSS parse | 60 min |
| Google Alerts | RSS (se configurado) | 60 min |

### Fase 2 (escala)
| Fonte | Método | Custo |
|-------|--------|-------|
| Twitter/X API | API v2 | ~$100/mês |
| Meta CrowdTangle | API | sob demanda |
| YouTube Data API | API gratuita | free tier |
| Reddit | API gratuita | free |

### Fase 3 (enterprise)
| Fonte | Método |
|-------|--------|
| Brandwatch / Meltwater | API enterprise |
| Tribunal Superior Eleitoral | scraping autorizado |
| Diário Oficial | scraping autorizado |

---

## EDGE FUNCTION: monitor-reputation

```typescript
// supabase/functions/monitor-reputation/index.ts

// 1. Buscar jobs ativos com proxima_execucao <= NOW()
// 2. Para cada job:
//    a. Buscar monitored_terms da campanha
//    b. Para cada termo:
//       - Buscar no Google News RSS
//       - Classificar via Gemini (sentimento + risco)
//       - Deduplicar por URL
//       - Salvar em reputation_mentions
//    c. Se risco > 7 em qualquer menção:
//       - Criar crisis_alert
//       - Marcar encaminhado_crise = true
//    d. Atualizar monitoring_jobs
// 3. Agendar próxima execução
```

**Prompt Gemini para classificação:**
```
Classifique esta menção sobre o candidato {nome}:

TÍTULO: {titulo}
CONTEÚDO: {conteudo}
FONTE: {fonte}

Retorne JSON:
{
  "sentimento": "positivo | negativo | neutro | critico",
  "risco_reputacional": 0-10,
  "risco_politico": 0-10,
  "risco_juridico": 0-10,
  "risco_comunicacional": 0-10,
  "resumo": "uma frase",
  "recomendacao": "ação sugerida ou null",
  "encaminhar_crise": true/false
}
```

---

## FREQUÊNCIAS

| Modo | Frequência | Trigger |
|------|-----------|---------|
| Normal | 60 minutos | Cron |
| Campanha ativa | 30 minutos | Cron |
| Crise detectada | 5-10 minutos | Cron acelerado |
| Manual | Imediato | Botão "Buscar agora" |

**Lógica de aceleração:**
```
Se existe crisis_alert aberto com urgencia >= 8:
  → frequencia = 5 min
Se existe crisis_alert aberto com urgencia >= 5:
  → frequencia = 15 min
Se campanha.status == 'ativa' e estamos em período eleitoral:
  → frequencia = 30 min
Senão:
  → frequencia = 60 min
```

---

## INTEGRAÇÕES

### → Sala de Crise
Quando `encaminhar_crise = true`:
1. Criar `crisis_alert` com dados da menção
2. Marcar menção com `encaminhado_crise = true`
3. Notificar frontend (realtime subscription ou polling)

### → Biblioteca
Menções relevantes podem ser salvas na biblioteca:
- Botão "Salvar na Biblioteca" no frontend
- Cria `library_asset` com origem = "monitoramento"

### → Relatórios
Seção "Monitoramento de Reputação" no relatório inclui:
- Total de menções no período
- Breakdown por sentimento
- Top fontes
- Alertas gerados
- Tendência de sentimento

---

## DASHBOARD DE MONITORAMENTO (/monitoramento)

### Métricas principais
- Total de menções (período)
- Sentimento predominante
- Menções negativas/críticas
- Alertas de crise gerados
- Fontes mais ativas

### Componentes
1. **Timeline de menções** — feed cronológico com badges de sentimento
2. **Gráfico de sentimento** — evolução ao longo do tempo
3. **Termos monitorados** — lista com status e contagem
4. **Alertas ativos** — menções com risco > 7
5. **Botão "Buscar agora"** — trigger manual
6. **Configuração de frequência** — dropdown

### Filtros
- Período (7d, 15d, 30d, custom)
- Sentimento
- Fonte
- Termo
- Risco mínimo

---

## TERMINOLOGIA

| Usar | Não usar |
|------|----------|
| Monitoramento em ciclos | Tempo real |
| Coleta periódica | Streaming |
| Frequência configurável | Monitoramento 24/7 |
| Detecção de risco | Espionagem |
| Dados públicos | Dados privados |

---

## PRÓXIMOS PASSOS

1. Criar Edge Function `monitor-reputation`
2. Implementar coleta via Google News RSS (reutilizar lógica de `varrer-noticias`)
3. Criar cron job no Supabase (pg_cron ou externo)
4. Implementar frontend `/monitoramento`
5. Integrar com Sala de Crise
6. Fase 2: adicionar fontes de API
