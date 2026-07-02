# Auditoria do Modelo Territorial V0 (Radar Eleitoral)

Este documento apresenta a auditoria técnica solicitada do modelo inicial de inteligência territorial (V0), implementado através das *migrations* 027 a 030.

## 1. Mapeamento de Fórmulas e Índices (Modelo V0)

Identificamos no banco (especificamente na migration `028_seed_scores_natthalia.sql`) que os índices são atualmente hardcoded e fortemente dependentes de uma única variável escalar (`score_medio`).

| Indicador | Fonte real | Fórmula | Problema | Risco |
| :--- | :--- | :--- | :--- | :--- |
| **IOC** (Oportunidade) | `score_medio` (`vw_receptividade_ranking_sp`) | `ROUND(score_medio::NUMERIC, 2)` | Depende diretamente de proxy passado (eleição 2024), não é independente | Alto |
| **IAT** (Aderência) | `score_medio` | `ROUND((score_medio * 0.80)::NUMERIC, 2)` | Colinear ao IOC (fórmula linear `IOC * 0.8`) | Alto |
| **CVP** (Custo por Voto) | volume estimado de votos proxy | `CASE WHEN votos > 100k THEN 1.5 ... ELSE 5.0` | Faixa de valores totalmente manual, sem amarração com custo real (Meta/Google Ads) | Alto |
| **Risco** | `score_medio` | `GREATEST(5, 100 - score_medio)` | Apenas a inversa linear do score médio | Moderado |
| **Concorrência** | Estimativa manual | `30.0` (Hardcoded) | Não avalia outros candidatos na região | Crítico |
| **Prioridade** | Scores derivados do `score_medio` | `IOC*0.4 + IAT*0.25 + IOC*0.15 + (100-risco)*0.1 + (100-30)*0.1` | Combinação unidimensional e cíclica (score é multiplicado por si mesmo de formas diferentes) | Crítico |

## 2. Views e Dependências

As seguintes *views* utilizam e propagam o `score_medio` a partir da proxy de votos 2024:
* `vw_receptividade_proxy_sp` (Cálculo primário por zona eleitoral)
* `vw_receptividade_proxy_sp_municipal` (Agregação municipal)
* `vw_receptividade_ranking_sp` (Join com locais de votação)

## 3. Pesos Partidários Definidos Manualmente (Migration 027)

Foi encontrada uma tabela CTE estática (hardcoded) definindo proximidade ideológica com o Solidariedade:
* `SOLIDARIEDADE` (100), `PODE` (75), `REPUBLICANOS` (70), `MDB` (65), `PSD` (65), `PP` (60), `PATRIOTA` (60), `PSDB` (55), `CIDADANIA` (55), etc.

## 4. Recomendações e Dores Hardcoded (Migrations 029 e 030)

* **Notícias Seedadas (029):** Foram inseridas manualmente 10 notícias (saúde, segurança, infraestrutura, habitação, meio ambiente, saneamento) focadas especificamente em Indaiatuba, Campinas e Jundiaí para a candidata Natthalia.
* **Recomendações (030):** 7 recomendações estratégicas hardcoded (Indaiatuba, Guarulhos, Limeira, Campinas, Crise Hídrica, Jundiaí e Meta Eleitoral) associadas diretamente ao `campanha_id` da Natthalia.

## 5. Telas e APIs Consumidoras

* A interface principal do aplicativo e a API do Supabase (REST via PostgREST) consomem diretamente as tabelas `scores_territoriais`, `campanha_territorios`, `candidato_perfil` e `recomendacoes`.
* Qualquer alteração nessas tabelas sem versionamento quebraria o estado atual da War Room apresentada em produção.

## 6. Vazamentos de Informação Futura (Data Leakage)

O modelo atual assume que o desempenho de partidos (candidatos proxy) de uma eleição municipal (2024) refletirá com total precisão o desempenho federal/estadual em 2026. A priorização é cíclica: o sistema calcula o IAT, CVP e Risco baseado no mesmo indicador (score proxy), o que cria uma falsa sensação de inteligência multidimensional para o usuário.

## 7. Dependências das Migrations

A cadeia de execução no Supabase é estritamente sequencial:
1. **027**: Cria a lógica fundamental e as views do score proxy.
2. **028**: Consome as views da 027 para semear os `scores_territoriais` da candidata.
3. **029**: Insere dados puramente manuais em `inteligencia_territorial` (desconectados do banco geográfico base).
4. **030**: Usa as views da 027 para inserir dados em `campanha_territorios` e cria recomendações manuais.

---

## ADENDO (Claude) — Achados CRÍTICOS fora da janela 027–030

A análise acima cobre 027–030. Mas os dois achados de **maior severidade** estão fora dessa janela e não podem ser omitidos (regra: não esconder limitações).

### A1 — `fn_calcular_scores` usa `random()` (migration 004:190-205)
A função canônica de cálculo de scores grava **números aleatórios**:
```sql
v_ioc := 50 + (random() * 40);
v_iat := 40 + (random() * 50);
v_cvp := 1.5 + (random() * 4);
v_risco := 10 + (random() * 60);
v_concorrencia := 20 + (random() * 60);
-- TODO: Implementar cálculo real (nunca feito)
```
Qualquer campanha pontuada por esta função (e não pelo seed manual 028) tem scores inventados. **Severidade: CRÍTICA.** É o núcleo do produto.

### A2 — Frontend fabrica scores por hash do nome do local (`useLocaisVotacao.ts:99-107`)
Quando não há score no banco, o mapa exibe IOC/IAT/CVP derivados do **hash do nome do local de votação**:
```js
const ioc = 30 + hashScore(l.nm_local + l.nm_municipio, 1) % 70;
const iat = 20 + hashScore(l.nm_local, 2) % 60;
cvp: +(10 - scoreFinal * 0.08).toFixed(2);
```
Visualmente plausível, totalmente fictício, indistinguível de dado real para o usuário. **Severidade: CRÍTICA. Risco reputacional direto.** Deve ser substituído por estado vazio honesto ("sem dados para este território") no Ciclo D.

### Consumidores a preservar no congelamento (5 hooks)
`useScores.ts`, `useWarRoom.ts`, `useTerritoriosReais.ts`, `useLocaisVotacao.ts`, `lib/database.types.ts`. A migration 033 só reclassifica rótulos — não altera valores nem colunas, então esses hooks continuam funcionando.

> Detalhamento completo com severidade por achado: versão estendida desta auditoria no histórico da sessão de 2026-06-26.
