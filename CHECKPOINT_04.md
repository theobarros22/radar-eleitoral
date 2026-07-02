# CHECKPOINT_04 — Inteligência Territorial + Mapa Completo

**Data:** 2026-06-11
**Status:** MAPA TÁTICO COMPLETO + SISTEMA DE DORES LOCAIS
**Handoff para:** Antigravity

---

## RESUMO EXECUTIVO

O Radar Eleitoral agora tem:
1. **5 telas funcionais** renderizando no browser (Dashboard, War Room, Ranking, Match, Mapa Tático)
2. **Sistema de Inteligência Territorial** — varredura de notícias locais classificadas por tema com cores
3. **Mapa Tático com 2 layers** — scores eleitorais + dores locais geolocalizadas
4. **Paleta de 10 temas** com cores globais para usar em toda a plataforma

---

## O QUE FOI FEITO NESTA SESSÃO

### 1. Mapa Tático v1 (Task #17)
- Leaflet + CartoDB dark tiles sobre Maricá
- 12 locais de votação com coordenadas reais (lat/lng)
- Heatmap com raio proporcional ao score
- 4 camadas alternáveis: IOC, IAT, Risco, Score Total
- Busca por nome/bairro com resultados dropdown
- Painel lateral com scores + recomendação IA

### 2. Sistema de Cores por Tema (Task #39)
Arquivo: `app/src/lib/temas.ts`

| Tema | Cor | HEX |
|------|-----|-----|
| Educação | Azul | #3B82F6 |
| Saúde | Vermelho | #EF4444 |
| Segurança | Laranja | #F97316 |
| Saneamento | Ciano | #06B6D4 |
| Transporte | Roxo | #A855F7 |
| Economia | Verde Neon | #58FF3A |
| Meio Ambiente | Esmeralda | #10B981 |
| Habitação | Amarelo | #F59E0B |
| Cultura/Lazer | Rosa | #EC4899 |
| Política | Violeta | #8B5CF6 |

Cada tema tem: `cor`, `corGlow` (box-shadow), `corBg` (fundo sutil 10%).
**USAR EM TODO LUGAR:** mapa, gráficos, cards, relatórios, dashboards.

### 3. Mapa Tático v2 — Layer de Dores (Task #41)
Arquivo: `app/src/routes/mapa/index.tsx` (37,410 bytes)

- **2 tipos de marcadores no mapa:**
  - ■ Quadrado = local de votação (cor por score)
  - ◆ Diamante = dor/notícia local (cor por tema)
- **3 modos de visualização:** SCORES | DORES | AMBOS
- **Filtro por tema:** liga/desliga cada cor individualmente
- **Clique em local de votação →** scores + "dores próximas" no raio de ~2.5km
- **Clique em notícia →** detalhes + sentimento + urgência + ação recomendada pela IA
- **Painel lateral:** resumo de alertas por tema, lista ordenada por urgência
- **12 notícias mock** de Maricá cobrindo todos os temas

### 4. Tabela Supabase — inteligencia_territorial (Task #38)
Arquivo: `app/supabase/migrations/004_inteligencia_territorial.sql`

- Campos: titulo, resumo, fonte, url, tema (ENUM), sentimento (ENUM), urgencia (1-10)
- Geolocalização: bairro, municipio, sg_uf, latitude, longitude, raio_metros
- Vínculo opcional com local_votacao_id
- Índices: campanha, tema, municipio, geo, urgencia
- RLS configurado

### 5. Edge Function — varrer-noticias (Task #40)
Arquivo: `app/supabase/functions/varrer-noticias/index.ts`

Pipeline: Google Custom Search API → Gemini 2.0 Flash → Supabase
- Busca 6 queries temáticas por município
- Gemini classifica: tema, sentimento, urgência, bairro, coordenadas, palavras-chave
- Upsert no Supabase com deduplicação por URL
- Retorna contagem por tema

---

## ARQUIVOS NOVOS/ALTERADOS

| Arquivo | Bytes | Status |
|---------|-------|--------|
| app/src/lib/temas.ts | 3,492 | **NOVO** — Paleta global de cores por tema |
| app/src/routes/mapa/index.tsx | 37,410 | **REESCRITO** — Mapa completo com 2 layers |
| app/supabase/migrations/004_inteligencia_territorial.sql | 2,819 | **NOVO** — Tabela de inteligência |
| app/supabase/functions/varrer-noticias/index.ts | 8,991 | **NOVO** — Edge Function varredura |

---

## COMO IMPORTAR temas.ts EM QUALQUER COMPONENTE

```typescript
import { TEMAS, TEMAS_LIST, SENTIMENTO_CORES, getTema } from "~/lib/temas";

// Pegar config de um tema
const educacao = getTema("educacao");
// educacao.cor → "#3B82F6"
// educacao.corGlow → "rgba(59, 130, 246, 0.4)"
// educacao.corBg → "rgba(59, 130, 246, 0.1)"
// educacao.label → "Educação"

// Iterar todos os temas
TEMAS_LIST.forEach(tema => {
  console.log(tema.label, tema.cor);
});
```

---

## COMO RODAR

```bash
cd D:\PROJETO RADAR ELEITORAL\app
npm install    # leaflet + react-leaflet já estão no package.json
npx vite --port 3000
```

Navegar para:
- `localhost:3000/dashboard` — Dashboard executivo
- `localhost:3000/warroom` — Sala de Guerra
- `localhost:3000/ranking` — Ranking territorial
- `localhost:3000/match` — Match comparativo
- `localhost:3000/mapa` — **Mapa Tático com dores locais**

---

## ARMADILHAS CONHECIDAS

1. **Usar `npx vite`** (SPA mode), NÃO `npm run dev` (vinxi crasha)
2. **`vite.config.ts`** é o que Vite lê, NÃO `app.config.ts`
3. **Leaflet CSS** é carregado via `<link>` dentro do componente (não no app.css)
4. **`temas.ts`** é a FONTE ÚNICA de cores por tema — nunca hardcodar cores de tema em outro lugar
5. **Route tree**: se adicionar/remover rotas, rodar `npx tsr generate`

---

## PRÓXIMOS PASSOS PARA ANTIGRAVITY

### Prioridade 1 — Conectar dados reais
- [ ] Substituir `LOCAIS_VOTACAO` mock por hook `useLocaisVotacao` (Supabase)
- [ ] Substituir `NOTICIAS_MOCK` por hook `useInteligencia` (tabela inteligencia_territorial)
- [ ] Rodar migration 004 no Supabase
- [ ] Configurar Google Custom Search API key no `.env`
- [ ] Testar Edge Function `varrer-noticias` com campanha real

### Prioridade 2 — Telas faltantes
- [ ] DNA do Candidato (`/analise/candidato`) — perfil com dados reais
- [ ] Narrativas (`/narrativas`) — gerador de narrativas com Gemini
- [ ] Performance (`/performance`) — dashboard de métricas de campanha
- [ ] Sala de Crise (`/crise`) — monitoramento em tempo real

### Prioridade 3 — Refinamentos
- [ ] Geocoding real dos endereços do TSE (Nominatim ou Google Maps API)
- [ ] Cron job para `varrer-noticias` rodar 1x/dia automaticamente
- [ ] Gráficos de pizza/barras com cores de temas (usar `temas.ts`)
- [ ] Export de relatório territorial em PDF
- [ ] Responsividade mobile

### Prioridade 4 — Deploy
- [ ] Build de produção: `npx vite build`
- [ ] Deploy Vercel
- [ ] Variáveis de ambiente no Vercel

---

## STACK CONFIRMADA

- TanStack Start v1.168.25 (SPA mode via Vite)
- React 19 + TypeScript
- Tailwind CSS v4 (@tailwindcss/vite)
- Leaflet 1.9.4 + react-leaflet 5.0.0
- Lucide React (ícones)
- Supabase (PostgreSQL + PostGIS)
- Gemini 2.0 Flash (classificação de notícias)
- Google Custom Search API (varredura de notícias)
- Vite 6.x com vite-tsconfig-paths

---

## DESIGN SYSTEM — KINETIC COMMAND

- Primary: `#58FF3A` (verde neon)
- Background: `#050505`
- Surfaces: `#0E0E0E` → `#353534`
- Borders: `#2A2A2A`
- Radius: `0px` (brutal sharp)
- Glow: `box-shadow rgba(88,255,58,0.3)`
- Fonts: Geist (headings), Inter (body), JetBrains Mono (data/mono)
- Marcadores mapa: ■ quadrado (score) | ◆ diamante (dor/notícia)
