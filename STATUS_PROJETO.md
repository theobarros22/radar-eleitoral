# RADAR ELEITORAL — STATUS DO PROJETO
**Atualizado:** 2026-06-26
**Plataforma:** radareleitoral.ia.br
**Banco:** Supabase `oshiovjmopuyrxzborli` (sa-east-1)

---

## STACK

| Camada | Tecnologia |
|---|---|
| Frontend | TanStack Start + React 19 + TypeScript + Tailwind + Shadcn UI |
| Backend | Supabase PostgreSQL + PostGIS |
| Mapas | Leaflet + OpenStreetMap |
| IA | Gemini (Antigravity) + Claude (arquiteto) |
| Deploy | Vercel → radareleitoral.ia.br |

---

## O QUE JA ESTA PRONTO

### Infraestrutura
- [x] Supabase criado e configurado (sa-east-1)
- [x] PostGIS habilitado
- [x] Vercel deploy configurado com domínio radareleitoral.ia.br
- [x] Schema completo: 20+ migrations aplicadas

### Autenticacao & Acesso
- [x] AuthProvider com Supabase Auth
- [x] Sistema de Trial Gate (ADM / trial / pago)
- [x] TrialBanner para usuarios em trial
- [x] Console Mestre (`/master`) para platform admin
- [x] Rota `/adm` para acesso sem cadastro (admin)

### Interface
- [x] Sidebar com todas as rotas
- [x] TopBar com status live
- [x] CampaignProvider (contexto de campanha ativa)
- [x] Product Tour com Driver.js (dark theme #58FF3A)
  - Auto-inicia para novos usuarios (1.5s delay)
  - Botao "TOUR DO SISTEMA" na sidebar
  - Hover 800ms para disparar tour
  - LocalStorage `radar_tour_v1` para nao repetir
- [x] Mapa Tatico com Leaflet + locais de votacao
- [x] Rota /espectro com mapa ideológico + FeedNoticias
- [x] Todas as rotas criadas (warroom, dashboard, mapa, ranking, diagnostico, etc.)

### Dados TSE — MG 2024
| Tabela | Status | Registros |
|---|---|---|
| tse_candidatos | ⚠️ Importado, cd_municipio nulo — AGUARDANDO CORREÇÃO | ~12k |
| tse_votacao_secao | ✅ Importado com votos | ~4M+ |
| tse_locais_votacao | ✅ Importado COM coordenadas | ~8.5k |
| tse_perfil_eleitorado | ✅ Importado | ~2M+ |

### Scripts & Automacao
- [x] `etl_mg_2024.py` — pipeline completo MG 2024 (corrigido em 2026-06-26)
- [x] `INSTRUCOES_ANTIGRAVITY.md` — guia para agente Gemini executar ETL
- [x] Facebook Agent (Playwright headless) — em ajuste (headless=false funciona)

---

## O QUE FALTA

### PRIORIDADE 1 — Correção de Dados (Antigravity executando)
- [ ] **Task #18:** Re-importar candidatos MG com `SG_UE` como `cd_municipio`
  - Script corrigido: `etl_mg_2024.py` (linha transform_candidato)
  - Instrucao: `INSTRUCOES_ANTIGRAVITY.md` → Tarefa 1

### PRIORIDADE 2 — Views de Cruzamento
- [ ] **Task #19:** Aplicar Migration 026 no Supabase
  - Arquivo: `app/supabase/migrations/026_views_cruzamento.sql`
  - Views: `vw_resultado_zona`, `vw_ranking_territorial`, `vw_potencial_eleitoral`, `vw_perfil_demografico_zona`, `vw_resumo_municipal`
  - Instrucao: `INSTRUCOES_ANTIGRAVITY.md` → Tarefa 2

### PRIORIDADE 3 — Interface de Inteligencia
- [ ] **Task #19b:** Conectar views ao frontend (warroom, mapa, ranking, diagnostico)
- [ ] Mapa de calor usando `vw_resultado_zona` + coordenadas dos locais
- [ ] Ranking territorial usando `vw_ranking_territorial`
- [ ] Simulador de meta eleitoral usando `vw_potencial_eleitoral`

### PRIORIDADE 4 — Geocodificacao
- [ ] **Task #20:** Locais MG com latitude=null → Nominatim geocoding
  - Ja temos coordenadas para maioria dos MG
  - Verificar quais ainda estao nulos e geocodificar via API Nominatim

### PRIORIDADE 5 — Clientes
- [ ] **Task #6:** Cadastrar Galo (Paranaguá/PR) — BLOQUEADO ate sinal do Theo
- [ ] Rudson Paixao (Vereador BH) — possivel trial, NAO cadastrar ate sinal
  - WhatsApp: (31) 99790-4555
  - Email: ver.rudsonpaixao@cmbh.mg.gov.br

### FUTURO (pos-MVP)
- [ ] Modulo de noticias em tempo real (prioridade pos-lancamento)
- [ ] ETL para outros estados (SP, RJ, RS, BA...)
- [ ] Indice IOC / IAT / CVP (3 indices de inteligencia)
- [ ] Relatorios automaticos PDF/exportacao
- [ ] Integração N8N + multi-agentes

---

## ARQUITETURA MULTI-AGENTE (planejada)

```
Orchestrator: Claude (Volare Intelligence) — arquitetura, codigo, decisoes
Executor 1:   Antigravity (Gemini) — ETL, scripts Python, automacao
Executor 2:   ChatGPT — tarefas complementares (a definir)
Coordenacao:  N8N + Supabase task queue (Nivel 1 MVP: 2 dias)
```

---

## ARQUIVOS CHAVE

```
app/
  src/
    hooks/
      useProductTour.ts     — tour Driver.js
      useCampanha.ts        — campanha ativa
    styles/
      driver-tour.css       — dark theme do tour
    routes/
      __root.tsx            — layout principal + sidebar + CampaignProvider
      mapa/index.tsx        — mapa Leaflet com locais de votacao
      espectro/index.tsx    — mapa ideologico
  scripts/
    etl_mg_2024.py          — pipeline ETL MG 2024 (CORRIGIDO 2026-06-26)
    INSTRUCOES_ANTIGRAVITY.md — instrucoes para agente Gemini
  supabase/migrations/
    002_tse_tables.sql      — schema das 4 tabelas TSE
    026_views_cruzamento.sql — views de inteligencia (NOVO 2026-06-26)
STATUS_PROJETO.md           — este arquivo
```

---

## ACESSO RAPIDO

| O que | Onde |
|---|---|
| Plataforma | https://radareleitoral.ia.br |
| Supabase Dashboard | https://supabase.com/dashboard/project/oshiovjmopuyrxzborli |
| SQL Editor Supabase | https://supabase.com/dashboard/project/oshiovjmopuyrxzborli/editor |
| Vercel Deploy | https://vercel.com (buscar radar-eleitoral) |
