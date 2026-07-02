# BACKTEST_PLAN — Validação Histórica dos Modelos Territoriais

**Projeto:** Radar Eleitoral IA
**Objetivo:** medir, de forma reprodutível e sem vazamento, a acurácia do `territorial_v0` contra baselines triviais, estabelecendo o piso que o `territorial_v1` precisará superar.
**Regra:** o v1 só substitui o v0 se superar **todas** as baselines nas métricas de ranking, no conjunto de validação.

---

## 1. O problema central: vazamento de alvo

A receptividade proxy v0 é construída sobre votos de **SP 2024**. Validar contra qualquer desfecho de 2024 é circular (ver `MODEL_AUDIT_V0.md`, Achado 7).

**Regra anti-leakage:** o score de um território só pode usar dados **anteriores** à eleição-alvo.

| Eleição-alvo (validação) | Dados permitidos para gerar o score |
|---|---|
| 2024 | 2022, 2020, 2018 |
| 2022 | 2020, 2018, 2016 |

→ **Pré-requisito de dados:** carregar SP 2022 (votação por seção, perfil do eleitorado, locais) e, idealmente, 2018. **Tarefa do Antigravity.** Sem isso, o backtest leak-free não roda; só é possível um teste in-sample, que é inválido e **não deve ser reportado como acurácia.**

---

## 2. Definição do alvo (target)

O Radar prioriza **municípios** (e zonas) para um candidato. O alvo do backtest é, portanto, a **distribuição geográfica real de votos** de candidatos comparáveis.

**Alvo primário — `target_share_municipio`:**
> participação de votos do **bloco acessível** (Solidariedade + partidos de afinidade definidos em config versionada) no total de votos válidos do município, na eleição-alvo, para o cargo **Deputado Federal**.

**Alvo secundário — `target_candidato_real`:**
> distribuição municipal de votos de um candidato real a Dep. Federal SP de partido do bloco em 2024 (lista a ser extraída por Antigravity de `tse_votacao_secao` / `tse_candidatos`). Usado para avaliar o caso de uso "onde um candidato deste perfil performa".

Ambos os alvos são **percentuais normalizados por município**, nunca votos absolutos (para não premiar tamanho).

---

## 3. Baselines (o que o modelo precisa vencer)

Calculadas sobre os **mesmos dados permitidos** que o modelo:

| # | Baseline | Definição |
|---|---|---|
| B1 | Ranking por eleitorado | `eleitorado_total` do município |
| B2 | Ranking por votos válidos | total de votos válidos do município (eleição anterior) |
| B3 | Ranking por votação partidária | votos do partido do candidato (eleição anterior) |
| B4 | Ranking por afinidade proporcional | votos do **bloco** / votos válidos (share, não volume) |
| M0 | `territorial_v0` | `score_medio` da receptividade proxy |
| M1 | `territorial_v1` | modelo novo (Ciclo C) |

B1 e B2 são os "ranqueia o óbvio". **Se M0 não supera B2/B4, o v0 não agrega.** B4 é o concorrente honesto a vencer (share, não tamanho).

---

## 4. Protocolo

1. Selecionar eleição-alvo (2024) e congelar o conjunto de dados permitidos (≤2022).
2. Ocultar o desfecho-alvo.
3. Gerar scores de cada modelo/baseline usando **apenas** dados permitidos.
4. Split treino/validação **espacial por município**, estratificado por porte (pequeno/médio/grande). Treino para calibrar pesos (apenas v1); validação para reportar. **Nunca calibrar e avaliar no mesmo conjunto.**
5. Comparar ranking previsto × share real, por: município, zona, região (RM), e faixa de porte.
6. Reportar onde o modelo erra e por quê — não só a correlação agregada.

---

## 5. Métricas

**Ranking (principais):**
- Spearman ρ, Kendall τ (correlação de ordenação score × share real)
- Precision@10, @20, @50 (fração dos top-K previstos que estão no top-K real)
- Recall@K
- NDCG@10, @50 (ganho ponderado por posição)

**Magnitude (secundárias):**
- MAE normalizado, RMSE normalizado (sobre shares)

**Comparativas:**
- Ganho sobre cada baseline (Δρ, ΔPrecision@K) — **a métrica que decide v1 vs v0**
- Estabilidade por região e por porte de município (variância das métricas entre estratos)
- Calibração dos intervalos (quando v1 emitir intervalos): cobertura empírica vs nominal

**Regra de leitura:** correlação alta isolada não aprova. Exigir ganho consistente sobre B4 **e** estabilidade entre estratos.

---

## 6. Saída

Tabelas (migration 032): `backtest_execucoes`, `backtest_metricas`, `backtest_resultados_territorio`.
Relatório: `docs/BACKTEST_V0_RESULTS.md` (template já criado — preenchido pelo Antigravity após rodar).
Página: `/modelos/backtest` (Ciclo C — não agora).

---

## 7. Critério de aprovação do v1 (referência futura)

`territorial_v1` aprovado quando, no conjunto de **validação**:
- ρ(M1) > ρ(B4) e Precision@20(M1) > Precision@20(B4), com margem fora do ruído;
- métricas estáveis entre estratos de porte (sem colapso em municípios pequenos);
- componentes de IOC/IAT/CVP com correlação cruzada < 0.7 (multidimensionalidade real);
- confiança calibrada.

Enquanto não atingir, v1 roda em `shadow` ao lado do v0.
