# MODEL_V1_MATHEMATICAL_SPEC — Especificação matemática do modelo territorial v1

**Status:** CONCEITUAL. Não implementar até a base por cargo estar homologada (D1) e o backtest same-office (2018→2022) rodar. Pesos aqui são **hipóteses iniciais**, não verdade — todos calibráveis e versionados (`modelos_score.pesos_json`).
**Princípio herdado do Ciclo A:** o v0 falhou porque IOC/IAT/risco eram a mesma variável (volume). O v1 só é aceito se IOC, IAT e CVP tiverem **correlação cruzada < 0,7** em dados reais.

---

## 0. Notação
Para um território `t` (município ou zona), eleição de referência `e`, cargo `c`:
- `E_t` = eleitorado (perfil TSE)
- `comp_t` = comparecimento esperado ∈ [0,1] (histórico do território)
- `val_t` = taxa de votos válidos ∈ [0,1] (1 − brancos − nulos)
- `p_bloco,t` = participação histórica do bloco de afinidade ∈ [0,1] (share, NÃO volume)
- `apoio_t` = apoio atual estimado do candidato (0 se novo)
- `norm_q(x)` = normalização por **quantil** (rank→[0,100]); nunca por `max` (o v0 errou nisso).

---

## 1. IOC — Índice de Oportunidade Competitiva
**Conceito:** apoio *acessível ainda não capturado*, ajustado pela concorrência. NÃO é volume.

Pool endereçável (voto realista, não eleitorado bruto):
```
pool_t = E_t · comp_t · val_t · p_bloco,t
```
Oportunidade não convertida:
```
onc_t = max(pool_t − apoio_t, 0)
```
Ajuste competitivo (concorrência forte reduz a oportunidade real):
```
IOC_bruto_t = onc_t · (1 − fator_concorrencia_t)
IOC_t = norm_q(IOC_bruto_t)      # 0..100 por quantil
```
`fator_concorrencia_t ∈ [0,1]` = força relativa de adversários no bloco/território (§4).
Regra: `p_bloco,t` vem de dado histórico por cargo; pesos partidários do bloco ficam em config marcada como hipótese, com confiança baixa até o backtest.

---

## 2. IAT — Índice de Aderência Territorial (multidimensional, independente do IOC)
```
IAT_t = 0.35·A_demo_t + 0.30·A_tema_t + 0.20·A_digital_t + 0.15·A_hist_t
```
(pesos = hipótese inicial; calibrar)

- **A_demo_t** — similaridade entre o perfil demográfico agregado do território (`tse_perfil_eleitorado`: faixa etária, gênero, escolaridade) e o perfil-alvo da candidatura. Métrica: similaridade de cosseno entre vetores de proporção. Ex. Natthalia: alvo com peso em mulheres 35–54 (feature comprovada no relatório de IG). **Só agregado; nunca inferência individual.**
- **A_tema_t** — aderência entre o DNA temático do candidato e as dores locais (`inteligencia_territorial`: temas, urgência, sentimento). Métrica: soma ponderada de match tema×urgência, normalizada.
- **A_digital_t** — força digital por município (audiência/alcance/engajamento). **Bloqueada até a dimensão digital ser conectada**; enquanto ausente, entra como `null` e o peso é redistribuído (renormalização) + confiança reduzida. Nunca usar TSE como proxy digital.
- **A_hist_t** — desempenho histórico de candidatos comparáveis / do partido / de temas semelhantes no território (por cargo).

`IAT_t = norm_q(...)`. Independência: A_demo/A_tema/A_digital/A_hist medem sinais distintos → evita o colapso do v0.

---

## 3. CVP — Custo por Voto Incremental Projetado
**Conceito:** custo real, não CPM puro.
```
impressoes      = orcamento / cpm · 1000
alcance_unico   = impressoes / frequencia_media
apoio_incremental = alcance_unico · taxa_engajamento · taxa_afinidade · taxa_conversao_apoio
CVP             = orcamento / max(apoio_incremental, 1)
eficiencia_custo = norm_q_inversa(CVP)     # menor CVP → maior eficiência
```
Reportar **três cenários** (conservador / central / otimista) variando `taxa_conversao_apoio` e `cpm`, mais intervalo de incerteza. Sem CPM real por região → CVP marcado `estimativa_baixa_confianca`. Sem casas decimais falsas.

---

## 4. Componentes separados (NÃO fundir em IOC/IAT)
Cada um é dimensão própria em `score_snapshots`, com sua normalização:
- **Concorrência_t** — nº de competidores fortes, votação histórica de adversários, incumbência, força partidária, gasto declarado, presença digital, domínio temático.
- **Momentum_t** — variação recente de interesse/notícias/audiência/apoio (derivada temporal; requer séries — pós-conexão digital/notícias).
- **Capacidade_operacional_t** — apoiadores, lideranças, eventos, parceiros, custo/tempo de deslocamento. **Ausente hoje** → `null`, não zero.
- **Risco_t** — vetor separado: reputacional, jurídico, operacional, rejeição, qualidade-de-dados, volatilidade temática. Não somar num escalar único opaco.

---

## 5. Score de prioridade (combinação versionada)
```
Prioridade_t = w1·IOC + w2·IAT + w3·eficiencia_custo + w4·(100−Concorrencia)
             + w5·Momentum + w6·Capacidade − w7·Risco
```
Pesos iniciais (HIPÓTESE): w1=0.30, w2=0.25, w3=0.15, w4=0.10, w5=0.08, w6=0.07, w7=0.05 (Σ dos positivos=1.0; risco desconta).
Cada componente e sua contribuição gravados em `score_evidencias` (explicabilidade — "por que este score?"). Componentes `null` (ex.: digital, operacional) → renormalizar pesos disponíveis e **reduzir a confiança**, nunca imputar valor.

---

## 6. Confiança (0–100, obrigatória)
```
confianca_t = f(cobertura_fontes, atualidade, qualidade_fontes,
                tamanho_amostra, concordancia_entre_sinais,
                estabilidade_temporal, qualidade_geografica)
```
Composição documentada (média ponderada dos fatores, cada um em [0,1]) — **não** produto direto (colapsa). Faixas: 80–100 alta · 60–79 moderada · 40–59 baixa · <40 insuficiente. Confiança < 40 → sem recomendação automática forte. Suavização empirical-Bayes para amostras pequenas (grava `valor_bruto`, `valor_suavizado`, `n`, `intervalo`).

---

## 7. Critérios de aceite do v1 (gate)
1. Backtest same-office (2018→2022 Dep. Federal) supera baselines B1–B4 em Spearman e P@20, no conjunto de validação.
2. corr(IOC, IAT), corr(IOC, CVP), corr(IAT, CVP) todas **< 0,7** em dados reais.
3. Confiança calibrada (cobertura empírica ≈ nominal).
4. Sem componente derivado do v0 nem do SQLite duplicado.
Enquanto não passar: v1 roda em `shadow`, v0 permanece `deprecated`, produção não exibe v1.

---

## 8. Dependências de dados (o que falta)
- Comparecimento/válidos/brancos/nulos por território (parcial no TSE; enriquecer).
- Série temporal para Momentum (notícias/digital).
- Audiência por município (Meta/Metricool/Windsor) para A_digital e CVP real.
- Capacidade operacional (cadastro de campanha).
Sem esses, os respectivos componentes ficam `null` + confiança reduzida — o modelo degrada com honestidade, não com invenção.
