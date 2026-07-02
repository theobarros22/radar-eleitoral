# HANDOFF ANTIGRAVITY — KINETIC COMMAND v5.0
> Frontend do Radar Eleitoral | Design System atualizado | 11/06/2026
> LEIA TUDO ANTES DE ESCREVER UMA LINHA DE CÓDIGO.

---

## CONTEXTO RÁPIDO

O Radar Eleitoral é um SaaS de geointeligência eleitoral. Transforma dados do TSE em decisões de campanha.

Stack frontend: **TanStack Start v1 + React 19 + TypeScript + Tailwind v4 + Leaflet**

O Design System mudou de "Strategic War Room" (teal) para **"Kinetic Command"** (verde neon).

O projeto já tem scaffold funcional em `D:\PROJETO RADAR ELEITORAL\app\`.

---

## DESIGN SYSTEM — KINETIC COMMAND

### Tokens de cor (USE ESTES, NÃO OS ANTIGOS)

| Token | Hex | Uso |
|---|---|---|
| background | #050505 | Canvas base |
| surface-dim | #0E0E0E | Background geral |
| surface | #131313 | Containers |
| surface-subtle | #1A1A1A | Cards interativos |
| surface-border | #2A2A2A | Todas as bordas |
| on-surface | #E5E2E1 | Texto principal |
| on-surface-variant | #BBCBB1 | Texto secundário (verde-tinted) |
| **primary** | **#58FF3A** | **Ações, radar sweep, sinais ativos** |
| primary-dim | #38E41A | Tint, surface glow |
| primary-text | #F6FFEC | Texto sobre fundo escuro (quase branco-verde) |
| secondary | #62E430 | Alt green |
| positive | #39D353 | Tendência positiva, "Safe Seat" |
| warning | #FFD93D | Swing/Alert status |
| critical | #FF5C5C | Risco, território perdido |
| tertiary | #68FC76 | Emerald accent |

### Tipografia

| Classe | Font | Size | Weight | Uso |
|---|---|---|---|---|
| display-lg | **Geist** | 48px | 700 | KPIs gigantes, % |
| headline-lg | **Geist** | 32px | 600 | Títulos de seção |
| headline-md | **Geist** | 24px | 600 | Subtítulos |
| body-lg | Inter | 16px | 400 | Texto corrido |
| body-md | Inter | 14px | 400 | Texto menor |
| data-lg | JetBrains Mono | 18px | 700 | Números grandes |
| data-sm | JetBrains Mono | 12px | 500 | Timestamps, coords |
| label-caps | JetBrains Mono | 11px | 700 | Labels (UPPERCASE, 0.08em) |

### Regras visuais OBRIGATÓRIAS

1. **Border-radius: 0px em TUDO.** Cards, botões, inputs, chips. Zero. Sharp brutal.
2. **Glow verde neon** no hover/active: `box-shadow: 0 0 8px rgba(88, 255, 58, 0.15)`
3. **Grid 12 colunas, 1px gap** entre painéis (terminal cockpit)
4. **Sem shadows tradicionais.** Profundidade = luminância da borda.
5. **Sem zebra-striping** em tabelas. Use dividers 1px #2A2A2A.
6. **Labels sempre**: JetBrains Mono, UPPERCASE, letter-spacing 0.08em
7. **Grid overlay sutil** no background: linhas verdes 3% opacity, 16px grid
8. **Scrollbar**: 6px, sem radius, thumb #2A2A2A, hover #58FF3A
9. **Active state**: border 1px solid #58FF3A com outer glow
10. **Status chips**: retangulares, sem radius, cor de fundo 15% opacity

### Fontes — CDN

`html
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500&family=JetBrains+Mono:wght@500;700&family=Geist:wght@600;700&display=swap" rel="stylesheet"/>
`

---

## 6 TELAS A IMPLEMENTAR

Cada tela tem um `code.html` de referência em:
`D:\PROJETO RADAR ELEITORAL\stitch_VERSAOFINAL\stitch_radar_eleitoral_intelligence_hub\`

E um `screen.png` para referência visual.

### TELA 1: Dashboard Executivo
- **Rota:** `/dashboard`
- **Referência:** `dashboard_executivo_radar_eleitoral/code.html` (25.6KB)
- **Componentes:** Score de Vitória (gauge circular com glow), 6 KPI cards, gráfico de tendência, mapa mini, lista de territórios prioritários, alertas
- **Prioridade:** ALTA — tela de entrada

### TELA 2: War Room (Sala de Guerra)
- **Rota:** `/warroom`
- **Referência:** `war_room_radar_eleitoral/code.html` (23.8KB)
- **Componentes:** Feed de alertas em tempo real, mapa mini, métricas de campanha, tarefas, territórios com scores IOC/IAT/CVP
- **Já existe:** `app/src/routes/warroom/index.tsx` — precisa REDESENHAR com Kinetic Command
- **Prioridade:** ALTA

### TELA 3: Mapa de Oportunidades
- **Rota:** `/mapa`
- **Referência:** `mapa_de_oportunidades_radar_eleitoral/code.html` (22.6KB)
- **Componentes:** Leaflet fullscreen, sidebar de filtros, drawer de detalhes, layers toggle, busca por raio
- **Dependências:** leaflet, react-leaflet, leaflet.heat
- **Tiles:** OpenStreetMap com filtro CSS dark (já no app.css)
- **Centro padrão:** Maricá/RJ (-22.9194, -42.8183)
- **Prioridade:** CRÍTICA — funcionalidade core do produto

### TELA 4: Ranking Territorial
- **Rota:** `/ranking`
- **Referência:** `ranking_territorial_radar_eleitoral/code.html` (26.5KB)
- **Componentes:** Tabela densa com scores, filtros por UF/cargo/partido, ordenação, sparklines, chips de classificação (ouro/prata/bronze)
- **Prioridade:** MÉDIA

### TELA 5: Match Territorial
- **Rota:** `/match`
- **Referência:** `match_territorial_radar_eleitoral/code.html` (20.4KB)
- **Componentes:** Comparação lado-a-lado de territórios, radar chart, barras comparativas
- **Prioridade:** MÉDIA

### TELA 6: DNA do Candidato
- **Rota:** `/analise/candidato`
- **Referência:** `dna_do_candidato_radar_eleitoral/code.html` (25.7KB)
- **Componentes:** Perfil completo, histórico eleitoral, forças/fraquezas, espectro, mapa de votos
- **Já existe:** placeholder em `app/src/routes/analise/candidato/index.tsx`
- **Prioridade:** MÉDIA

---

## ESTRUTURA DE ARQUIVOS

`
app/src/
├── components/
│   ├── ui/              ← Componentes base (Button, Card, Badge, Chip, Table)
│   ├── dashboard/       ← ScoreGauge, KPICard, AlertFeed, TerritoryRow
│   ├── map/             ← RadarMap, HeatmapLayer, MarkerCluster, FilterSidebar
│   └── charts/          ← SparkLine, RadarChart, TrendLine
├── hooks/
│   ├── useCampanha.ts   ✅ (já existe)
│   ├── useScores.ts     ✅ (já existe)
│   └── useWarRoom.ts    ✅ (já existe)
├── routes/
│   ├── __root.tsx        ✅ (sidebar + topbar — atualizar cores)
│   ├── dashboard/        ← CRIAR
│   ├── warroom/          ✅ (REDESENHAR)
│   ├── mapa/             ✅ (IMPLEMENTAR Leaflet)
│   ├── ranking/          ← CRIAR
│   ├── match/            ← CRIAR
│   └── analise/candidato ✅ (IMPLEMENTAR)
├── lib/
│   ├── supabase.ts       ✅
│   ├── format.ts         ✅ (cores Kinetic Command)
│   ├── database.types.ts ✅
│   └── cn.ts             ✅
└── styles/
    └── app.css           ✅ (Kinetic Command atualizado)
`

---

## SIDEBAR NAVIGATION (atualizar __root.tsx)

A sidebar deve ter logo com glow verde, e estes links:

`
COMANDO
  Dashboard        /dashboard     ← NOVO
  Sala de Guerra   /warroom
  Mapa Tático      /mapa
  DNA Candidato    /analise/candidato

OPERAÇÃO
  Ranking          /ranking       ← NOVO
  Match            /match         ← NOVO
  Narrativas       /narrativas
  Performance      /performance

CONTROLE
  Sala de Crise    /crise
  Relatórios       /relatorios
  Auditoria        /auditoria
  Configurações    /config
`

---

## COMO RODAR

`ash
cd D:\PROJETO RADAR ELEITORAL\app
npm install
# Criar .env com:
# VITE_SUPABASE_URL=https://fiukmjkixjdiomkcbdat.supabase.co
# VITE_SUPABASE_ANON_KEY=<pegar no dashboard Supabase>
npm run dev
`

---

## DADOS

- As telas inicialmente usam MOCK DATA (objetos hardcoded)
- Os hooks em `src/hooks/` já conectam ao Supabase — trocar quando o backend estiver populado
- O banco SQLite local (`radar_eleitoral.db` 2.6GB) tem dados reais de RJ+SP para teste

---

## REGRAS

1. **Siga o code.html de cada tela como blueprint.** A estrutura, layout e hierarquia estão lá.
2. **Use Tailwind v4 classes.** Os tokens estão no `app.css` via `@theme`.
3. **Componentes reutilizáveis** em `src/components/`. Não duplique.
4. **TypeScript strict.** Sem `any` nos componentes.
5. **Imports com alias** `~/` (configurado no tsconfig).
6. **Leaflet**: usar react-leaflet v4 + leaflet.heat. Dark tiles via CSS filter.
7. **Ícones**: lucide-react (já instalado) OU Material Symbols (como no Stitch).
8. **Geist font**: precisa importar via Google Fonts no `index.html` ou no CSS.

---

## ORDEM DE EXECUÇÃO RECOMENDADA

1. `npm install` + rodar + verificar que scaffold carrega
2. Atualizar `__root.tsx` sidebar com Kinetic Command (cores, links, logo glow)
3. Implementar **Mapa de Oportunidades** (Leaflet) — valor máximo para demo
4. Redesenhar **War Room** seguindo `war_room_radar_eleitoral/code.html`
5. Criar **Dashboard Executivo** seguindo `dashboard_executivo_radar_eleitoral/code.html`
6. Criar **Ranking Territorial**
7. Criar **Match Territorial**
8. Implementar **DNA do Candidato**

---

## REFERÊNCIAS

| O que | Onde |
|---|---|
| Design System completo | `stitch_VERSAOFINAL\...\kinetic_command\DESIGN.md` |
| Telas HTML referência | `stitch_VERSAOFINAL\...\*/code.html` |
| Telas PNG referência | `stitch_VERSAOFINAL\...\*/screen.png` |
| CSS com tokens | `app/src/styles/app.css` |
| Hooks prontos | `app/src/hooks/` |
| SQL Migrations | `app/supabase/migrations/` |
| Edge Functions | `app/supabase/functions/` |
| Arquitetura completa | `MASTER_RADAR_ELEITORAL.md` |

---

**FOCO: Entregar as 6 telas com visual Kinetic Command. Backend e dados são responsabilidade do Claude.**
