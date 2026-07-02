# DIRETOR_IA_TERRITORIAL_ARCHITECTURE — Camada de consulta real

**Princípio inegociável:** separar **cálculo/seleção** (código + SQL determinístico) de **explicação** (LLM). O LLM nunca cria municípios, números ou rankings.

```
Pergunta
 → 1. Classificador de intenção (LLM→JSON validado por Zod)
 → 2. Data Planner (determinístico: dimensões necessárias × disponíveis)
 → 3. DataCoverageService (status por dimensão)
 → 4. TerritorialStrategyService (consulta vw_diretor_territorial_eleitoral)
 → 5. Resultado estruturado (contrato por município, com null explícito)
 → 6. Narrador LLM (recebe SÓ o resultado + regras) → texto
 → 7. UI renderiza blocos (sem JSON cru) + evidências + limitações
```

## 1. Classificador de intenção
LLM retorna JSON validado por Zod. Intenções: `territorial_prioritization`, `digital_prioritization`, `field_prioritization`, `hybrid_strategy`, `electoral_potential`, `audience_analysis`, `competitor_analysis`, `thematic_opportunity`, `content_strategy`, `crisis_analysis`, `data_quality`, `unsupported`.

A pergunta do print → `primary_intent: hybrid_strategy`; secundárias: territorial+digital+field; geografia `{uf:SP, granularity:municipio}`; `needs_electoral_data:true, needs_digital_data:true, needs_operational_data:true`.

JSON inválido → não seguir silencioso: registra erro, fallback seguro, informa que não interpretou.

## 2. Data Planner (determinístico)
Cruza dimensões requeridas × disponíveis (do DataCoverageService). Define `answer_mode`:
- `full` (todas dimensões disponíveis), `partial_with_limitations` (faltam dimensões), `refuse` (nenhuma).
Para a pergunta do print, hoje: eleitoral=disponível, digital=not_connected, operacional=ausente → `partial_with_limitations`.

## 3. DataCoverageService
Por dimensão (eleitoral, demográfica, temática, digital_orgânica, mídia_paga, operacional, concorrência, notícias, logística): status ∈ `available|partial|stale|insufficient|not_connected|error` + `coverage 0..1` + `updated_at`. **TSE nunca conta como cobertura digital.**

## 4. TerritorialStrategyService
`analyzeHybridStrategy({campanhaId, uf, granularity, limit, asOfDate})`. Consulta `vw_diretor_territorial_eleitoral` (migration 034). Produz dois rankings honestos:
- **pool absoluto** (`ranking_volume`) → "onde estão os votos endereçáveis" (relevante p/ Dep. Federal estadual).
- **afinidade** (`ranking_share`) → "onde o bloco é proporcionalmente mais forte".
Nunca deriva força digital de dado eleitoral.

## 5. Contrato por município
```json
{ "municipio_id":"", "municipio":"", "classification":"field_priority|pool_priority|...",
  "rank":1,
  "metrics":{"share_historico_bloco":null,"volume_historico_bloco":null,"eleitorado":null,
             "comparecimento":null,"digital_strength":null,"operational_capacity":null},
  "confidence":{"level":"moderate","score":63,"reasons":[]},
  "evidence":[], "limitations":[], "recommended_actions":[] }
```
Campo numérico ausente = `null` + status. **Nunca zero/fallback.** `digital_strength` e `operational_capacity` = `null` enquanto não conectados.

## 6. Narrador (prompt interno)
> Responda exclusivamente com base nos dados estruturados fornecidos. Não crie municípios, números, rankings ou justificativas. Diferencie fato, estimativa e limitação. Quando uma dimensão estiver ausente, declare isso claramente.

## 7. Cache/registro auditável
Chave = `hash(campanha_id + user_message + intent + geography + data_version + model_version)`. Tabelas `diretor_ia_queries`, `diretor_ia_query_sources`, `diretor_ia_responses` (sem segredos). Duas perguntas diferentes → chaves diferentes. Erro → mensagem honesta, nunca mock.

## 8. Quadrantes A/B/C/D
Só renderizar quando **ambos** os eixos (digital × eleitoral) tiverem dado suficiente. Hoje o eixo digital municipal não existe → **não exibir quadrantes**; usar a resposta parcial em 3 blocos (eleitoral / presencial / digital-pendente).

## 9. O que falta para "internet" funcionar de verdade
Audiência/alcance/engajamento **por município** (Meta/Instagram/Metricool/Windsor/Motion). Enquanto não houver, o Diretor IA declara a limitação — não inventa.
