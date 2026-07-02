# CHANGELOG — Radar Eleitoral

## [Ciclo A] 2026-06-26 — Auditoria, Congelamento e Backtest do Modelo v0
### Adicionado (Claude — arquitetura, não aplicado em prod)
- docs/MODEL_AUDIT_V0.md — auditoria do modelo v0 (+ adendo: random() e hashScore).
- docs/BACKTEST_PLAN.md — alvo, baselines (B1–B4), métricas, regra anti-leakage.
- docs/BACKTEST_V0_RESULTS.md — template (PENDENTE, preenchido pelo Antigravity).
- docs/MODEL_V1_SPEC.md — spec do v1 (IOC/IAT/CVP independentes, confiança, suavização).
- docs/INSTRUCOES_ANTIGRAVITY_CICLO_A.md — divisão de execução.
- app/supabase/migrations/031_model_versioning.sql — modelos_score, score_execucoes, score_snapshots, score_evidencias.
- app/supabase/migrations/032_backtest_tables.sql — backtest_execucoes, backtest_metricas, backtest_resultados_territorio.
- app/supabase/migrations/033_freeze_v0.sql — congela v0, rotula scores, marca recomendacoes origem=manual.
- app/scripts/backtest/{metrics.py,run_backtest.py,README.md} — harness de backtest (metrics smoke test OK).

### Achados críticos
- fn_calcular_scores (004) usa random(). | Frontend (useLocaisVotacao) fabrica scores via hashScore.
- Colinearidade ~85% dos índices (028). | Receptividade mede tamanho (027). | Vazamento de alvo: proxy sobre SP 2024.

### Pendente (Antigravity)
- Carregar SP 2022 (pré-requisito anti-leakage). | Aplicar 031/032/033 (após aprovação). | Rodar backtest. | Preencher resultados.


### Executado (Claude — backtest real, snapshot SQLite local SP)
- Descoberto: radar_eleitoral.db JÁ contém SP 2022 + 2024 reais (votação 6.7M linhas). Pré-requisito de dados atendido localmente.
- Rodado backtest leak-free: treino SP 2022 (Dep. Federal) -> valida SP 2024 (Vereador), 322 municípios.
- RESULTADO: territorial_v0 ρ=-0.195 (anti-correlaciona). B4 afinidade-share ρ=+0.333 (único positivo). v0 perde de B4 por Δρ=-0.528.
- Veredito: CICLO A APROVADO COM RESSALVAS. v0 reprovado como produto. Números em docs/BACKTEST_V0_RESULTS.md.
- app/scripts/backtest/run_backtest_sqlite.py (runner reprodutível, seed 42).

## [Diretor IA] 2026-06-26 — Correção da resposta territorial real
### Causa-raiz (docs/DIRETOR_IA_CURRENT_AUDIT.md)
- aiConfig.ts fetchGemini caía em MOCK por palavra-chave; "Redes Sociais" no histórico disparava sempre o mock de Instagram/TikTok -> JSON genérico repetido.
### Corrigido (Claude)
- aiConfig.ts: removidos os 4 mocks fabricados; sem backend agora LANÇA ERRO honesto (nenhuma resposta inventada).
- migration 034: vw_diretor_territorial_eleitoral (colunas eleitorais reais rotuladas como histórico; sem v0; limitação cargo documentada).
- docs: DIRETOR_IA_CURRENT_AUDIT, DIRETOR_IA_TERRITORIAL_ARCHITECTURE, DIRETOR_IA_TERRITORIAL_TEST_REPORT (com resposta corrigida real).
### IMPACTO da remoção do mock (telas que dependiam dele — exigem agora o gateway real)
- copilot, diretor-midia, warroom (resposta rápida), analise/candidato (DNA/arquétipo).
### Pendente (Antigravity)
- Aplicar 034; adicionar ds_cargo ao ETL; edge function diretor-territorial (intenção->planner->consulta->narrador); conectar audiência por município; capturar tela corrigida no app.

## [Etapa D0] 2026-06-26 — Integridade Eleitoral por Cargo
### Conflito de migration resolvido
- Removido 034_vw_diretor_territorial_eleitoral (colidia com 034_honest_empty_state do Antigravity, e era invalido sem cargo).
- Renumerado: 035_prepare_electoral_office_dimension + 036_director_territorial_electoral_view (so aplicar apos D0 aprovada).
### Achado-raiz do cargo
- migrate_tse_to_supabase.py::migrar_votacao NAO carregava cd_cargo/ds_cargo -> producao mistura cargos. Fonte SQLite TEM cargo.
- Qualidade real (SP): 2022 Dep Federal=45,5M votos/645 munic; 2024 Vereador=42,8M/645; zero nulos/negativos.
### Entregue (Claude)
- migrations 035/036; dim_cargo_eleitoral; etl_runs/etl_rejected_rows.
- app/scripts/etl/import_votacao_com_cargo.py (ETL corrigido: cargo + validacao + rejeicao, dry-run por padrao).
- Componente AIServiceUnavailableState + ligado ao copilot (sem mock, estado amigavel).
- Resposta-demonstracao rotulada 'EXEMPLO DE FORMATO'.
- docs: MIGRATION_SEQUENCE_AUDIT, ELECTORAL_SCHEMA_AUDIT, ELECTORAL_OFFICE_DATA_QUALITY_REPORT, DIRECTOR_TERRITORIAL_DATA_READINESS.
### Pendente (Antigravity)
- Aplicar 035; reimportar SP 2022 Dep Federal + SP 2024 Vereador com cargo; repetir queries de qualidade no Supabase; so entao aplicar 036.
### NAO feito (proibido nesta etapa)
- Deploy de Edge Function; modelo v1; conectar dimensao digital.

## [Etapa D1] 2026-06-26 — Reimportação por cargo + paridade (execução pendente)
### Veredito: D1 BLOQUEADA — CREDENCIAL OU PERMISSAO (execução ao vivo é do Antigravity)
- D0 permanece IMPLEMENTADA — HOMOLOGACAO NO SUPABASE PENDENTE (ETL sem erro != aprovado).
### Entregue (Claude, sem credencial)
- import_votacao_com_cargo.py REESCRITO idempotente (staging + NOT EXISTS por chave natural; sem TRUNCATE/DELETE; dry-run default).
- d1_parity.py (paridade por municipio, tolerancia 0, reprova divergencia compensada).
- d1_preflight.sql (read-only) e d1_quality.sql.
- Referencia SQLite verificada: SP2022 DF=45.571.862/645; SP2024 Vereador=42.835.580/645.
- docs: D1_OFFICE_DATA_HOMOLOGATION, D1_SQLITE_SUPABASE_PARITY_REPORT, D1_PREFLIGHT_REPORT, D1_SUPABASE_REIMPORT_REPORT.
### Pendente (Antigravity): preflight -> 035 -> ETL (2x) -> paridade PARIDADE_OK -> qualidade -> 036.
### NAO feito (proibido): Edge Function, integrar view, v1, recomendacoes.

## [Revisão Estática D0/D1] 2026-06-26 — ACHADO CRÍTICO: fonte duplicada
- SQLite votacao_secao está DUPLICADO 2.0x (cada municipio,zona,sq_candidato aparece 2x). nr_secao/nr_votavel NULOS.
- TOTAIS CORRIGIDOS: SP2022 Dep Federal 45.571.862 -> 22.785.931 ; SP2024 Vereador 42.835.580 -> 21.417.790.
- Backtest do Ciclo A NAO afetado (usa shares/rankings; duplicacao uniforme cancela).
- Chave natural do ETL estava quebrada (nr_secao/nr_votavel NULL) -> corrigida para sq_candidato + dedup da fonte (SELECT DISTINCT).
- 035: + coluna sq_candidato; bloco de rollback; nota de UPDATE em lote.
- d1_parity.py: dedup da referencia SQLite.
- Docs corrigidos: ELECTORAL_OFFICE_DATA_QUALITY_REPORT, D1_SQLITE_SUPABASE_PARITY_REPORT, D1_OFFICE_DATA_HOMOLOGATION.
- NOVO: docs/D0_D1_STATIC_REVIEW.md.
- Recomendacao: fonte canonica = arquivos ORIGINAIS do TSE (tem secao/turno/candidato, sem duplicacao); SQLite so p/ validacao cruzada apos dedup.

### NÃO alterado
- Nenhum score, recomendação ou tela de produção. v1 não ativado.

## [D0.1] 2026-06-26 — Auditoria de duplicacao, refs canonicas e revalidacao do backtest
- Auditoria (DB local indexado): SP2022 DF 1.114.620 grupos e SP2024 Vereador 157.848 grupos, 100% multiplicidade=2, 0 divergentes -> uniform_2x=TRUE provado.
- Totais canonicos confirmados: SP2022 DF=22.785.931; SP2024 Vereador=21.417.790 (645 munic cada).
- Backtest revalidado: bruto x dedup IDENTICOS (B4_share rho=0.2796; v0_volume rho=-0.2343, dif<1e-9). Conclusoes do Ciclo A preservadas.
- Refs canonicas geradas e verificadas: artifacts/canonical/sp_2022_deputado_federal_municipio.csv, sp_2024_vereador_municipio.csv (+manifest).
- Docs: SQLITE_DUPLICATION_AUDIT.md, BACKTEST_V0_DEDUPLICATED_REVALIDATION.md.
- Pendente (ambiente estavel/Antigravity): auditoria global todos anos/UFs; paridade com arquivos ORIGINAIS do TSE; teste ETL em Postgres local.
