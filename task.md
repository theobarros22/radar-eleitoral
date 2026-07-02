# task.md — Radar Eleitoral

## CICLO A — Auditoria, Congelamento e Backtest do v0
### Claude (concluído)
- [x] Auditoria do modelo v0 (docs/MODEL_AUDIT_V0.md + adendo)
- [x] Plano de backtest (docs/BACKTEST_PLAN.md)
- [x] Spec do v1 (docs/MODEL_V1_SPEC.md)
- [x] Migration 031 versionamento
- [x] Migration 032 backtest
- [x] Migration 033 congelamento v0 + origem das recomendações
- [x] Harness de backtest (metrics.py + run_backtest.py) — smoke test OK
- [x] Template de resultados + instruções Antigravity

### Antigravity (pendente — ver docs/INSTRUCOES_ANTIGRAVITY_CICLO_A.md)
- [ ] T1: Carregar SP 2022 (votação seção / perfil / locais)
- [ ] T2: Aplicar migrations 031→032→033 (staging→prod, após aprovação do SQL)
- [ ] T3: Definir alvo (share_bloco + candidato_real)
- [ ] T4: Rodar backtest (dry-run → persistir)
- [ ] T5: Preencher docs/BACKTEST_V0_RESULTS.md com números reais
- [ ] T6: Reportar ao Theo e aguardar decisão (NÃO iniciar Ciclo B)

## Critério de aprovação do Ciclo A
- [ ] v0 congelado e versionado  - [ ] fórmula documentada  - [ ] dados identificados
- [ ] alvo definido  - [ ] baselines calculadas  - [ ] v0 com métricas
- [ ] comparado a ranking por tamanho/votos válidos  - [ ] vazamentos identificados
- [ ] reprodutível  - [ ] nenhuma tela quebrada  - [ ] onde acerta/erra documentado


## ETAPA D1 (execução pendente — Antigravity)
- [ ] preflight read-only + relatorio
- [ ] aplicar 035
- [ ] dry-run ETL 2022 DF e 2024 Vereador
- [ ] carga --commit (2x, idempotente)
- [ ] paridade por municipio PARIDADE_OK (tol 0)
- [ ] qualidade (cargo/nulos/mistura/dup/rejeicoes)
- [ ] aplicar 036 e validar
- [ ] testar telas sem IA
- [ ] veredito final
