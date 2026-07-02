# CHECKPOINT_05 — Banco DEV Criado + Frontend Rodando

**Data:** 2026-06-11
**Status:** BANCO SUPABASE DEV ATIVO + FRONTEND LOCAL RODANDO

---

## RESUMO EXECUTIVO

1. **Novo projeto Supabase criado** — `oshiovjmopuyrxzborli` (RADAR ELEITORAL)
2. **Schema completo executado** — 15 tabelas, 3 materialized views, funções PostGIS, 7 RLS policies
3. **Frontend rodando** em `localhost:3001` com dados mock
4. **Todas as 5 telas** renderizando: Dashboard, War Room, Ranking, Match, Mapa Tático

---

## SUPABASE DEV

| Item | Valor |
|------|-------|
| Projeto | RADAR ELEITORAL |
| ID | `oshiovjmopuyrxzborli` |
| URL | `https://oshiovjmopuyrxzborli.supabase.co` |
| Região | South America (São Paulo) — sa-east-1 |
| Compute | MICRO (1GB RAM / 2-core ARM) |
| Custo | $10/mês |
| Publishable Key | `sb_publishable_DwBJeZt-yNvsn9yilICuxw_HNjnX98N` |
| Org | Theo Barros (PRO) |

### Schema criado (migration 000_FULL_DEV_SETUP.sql)

**Tabelas TSE (públicas):**
- `tse_candidatos` — candidatos históricos
- `tse_votacao_secao` — votação por seção (particionada: 2022, 2024, 2026)
- `tse_locais_votacao` — locais com PostGIS (geo GEOGRAPHY)
- `tse_perfil_eleitorado` — perfil demográfico
- `tse_prestacao_contas` — receitas/despesas

**Tabelas IBGE/DataSUS (públicas):**
- `ibge_municipios` — municípios com coordenadas
- `municipios_correspondencia` — TSE ↔ IBGE
- `ibge_indicadores` — IDH, PIB, renda
- `datasus_indicadores` — saúde

**Tabelas Core (multi-tenant, RLS):**
- `campanhas` — root multi-tenant (user_id → auth.users)
- `candidato_perfil` — DNA do candidato (IA)
- `campanha_territorios` — territórios vinculados
- `scores_territoriais` — IOC, IAT, CVP, risco, score_prioridade
- `recomendacoes` — geradas pela IA
- `relatorios` — exports

**Tabela Inteligência:**
- `inteligencia_territorial` — notícias classificadas por tema/sentimento/urgência

**Materialized Views:**
- `mv_espectro_zona` — espectro ideológico por zona
- `mv_perfil_zona` — perfil agregado por zona
- `mv_resumo_municipio` — resumo por município

**Funções PostGIS:**
- `fn_locais_no_raio(lat, lon, raio)` — busca espacial
- `fn_perfil_area(zonas[], uf, ano)` — perfil demográfico de área

**Tipos ENUM:**
- `tema_territorial` — 10 temas
- `sentimento_tipo` — positivo/negativo/neutro

---

## ALTERAÇÕES FEITAS NESTA SESSÃO

| Arquivo | Alteração |
|---------|-----------|
| `app/package.json` | Scripts trocados: vinxi → vite |
| `app/.env` | Criado com URL + publishable key |
| `app/.env.example` | Atualizado com novo project ID |
| `app/src/lib/supabase.ts` | URL fallback atualizada para novo projeto |
| `app/supabase/migrations/002_tse_tables.sql` | Adicionada partition 2026 |
| `app/supabase/migrations/000_FULL_DEV_SETUP.sql` | **NOVO** — Migration consolidada com fixes |

### Fixes aplicados na migration consolidada:
1. Função `update_atualizado_em()` criada (estava ausente)
2. FK corrigida: `locais_votacao(id)` → `tse_locais_votacao(id)`
3. Unique constraint de `scores_territoriais` trocada para índices parciais (nr_zona nullable)
4. Conflito de numeração 004 resolvido

---

## COMO RODAR

```bash
# Terminal
Set-Location "C:\Users\Theo Barros\Claude\Projects\RADAR ELEITORAL\app"
npm install
npx vite --port 3000
```

Acessa: `http://localhost:3001/dashboard`

---

## O QUE FALTA

### Prioridade 1 — Conectar dados reais
- [ ] Pipeline TSE: importar dados do SQLite → Supabase
- [ ] Substituir mocks por hooks Supabase em todos os componentes
- [ ] Configurar Auth (login) para RLS funcionar
- [ ] Atualizar `database.types.ts` com types gerados do Supabase

### Prioridade 2 — Telas pendentes
- [ ] DNA do Candidato — conectar ao perfil real
- [ ] Narrativas — gerador com Gemini
- [ ] Performance — métricas de campanha
- [ ] Sala de Crise — monitoramento

### Prioridade 3 — Infra
- [ ] Copiar projeto para `D:\PROJETO RADAR ELEITORAL`
- [ ] Deploy Vercel
- [ ] Configurar Edge Functions no Supabase

---

## ARMADILHAS CONHECIDAS

1. **PowerShell + paths com espaço**: usar `Set-Location "path"` em vez de `cd`
2. **Port 3000 ocupada**: Vite auto-muda para 3001
3. **Publishable key**: Supabase mudou formato — agora usa `sb_publishable_*` em vez de JWT `eyJ*`
4. **vite-tsconfig-paths**: Vite 8 suporta nativamente — warning aparece mas não quebra
5. **vinxi**: NÃO usar vinxi — scripts do package.json já apontam para vite

---

## STACK CONFIRMADA

- TanStack Start v1 (SPA mode via Vite 8)
- React 19 + TypeScript
- Tailwind CSS v4 (@tailwindcss/vite)
- Leaflet 1.9.4 + react-leaflet 5.0.0
- Recharts 2.15
- Supabase (PostgreSQL + PostGIS) — projeto `oshiovjmopuyrxzborli`
- Lucide React (ícones)
- Design System: Kinetic Command (#58FF3A)
