# INSTRUÃ‡Ã•ES PARA ANTIGRAVITY â€” Radar Eleitoral

**De:** Cowork (sessÃ£o 11/06/2026)
**Para:** Antigravity
**Projeto:** D:\PROJETO RADAR ELEITORAL

---

## SITUAÃ‡ÃƒO ATUAL

O frontend estÃ¡ funcional com 5 telas renderizando no browser via `npx vite --port 3000`.
Todos os dados sÃ£o MOCK. O trabalho agora Ã© conectar dados reais e completar as telas faltantes.

Leia os 4 checkpoints na raiz do projeto para contexto completo:
- CHECKPOINT_01.md â†’ CHECKPOINT_04.md

---

## COMO RODAR

```bash
cd D:\PROJETO RADAR ELEITORAL\app
npm install
npx vite --port 3000
```

**NÃƒO usar `npm run dev`** â€” vinxi crasha. Usar `npx vite` (SPA mode).
**NÃƒO editar `app.config.ts` achando que Ã© o config do Vite** â€” o Vite lÃª `vite.config.ts`.

---

## O QUE FAZER â€” EM ORDEM

### FASE 1 â€” Dados reais (PRIORIDADE MÃXIMA)

**1.1. Rodar migration 004 no Supabase**
```sql
-- Arquivo: app/supabase/migrations/004_inteligencia_territorial.sql
-- Rodar via Supabase Dashboard > SQL Editor
```

**1.2. Criar hook useLocaisVotacao**
Arquivo: `app/src/hooks/useLocaisVotacao.ts`
- Buscar da tabela `locais_votacao` com latitude/longitude
- Filtrar por campanha_id e sg_uf
- Substituir o array `LOCAIS_VOTACAO` mock em `app/src/routes/mapa/index.tsx`

**1.3. Criar hook useInteligencia**
Arquivo: `app/src/hooks/useInteligencia.ts`
- Buscar da tabela `inteligencia_territorial`
- Filtrar por campanha_id, ativo=true
- Substituir o array `NOTICIAS_MOCK` em `app/src/routes/mapa/index.tsx`

**1.4. Substituir mocks no Dashboard**
- `app/src/routes/dashboard/index.tsx` â€” KPIs e radar usam dados hardcoded
- Conectar com `useScores` e `useWarRoom` (hooks jÃ¡ existem)

**1.5. Substituir mocks no Ranking e Match**
- `app/src/routes/ranking/index.tsx` â€” array TERRITORIOS mock
- `app/src/routes/match/index.tsx` â€” dados mock lado a lado

**1.6. Configurar variÃ¡veis de ambiente**
Arquivo: `app/.env` (jÃ¡ existe com Supabase URL/key)
Adicionar:
```
GOOGLE_SEARCH_API_KEY=<configurar-no-supabase-secrets>
GOOGLE_SEARCH_CX=xxx
GEMINI_API_KEY=<configurar-no-supabase-secrets>
```

**1.7. Deploy Edge Function varrer-noticias**
```bash
supabase functions deploy varrer-noticias
```
Testar com:
```bash
curl -X POST https://fiukmjkixjdiomkcbdat.supabase.co/functions/v1/varrer-noticias \
  -H "Authorization: Bearer <anon_key>" \
  -H "Content-Type: application/json" \
  -d '{"campanha_id": "<id_da_campanha>"}'
```

---

### FASE 2 â€” Telas faltantes

**2.1. DNA do Candidato** (`/analise/candidato`)
- Perfil do candidato com dados da tabela `campanhas`
- HistÃ³rico eleitoral (se houver dados anteriores)
- Mapa de atuaÃ§Ã£o com scores por territÃ³rio
- Placeholder jÃ¡ existe (857 bytes)

**2.2. Narrativas** (`/narrativas`)
- Gerador de narrativas usando Gemini
- Baseado nos dados de `inteligencia_territorial` + scores
- Input: tema + bairro â†’ Output: narrativa pronta para redes sociais
- Usar cores de `~/lib/temas.ts` para cada tema

**2.3. Performance** (`/performance`)
- Dashboard de mÃ©tricas de campanha
- GrÃ¡ficos de evoluÃ§Ã£o de scores ao longo do tempo
- Comparativo antes/depois de aÃ§Ãµes
- Usar Recharts ou Chart.js

**2.4. Sala de Crise** (`/crise`)
- Monitoramento de alertas em tempo real
- Feed de notÃ­cias negativas (sentimento === "negativo")
- AÃ§Ãµes rÃ¡pidas de resposta
- Similar ao War Room mas focado em crises

---

### FASE 3 â€” Refinamentos

**3.1. Geocoding real**
- Os endereÃ§os do TSE precisam ser geocodificados para lat/lng
- Usar Nominatim (gratuito) ou Google Maps Geocoding API
- Salvar lat/lng na tabela `locais_votacao`
- O script de pipeline (`pipeline-tse-supabase.ts`) jÃ¡ existe, adicionar etapa de geocoding

**3.2. Cron job para varredura de notÃ­cias**
- Configurar pg_cron ou Supabase Scheduled Functions
- Rodar `varrer-noticias` 1x/dia Ã s 6h
- Limpar notÃ­cias com mais de 90 dias

**3.3. GrÃ¡ficos com cores de tema**
- Em QUALQUER grÃ¡fico que mostre dados por tema, usar as cores de `~/lib/temas.ts`
- Import: `import { TEMAS, getTema } from "~/lib/temas";`
- Nunca hardcodar cores de tema â€” sempre usar a constante

**3.4. Responsividade**
- Sidebar colapsÃ¡vel em telas < 1024px
- Mapa fullscreen em mobile
- Painel lateral vira drawer bottom

---

### FASE 4 â€” Deploy

```bash
cd D:\PROJETO RADAR ELEITORAL\app
npx vite build
```

Deploy no Vercel:
- Framework: Vite
- Build command: `npx vite build`
- Output: `dist`
- VariÃ¡veis de ambiente: VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY

---

## ARQUIVOS IMPORTANTES â€” NÃƒO MEXER SEM NECESSIDADE

| Arquivo | FunÃ§Ã£o | Cuidado |
|---------|--------|---------|
| `vite.config.ts` | Config do Vite SPA | NÃƒO Ã© app.config.ts |
| `index.html` | Entry HTML + fonts | Google Fonts carregam aqui |
| `src/entry-client.tsx` | Bootstrap React | SPA mount point |
| `src/routeTree.gen.ts` | Route tree auto-gerado | Regenerar com `npx tsr generate` |
| `src/styles/app.css` | Kinetic Command tokens | Design system completo |
| `src/lib/temas.ts` | Cores por tema | FONTE ÃšNICA â€” usar em todo lugar |
| `src/lib/format.ts` | Helpers de formataÃ§Ã£o | Cores de score |
| `src/routes/__root.tsx` | Layout sidebar + topbar | NavegaÃ§Ã£o principal |

---

## PALETA DE TEMAS (REFERÃŠNCIA RÃPIDA)

```
EducaÃ§Ã£o     #3B82F6  azul
SaÃºde        #EF4444  vermelho
SeguranÃ§a    #F97316  laranja
Saneamento   #06B6D4  ciano
Transporte   #A855F7  roxo
Economia     #58FF3A  verde neon
Meio Amb.    #10B981  esmeralda
HabitaÃ§Ã£o    #F59E0B  amarelo
Cultura      #EC4899  rosa
PolÃ­tica     #8B5CF6  violeta
```

Marcadores no mapa:
- â–  Quadrado = local de votaÃ§Ã£o (cor por score eleitoral)
- â—† Diamante = dor/notÃ­cia local (cor por tema acima)

---

## REGRAS

1. Tudo salvar em `D:\PROJETO RADAR ELEITORAL`
2. Design System = Kinetic Command (0px radius, #58FF3A primary, fundo #050505)
3. Cores de tema = `~/lib/temas.ts` â€” NUNCA hardcodar
4. SPA mode = `npx vite` â€” NUNCA vinxi
5. Se criar/remover rota = rodar `npx tsr generate`
6. TypeScript strict â€” sem `any` implÃ­cito, usar `!` non-null quando necessÃ¡rio

