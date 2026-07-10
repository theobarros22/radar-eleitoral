# CHECKPOINT 31 — Auditoria, D0/D1 e Reconciliacao de Agentes
**Data:** 2026-06-27 · **Projeto:** Radar Eleitoral · Supabase oshiovjmopuyrxzborli
**Escopo deste checkpoint:** tudo feito desde "revise o projeto" ate a reconciliacao Claude x Antigravity.

## 1. CICLO A — Auditoria e congelamento do v0 (concluido)
- v0 reprovado: fn_calcular_scores usava random() (mig 004); IOC/IAT/risco colineares (mesma variavel); mapa fabricava score via hashScore (useLocaisVotacao.ts).
- Congelado via migrations 031 (modelos_score/versionamento), 032 (backtest tables), 033 (freeze v0 + origem das recomendacoes). Aplicadas 27/06 04:58.
- Backtest real (treino SP2022 DF -> valida SP2024 Vereador): v0/volume anti-correlaciona (rho~-0.19..-0.23); so afinidade/share preve (rho~+0.28..+0.33). VEREDITO: v0 nao pode ser produto.
- Docs: MODEL_AUDIT_V0, BACKTEST_PLAN, BACKTEST_V0_RESULTS, MODEL_V1_SPEC.

## 2. DIRETOR IA (chat) — causa-raiz corrigida
- JSON generico vinha de mock por palavra-chave em app/src/lib/aiConfig.ts (o historico continha "Redes Sociais" -> disparava sempre o mock de Instagram/TikTok).
- Removido o fallback fabricado -> erro honesto. Componente AIServiceUnavailableState + isAIUnavailableError.
- Docs: DIRETOR_IA_CURRENT_AUDIT, DIRETOR_IA_TERRITORIAL_ARCHITECTURE, DIRETOR_IA_TERRITORIAL_TEST_REPORT (resposta corrigida rotulada como EXEMPLO).

## 3. D0/D0.1 — Integridade eleitoral por cargo (concluido, local)
- Descoberta: SQLite radar_eleitoral.db estava DUPLICADO 2x. Totais reais deduplicados:
  SP 2022 Deputado Federal = 22.785.931; SP 2024 Vereador = 21.417.790 (645 munic. cada).
- Auditoria GLOBAL (14 particoes, 3.360.221 grupos): proporcionais 100% mult=2 (limpo);
  majoritarios (Presidente/Governador/Prefeito) mult=4 por FALTA de nr_turno no SQLite (benigno, turnos fundidos) -> 3.718 grupos divergentes, todos em cargos de 2 turnos.
- Backtest revalidado na base dedup: identico ao bruto (duplicacao uniforme cancela em share). Conclusoes preservadas.
- Referencias canonicas geradas: artifacts/canonical/*_municipio.csv + manifest (checksums).
- Docs: SQLITE_DUPLICATION_AUDIT, D0_D1_STATIC_REVIEW, BACKTEST_V0_DEDUPLICATED_REVALIDATION,
  ELECTORAL_SCHEMA_AUDIT, ELECTORAL_OFFICE_DATA_QUALITY_REPORT, MIGRATION_SEQUENCE_AUDIT, DIRECTOR_TERRITORIAL_DATA_READINESS.

## 4. D1 — Reimportacao por cargo + paridade (EM ANDAMENTO, Antigravity)
- RADAR_DB_URL configurada (senha URL-encoded). ROTACIONAR ao fim (foi digitada em chat).
- Preflight rodou: 7.632.606 linhas no Supabase, sem cargo (estado pre-035). (Nota: difere das 6,73M do SQLite; legado vira cargo_desconhecido, fora da analise.)
- 035 slim aplicada/pendente (dim_cargo + colunas, sem UPDATE/indice pesado). 037 indice CONCURRENTLY pos-carga.
- Migrations aplicadas retroativamente: 031/032/033 (27/06). 047 (FK scores->modelos_score) aplicada no banco MAS ainda sem arquivo no repo.

## 5. RECONCILIACAO com Antigravity (arquitetura canonica definida)
- Antigravity convergiu para arquitetura MELHOR: tabela-fato tse_resultado_municipio_partido (mig 038, grao municipio x cargo x partido, FK+CHECK+PK) e view vw_diretor_territorial_eleitoral (mig 039) lendo dela. Adotada como CANONICA.
- Loader canonico = app/scripts/etl/import_tse_municipio_partido.py (Antigravity; dedup+agrega, upsert idempotente, trata partido vazio).
- Antigravity tambem tem toolchain: download_tse.py, process_all_tse.py, aggregate_votacao.py, d1_apply_035.py, d1_snapshot.py, load_via_api.py, etc.

### Limpeza de redundancia feita por Claude (removido)
- migration 036 (view duplicada, superada pela 039).
- migration 037_index_votacao_cargo (indice redundante + colisao 037).
- scripts de loader de Claude (import_votacao_sqlite_dedup.py, import_resultado_municipio_partido.py) — alvo/tabela errada ou inferiores ao do Antigravity.
- d1_parity.py: repontado para tse_resultado_municipio_partido e consertado (estava truncado pelo mount).

## 6. DIVISAO DE AGENTES (nova regra — docs/DIVISAO_AGENTES.md)
- Claude = Arquiteto/Cientista/Revisor: auditoria, spec, backtest, revisao. NAO toca banco, NAO cria script de execucao (nao alcanca Supabase; mount trunca gravacoes).
- Antigravity = Executor: dono de migrations, ETL, scripts .py e execucao no Supabase.
- Regra: 1 artefato = 1 dono. Fluxo: Claude especifica -> Antigravity executa -> Claude revisa.

## 7. PENDENCIAS
Antigravity (dono):
- Versionar 047 (FK) como arquivo com DDL exato.
- Resolver colisao de numero 031 (model_versioning x tse_perfil_zona).
- Rodar carga (import_tse_municipio_partido.py) SP 2022 DF + 2024 Vereador; validar view 039; rodar paridade (alvo 22.785.931 / 21.417.790, tolerancia 0).
Claude:
- Revisar resultados de carga/paridade quando devolvidos.
- Backtest same-office 2018->2022 (quando 2018 disponivel) e evolucao da spec do v1.

## 8. NAO INICIADO (deliberado)
Modelo v1 (so spec) · integracao do Diretor Territorial ao app · dimensao digital por municipio · modulo de noticias.

## 9. RISCOS ABERTOS
1. Paridade prova fidelidade da carga (SQLite dedup), nao a verdade do TSE — validar com originais do TSE (download_tse.py em curso).
2. Senha do banco exposta em chat — rotacionar.
3. Divergencia de contagem Supabase(7,63M) x SQLite(6,73M) — legado cargo_desconhecido, fora da analise.
