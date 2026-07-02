# BACKTEST_V0_RESULTS — Resultados

> **STATUS: EXECUTADO (fonte: snapshot SQLite local, dados reais SP).**
> Execução-piloto rodada por Claude em 2026-06-26 sobre `radar_eleitoral.db` (SP 2022 + 2024, dados reais TSE).
> A execução oficial sobre o Supabase de produção ainda cabe ao Antigravity (paridade prod) — ver `INSTRUCOES_ANTIGRAVITY_CICLO_A.md`. Os números abaixo são reais e reprodutíveis (`app/scripts/backtest/run_backtest_sqlite.py`, seed 42).

---

## 0. Metodologia e validade

- **Treino (features):** SP **2022**, cargo **Deputado Federal** — share do bloco de afinidade por município.
- **Alvo (validação):** SP **2024**, cargo **Vereador** — share do bloco de afinidade por município.
- **Leak-free:** anos distintos; nenhum dado de 2024 entra nas features.
- **Premissa testada:** é exatamente a do v0 — *a geografia do bloco em uma eleição prevê a geografia do bloco na seguinte*. (O v0 usa 2024 para projetar 2026; aqui testamos 2022→2024.)
- **Split:** estratificado por porte de município, 50/50, seed 42. Validação = 322 municípios (de 645 casados).
- **Ressalva:** alvo é cross-cargo (DF→Vereador) e cross-coligação; rótulos partidários mudam entre ciclos. O ideal (DF 2018 → DF 2022, mesmo cargo) exige carregar 2018. Logo, os números são um **piso indicativo**, não a palavra final.

---

## 1. Métricas por modelo (validação, 322 municípios)

| Modelo | Spearman ρ | Kendall τ | P@10 | P@20 | P@50 | NDCG@50 | MAE_n |
|---|---|---|---|---|---|---|---|
| B1 eleitorado | **−0.266** | −0.182 | 0.00 | 0.00 | 0.00 | 0.651 | 0.583 |
| B2 votos válidos | **−0.262** | −0.179 | 0.00 | 0.00 | 0.00 | 0.651 | 0.584 |
| B3 votação do bloco (volume) | **−0.195** | −0.134 | 0.00 | 0.00 | 0.00 | 0.653 | 0.582 |
| B4 afinidade (**share**) | **+0.333** | +0.226 | 0.10 | 0.15 | 0.26 | 0.829 | 0.176 |
| **M0 territorial_v0** (≈ volume do bloco) | **−0.195** | −0.134 | 0.00 | 0.00 | 0.00 | 0.653 | 0.582 |

## 2. Ganho do v0 sobre baselines

| Comparação | Δ Spearman | Δ P@20 | Veredito |
|---|---|---|---|
| v0 − B1 eleitorado | +0.071 | 0.00 | empate (ambos ruins) |
| v0 − B2 votos válidos | +0.067 | 0.00 | empate (ambos ruins) |
| v0 − **B4 afinidade (share)** | **−0.528** | **−0.150** | **v0 PERDE** |

---

## 3. Leitura — o que isto prova

1. **O `territorial_v0` anti-correlaciona com o alvo (ρ = −0.195).** Como sinal de *onde o bloco tem força relativa*, ele aponta para o lado errado. Não é só "não agrega" — ele subtrai.
2. **P@10/@20/@50 = 0 para todos os modelos de volume.** Os top municípios por volume do bloco **não são** os top por share. Confirmado empiricamente o "ranqueia o óbvio/tamanho" da auditoria (Achados 2 e 4).
3. **Só o share (B4) prediz — e fraco (ρ = 0.333).** A abordagem proxy tem teto baixo mesmo no melhor caso. Um v1 sério precisa das dimensões extras (demográfica, digital, temática) para superar 0.33; share sozinho não basta.
4. **A inversão é gritante nos erros:** Jundiaí, Mauá, Itapecerica (grandes) o v0 coloca no topo (prev. 4, 7, 32) mas estão lá embaixo em share (real 287, 288, 312). Municípios pequenos com alto share do bloco (São João do Pau d'Alho, Nova Canaã) o v0 joga para o fim.

## 4. Top 10 erros de posição (v0)

| Município | Pos. prevista (v0) | Pos. real (share 2024) | Erro |
|---|---|---|---|
| São João do Pau d'Alho | 322 | 1 | +321 |
| São João de Iracema | 305 | 1 | +304 |
| Nova Canaã Paulista | 304 | 1 | +303 |
| Marinópolis | 300 | 1 | +299 |
| Flora Rica | 310 | 11 | +299 |
| União Paulista | 321 | 33 | +288 |
| Turiúba | 319 | 35 | +284 |
| Jundiaí | 4 | 287 | −283 |
| Mauá | 7 | 288 | −281 |
| Itapecerica da Serra | 32 | 312 | −280 |

> Padrão: erros positivos = cidades pequenas com alto share que o v0 ignora; erros negativos = cidades grandes que o v0 prioriza por volume mas têm share baixo.

---

## 5. Limitações desta execução

- Alvo cross-cargo (DF 2022 → Vereador 2024). O teste same-office (DF 2018 → DF 2022) é mais limpo e exige carregar SP 2018.
- Bloco de afinidade definido por lista de partidos (hipótese), igual ao v0 — herdamos a mesma fragilidade de propósito, para isolar o efeito.
- Fonte = snapshot SQLite local; falta a execução de paridade no Supabase de produção (Antigravity).
- Vereador tem dinâmica hiperlocal; parte do ρ baixo de B4 vem disso, não só do modelo.

## 6. Veredito do Ciclo A

- [x] **`CICLO A APROVADO COM RESSALVAS`**

**Ressalvas:** (1) execução oficial no Supabase pendente (Antigravity); (2) repetir com alvo same-office após carregar 2018.

**Recomendação objetiva sobre a viabilidade do v1:**
O v0 está **reprovado como produto** — anti-correlaciona com o alvo e ranqueia por tamanho. **Não pode ser exibido como inteligência calculada.** O v1 é viável e necessário, mas o backtest impõe duas condições de projeto:
1. **Trabalhar em share/afinidade, nunca volume** (o volume inverte o sinal).
2. **Não esperar milagre de dados eleitorais sozinhos** (teto ~0.33). O ganho real do v1 virá das dimensões que o v0 não tem: aderência demográfica (perfil da zona × DNA), digital (audiência da Natthalia por município) e temática (notícias/dores locais). É aí que está o diferencial defensável.

Prioridade imediata recomendada (antes do Ciclo B): substituir o fallback `hashScore` e os scores `random()` por **estado vazio honesto**, para não exibir número fabricado a cliente enquanto o v1 não existe.
