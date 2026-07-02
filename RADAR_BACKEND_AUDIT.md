# RADAR ELEITORAL â€” AUDITORIA BACKEND
**Data:** 2026-06-13
**Autor:** Claude (CTO)
**Status:** Auditoria completa do repositÃ³rio

---

## 1. ESTRUTURA DO PROJETO

```
app/
â”œâ”€â”€ src/
â”‚   â”œâ”€â”€ components/        # Logo, map/, ui/, warroom/
â”‚   â”œâ”€â”€ hooks/             # 5 hooks (useCampanha, useInteligencia, useLocaisVotacao, useScores, useWarRoom)
â”‚   â”œâ”€â”€ lib/               # cn, database.types, format, supabase, temas
â”‚   â”œâ”€â”€ routes/            # 16 rotas (6 funcionais, 10 placeholder)
â”‚   â””â”€â”€ styles/            # app.css
â”œâ”€â”€ supabase/
â”‚   â”œâ”€â”€ migrations/        # 8 arquivos SQL (000-007)
â”‚   â””â”€â”€ functions/         # 3 Edge Functions + _shared/cors.ts
â””â”€â”€ .env                   # 6 variÃ¡veis (2 pÃºblicas + 4 SENSÃVEIS)
```

## 2. ROTAS â€” STATUS

| Rota | Linhas | Status | Supabase | Mock | Gemini |
|------|--------|--------|----------|------|--------|
| `/dashboard` | 566 | **FUNCIONAL** | Sim | NÃ£o | NÃ£o |
| `/mapa` | 774 | **FUNCIONAL** | Sim | Fallback | NÃ£o |
| `/performance` | 535 | **FUNCIONAL** | Sim | NÃ£o | **Sim (INSEGURO)** |
| `/warroom` | 231 | PARCIAL | NÃ£o | **Hardcoded** | NÃ£o |
| `/match` | 141 | PARCIAL | NÃ£o | **Hardcoded** | NÃ£o |
| `/ranking` | 117 | PARCIAL | NÃ£o | **Hardcoded** | NÃ£o |
| `/audiencia` | 22 | PLACEHOLDER | NÃ£o | NÃ£o | NÃ£o |
| `/auditoria` | 22 | PLACEHOLDER | NÃ£o | NÃ£o | NÃ£o |
| `/biblioteca` | 22 | PLACEHOLDER | NÃ£o | NÃ£o | NÃ£o |
| `/config` | 22 | PLACEHOLDER | NÃ£o | NÃ£o | NÃ£o |
| `/crise` | 22 | PLACEHOLDER | NÃ£o | NÃ£o | NÃ£o |
| `/execucao` | 22 | PLACEHOLDER | NÃ£o | NÃ£o | NÃ£o |
| `/memoria` | 22 | PLACEHOLDER | NÃ£o | NÃ£o | NÃ£o |
| `/narrativas` | 22 | PLACEHOLDER | NÃ£o | NÃ£o | NÃ£o |
| `/relatorios` | 22 | PLACEHOLDER | NÃ£o | NÃ£o | NÃ£o |
| `/analise/candidato` | 22 | PLACEHOLDER | NÃ£o | NÃ£o | NÃ£o |

**Rotas ausentes (spec V1.0):** /login, /onboarding, /monitoramento, /admin, /crm

## 3. HOOKS â€” STATUS

| Hook | Supabase | Mock Fallback | UF_LOCK |
|------|----------|---------------|---------|
| `useCampanha` | Sim | Fallback Natthalia SP | NÃ£o |
| `useInteligencia` | Sim | NOTICIAS_MOCK_RJ + SP | NÃ£o |
| `useLocaisVotacao` | Sim | LOCAIS_MOCK_RJ + SP | Parcial (sgUf param) |
| `useScores` | Sim | NÃ£o | NÃ£o |
| `useWarRoom` | Sim | NÃ£o | NÃ£o |

**Hooks ausentes:** useOnboarding, useNarrativas, useCrise, useBiblioteca, useRelatorios, useMonitoramento, useAuth, useSocialProfiles, useCompetitors

## 4. BANCO SUPABASE â€” ESTADO ATUAL

### Tabelas existentes (15):
- TSE: `tse_candidatos`, `tse_votacao_secao` (particionada), `tse_locais_votacao`, `tse_perfil_eleitorado`, `tse_prestacao_contas`
- IBGE/DataSUS: `ibge_municipios`, `municipios_correspondencia`, `ibge_indicadores`, `datasus_indicadores`
- Core: `campanhas`, `candidato_perfil`, `campanha_territorios`, `scores_territoriais`, `recomendacoes`, `relatorios`
- Intel: `inteligencia_territorial`

### Tabelas AUSENTES (necessÃ¡rias para V1.0):
- `campaign_members` â€” multi-user por campanha
- `social_profiles` â€” redes sociais mÃºltiplas
- `competitors` â€” concorrentes cadastrados
- `library_assets` â€” biblioteca de ativos
- `crisis_alerts` â€” alertas de crise
- `crisis_responses` â€” respostas geradas
- `narratives` â€” narrativas geradas
- `monitored_terms` â€” termos monitorados
- `reputation_mentions` â€” menÃ§Ãµes coletadas
- `monitoring_jobs` â€” jobs de monitoramento
- `compliance_reviews` â€” validaÃ§Ãµes Sinal Verde
- `data_quality_logs` â€” logs de qualidade
- `audit_logs` â€” auditoria de aÃ§Ãµes
- `onboarding_config` â€” configuraÃ§Ã£o pÃ³s-onboarding

### Materialized Views (3): mv_espectro_zona, mv_perfil_zona, mv_resumo_municipio
### FunÃ§Ãµes PostGIS (2): fn_locais_no_raio, fn_perfil_area

## 5. EDGE FUNCTIONS â€” STATUS

| FunÃ§Ã£o | Status | Chaves no backend |
|--------|--------|-------------------|
| `varrer-noticias` | **FUNCIONAL** | SUPABASE_SERVICE_ROLE_KEY, GEMINI_API_KEY |
| `calcular-scores` | CÃ³digo existe | SUPABASE_SERVICE_ROLE_KEY |
| `gerar-briefing` | CÃ³digo existe | SUPABASE_SERVICE_ROLE_KEY, GEMINI_API_KEY |

**Edge Functions AUSENTES:**
- `generate-narrative` â€” gerar narrativas
- `generate-crisis-response` â€” gerar resposta de crise
- `summarize-mentions` â€” resumir menÃ§Ãµes
- `generate-action-plan` â€” gerar plano de aÃ§Ã£o
- `compliance-check` â€” checar compliance (Sinal Verde)

## 6. RISCOS DE SEGURANÃ‡A

### CRÃTICO
1. **Gemini API key hardcoded no frontend** â€” `performance/index.tsx` linha 200 contÃ©m a chave `<REDACTED>` em plaintext
2. **`.env` contÃ©m chaves sensÃ­veis** â€” `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `GOOGLE_SEARCH_API_KEY` no mesmo arquivo das variÃ¡veis pÃºblicas VITE_*

### ALTO
3. **Sem autenticaÃ§Ã£o** â€” nÃ£o existe login, qualquer pessoa com a URL acessa tudo
4. **RLS bypass** â€” hooks usam `(supabase as any)` que escapa do type checking
5. **Sidebar hardcoded** â€” "Natthalia Paccola 77" em `__root.tsx`

### MÃ‰DIO
6. **Sem UF_LOCK** â€” nenhum filtro impede dados de outros estados
7. **Sem rate limiting** â€” Edge Functions sem proteÃ§Ã£o contra abuso
8. **Sem validaÃ§Ã£o de input** â€” Edge Functions aceitam qualquer payload

## 7. HARDCODES

| Arquivo | Valor hardcoded |
|---------|----------------|
| `useCampanha.ts` | Fallback Natthalia Paccola SP |
| `__root.tsx` | "Natthalia Paccola 77" na sidebar |
| `performance/index.tsx` | Gemini API key em plaintext |
| `useLocaisVotacao.ts` | 10 locais mock RJ + 6 SP |
| `useInteligencia.ts` | Arrays NOTICIAS_MOCK_RJ e NOTICIAS_MOCK_SP |
| `warroom/index.tsx` | ALERTAS, RELATOS, TIMELINE hardcoded |
| `match/index.tsx` | TERRITORIO_A e TERRITORIO_B hardcoded |
| `ranking/index.tsx` | 8 TERRITORIOS hardcoded |

## 8. DEPENDÃŠNCIAS ENTRE MÃ“DULOS

```
Auth â†’ Campanhas â†’ Todos os mÃ³dulos
Campanhas â†’ UF_LOCK â†’ Scores, Ranking, Mapa, Narrativas, Crise
InteligÃªncia Territorial â†’ Dashboard, Mapa, Performance, Narrativas
Scores â†’ Ranking, Match, Mapa, War Room
Narrativas â†’ Biblioteca, Compliance (Sinal Verde)
Crise â†’ Biblioteca, RelatÃ³rios, Compliance
Monitoramento â†’ Crise, Biblioteca, RelatÃ³rios
```

## 9. PRIORIDADES

### P0 â€” Bloqueio de deploy
1. Remover Gemini key do frontend
2. Remover chaves sensÃ­veis do .env pÃºblico
3. Criar Edge Function para proxy Gemini

### P1 â€” Demo funcional
4. Implementar UF_LOCK como regra central
5. Criar tabelas ausentes (social_profiles, library_assets, competitors, etc.)
6. Criar seed demo RJ completo
7. Dinamizar sidebar com dados da campanha ativa

### P2 â€” Produto
8. Implementar auth (Supabase Auth)
9. Criar onboarding flow
10. Implementar RLS multi-role
11. Criar Edge Functions para Gemini (narrativas, crise, plano de aÃ§Ã£o)

### P3 â€” Escala
12. Pipeline TSE SQLite â†’ Supabase
13. Monitor de reputaÃ§Ã£o
14. IntegraÃ§Ã£o Sinal Verde
15. RelatÃ³rios com @media print

## 10. PRÃ“XIMOS PASSOS IMEDIATOS

1. Gerar SUPABASE_SCHEMA_RADAR.sql com todas as tabelas V1.0
2. Gerar SUPABASE_RLS_POLICIES_RADAR.sql com roles multi-user
3. Implementar electoralScope.ts (UF_LOCK)
4. Criar contratos de API para o Antigravity consumir
5. Planejar Edge Functions seguras para Gemini

