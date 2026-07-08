# RADAR ELEITORAL — STATUS DO PROJETO
**Atualizado:** 2026-06-27
**Plataforma:** radareleitoral.ia.br · **Banco:** Supabase `oshiovjmopuyrxzborli` (sa-east-1)
**Campanha-piloto:** Natthalia Paccola — Dep. Federal SP 2026 (`da2be10c-39b1-4f10-91cc-c6df67db32d3`)

> Fonte única de verdade do andamento. Substitui a versão de 2026-06-26.

---

## RESUMO EXECUTIVO
O trabalho recente foi **reconstruir a credibilidade da camada de dados e de score** antes de ligar o Diretor Territorial. Descobrimos e corrigimos falhas graves de fundação. Estado atual: **base eleitoral por cargo em homologação (D1)**; produto territorial ainda **não liberado** — corretamente.

---

## STACK (inalterada)
Frontend TanStack Start + React 19 + TS + Tailwind + Shadcn · Backend Supabase PostgreSQL + PostGIS · Mapas Leaflet/OSM · IA Gemini · Deploy Vercel.

## DIVISÃO DE AGENTES
- **Claude** — arquitetura, auditoria, SQL/migrations, scripts, backtest, docs. Sem acesso de rede ao Supabase (DNS bloqueado no sandbox).
- **Antigravity** — execução no Supabase (migrations, ETL, paridade) na máquina com `RADAR_DB_URL`.

---

## FASES

### Ciclo A — Auditoria e congelamento do modelo v0 (concluído, com ressalva)
- v0 reprovado: `fn_calcular_scores` usava `random()`; IOC/IAT/risco colineares; mapa fabricava score via `hashScore`.
- v0 congelado (031/032/033). Backtest real: v0 **anti-correlaciona** (rho~-0,19); só afinidade/share prevê (rho~+0,33, fraco). v0 nao pode ser produto.

### Diretor IA (chat) — correção parcial (concluído)
- Causa do JSON generico: mock hardcoded por palavra-chave em `aiConfig.ts` (disparava sempre por "Redes Sociais" no historico).
- Removido; erro honesto + `AIServiceUnavailableState`. View honesta `vw_diretor_territorial_eleitoral` (036) especificada.

### D0 / D0.1 — Integridade eleitoral por cargo (concluído, local)
- Base SQLite estava DUPLICADA 2x. Auditoria global (3,36M grupos): proporcionais 100% mult=2 (limpo); majoritarios mult=4 por falta de nr_turno (benigno).
- Totais canonicos: SP 2022 Dep. Federal = 22.785.931; SP 2024 Vereador = 21.417.790 (645 munic. cada).
- Referencias canonicas por municipio geradas e conferidas. Backtest revalidado na base dedup -> identico.
- Migrations: 035 slim (dim_cargo + colunas, sem UPDATE/indice pesado), 036 (view honesta), 037 (indice pos-carga).
- Scripts validados: preflight, loader idempotente (import_votacao_sqlite_dedup.py), paridade (d1_parity.py).

### D1 — Reimportacao por cargo + paridade no Supabase (EM ANDAMENTO — Antigravity)
- Preflight rodou: 7.632.606 linhas, sem cargo (estado pre-035 esperado).
- RADAR_DB_URL configurada (senha URL-encoded).
- PROXIMO: aplicar 035 slim (SQL Editor) -> carregar 2 recortes (loader) -> paridade tolerancia 0 -> 037 -> 036.

---

## PENDENTE (nao iniciado, deliberado)
- Modelo v1 (IOC/IAT/CVP reais) — so especificacao.
- Integracao do Diretor Territorial ao app.
- Dimensao digital por municipio (audiencia) — nao conectada; bloqueia "onde trabalhar pela internet".
- Modulo de noticias em tempo real.

## RISCOS ABERTOS
1. Paridade prova fidelidade da carga, nao a verdade do TSE — sem arquivos originais com cargo.
2. Senha do banco digitada em chat — rotacionar ao fim da D1.
3. Discrepancia Supabase (7,63M) vs SQLite (6,73M) — legado vira cargo_desconhecido, fora da analise.

## CRITERIO PARA "D0 APROVADA"
035 aplicada · cargo presente/rastreavel · 2022 e 2024 segregados · paridade por municipio (tol. 0) · 2a execucao idempotente · 036 validada · nenhuma tela com mock.

## PROXIMO PASSO UNICO
Antigravity aplica 035 slim no SQL Editor e reporta (colunas, dim_cargo 8 linhas, etl_runs/rejected). Claude revisa antes da carga.
