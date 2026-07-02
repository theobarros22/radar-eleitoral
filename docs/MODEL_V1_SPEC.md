# MODEL_V1_SPEC — Especificação do Modelo Territorial v1

**Status:** especificação (não implementar antes da aprovação do Ciclo A).
**Princípio:** cada índice mede um conceito independente, é explicável, versionado e carrega confiança. Pesos são **configuração versionada marcada como hipótese**, calibrada e validada no backtest — nunca verdade hardcoded.

---

## 1. Componentes (independentes por construção)

### IOC — Índice de Oportunidade Competitiva
Apoio acessível ainda não capturado, ajustado pela concorrência.

```
pool_enderecavel = eleitorado_total
                 × comparecimento_esperado      (histórico do território)
                 × taxa_votos_validos           (1 − brancos − nulos)
                 × participacao_bloco_acessivel  (share histórico do bloco)

oportunidade_nao_convertida = max(pool_enderecavel − apoio_atual_estimado, 0)

IOC_bruto = oportunidade_nao_convertida × (1 − fator_concorrencia)
IOC = normalizar_0_100(IOC_bruto)        # normalização por quantil, não por max
```
Ajustes: força de incumbentes, fragmentação, saturação partidária, volatilidade. Sem pesos partidários como verdade — se usados, ficam em config versionada com confiança baixa até o backtest validar.

### IAT — Índice de Aderência Territorial (multidimensional real)
```
IAT = 0.35·aderencia_demografica
    + 0.30·aderencia_tematica
    + 0.20·aderencia_digital
    + 0.15·aderencia_historica
```
(pesos = configuração inicial, hipótese)

- **Demográfica:** match entre perfil agregado da zona (`tse_perfil_eleitorado`) e o perfil agregado da candidatura. Para Natthalia: predominância feminina 35–54 (feature comprovada via Instagram analytics). Apenas agregado; **nunca inferência individual**.
- **Temática:** DNA do candidato × dores locais × notícias × tendências (cruza `inteligencia_territorial`).
- **Digital:** audiência/engajamento/alcance/crescimento por localização (Meta/Metricool/Windsor — via contratos da Fase 3; se indisponível, feature flag, sem inventar).
- **Histórica:** desempenho de candidatos comparáveis e do partido/temas.

### CVP — Custo por Voto Incremental Projetado
```
impressoes        = orcamento / cpm × 1000
alcance_unico     = impressoes × fator_frequencia
apoio_incremental = alcance_unico × taxa_engajamento × taxa_afinidade × taxa_conversao_apoio
cvp               = orcamento / apoio_incremental
eficiencia_custo  = normalizar_inverso(cvp)
```
Reportar cenário central, otimista, conservador + confiança. Sem CPM real → marcar como estimativa de baixa confiança.

### Componentes separados (não fundir no IOC/IAT)
`concorrencia`, `momentum`, `capacidade_operacional`, `risco` (reputacional, jurídico, operacional, rejeição, qualidade-de-dados, volatilidade) — cada um como dimensão própria em `score_snapshots`.

---

## 2. Score de prioridade
Combinação **documentada e versionada** dos componentes, com pesos calibrados no backtest. Gravar contribuição de cada componente em `score_evidencias` (explicabilidade).

---

## 3. Confiança (0–100) — obrigatória em todo score
```
confianca = f(cobertura_fontes, atualidade, qualidade_fontes,
              tamanho_amostra, concordancia_entre_sinais,
              estabilidade_temporal, qualidade_geografica)
```
Composição configurável (não multiplicação direta, que colapsa). Faixas: 80–100 alta · 60–79 moderada · 40–59 baixa · <40 insuficiente. Confiança insuficiente **não gera recomendação automática forte**.

---

## 4. Suavização (empirical Bayes)
Territórios com baixa amostra: gravar `valor_bruto`, `valor_suavizado` (shrink para prior regional), `tamanho_amostra`, `intervalo_incerteza`. Aplicar a zonas pequenas, baixa cobertura, poucos registros digitais.

---

## 5. Multidimensionalidade — critério de aceite
IOC, IAT, CVP devem ter correlação cruzada **< 0.7** no conjunto real. Se colapsarem em uma variável (como no v0), o v1 reprova.

---

## 6. Coexistência v0/v1
`modelos_score.status`: `draft → testing → shadow → active → deprecated`. v1 roda em `shadow` e só vira `active` após superar baselines no backtest (ver `BACKTEST_PLAN.md` §7). Feature flag no frontend + comparador v0×v1 na War Room (Ciclo D).

---

## 7. Guardrails
Apenas dados públicos e agregados; tamanho mínimo de grupo. Proibido inferir religião/saúde/orientação/raça individuais ou microtargeting de pessoas. Toda recomendação separa fato / estimativa / hipótese / recomendação. Comunicação revisável futuramente pelo módulo Sinal Verde.
