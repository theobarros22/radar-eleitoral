# RADAR ELEITORAL — VARIÁVEIS DE AMBIENTE E DEPLOY (PROJETO INDEPENDENTE)
**Data:** 2026-06-14
**Status:** Radar separado do Sinal Verde como SaaS independente

---

## DOMÍNIO E VERCEL

| Item | Valor |
|------|-------|
| Domínio | `radareleitoral.ia.br` |
| Vercel Project | `radar-eleitoral` |
| DNS | Registro.br → A record → `216.198.79.1` |
| SSL | Automático via Vercel |
| Framework | TanStack Start (via Vite) |
| Build | `npm run build` |
| Output | `dist` |
| Root | `./ ` (raiz do repo) |

---

## VARIÁVEIS DE AMBIENTE

### PERMITIDO NO FRONTEND (Vercel)

| Variável | Valor | Uso |
|----------|-------|-----|
| `VITE_SUPABASE_URL` | `https://oshiovjmopuyrxzborli.supabase.co` | URL do projeto Supabase |
| `VITE_SUPABASE_ANON_KEY` | JWT anon (começa com `eyJ...`) | Chave pública anon |

**REGRA:** Se a variável não começa com `VITE_`, ela NÃO pode estar no código frontend.

### PROIBIDO NO FRONTEND

| Variável | Onde usar | Motivo |
|----------|-----------|--------|
| `SUPABASE_SERVICE_ROLE_KEY` | Edge Functions | Bypass RLS |
| `GEMINI_API_KEY` | Edge Functions | Chave de API com custo |
| `GOOGLE_SEARCH_API_KEY` | Edge Functions | Chave de API |
| `SINAL_VERDE_WEBHOOK_SECRET` | Edge Functions | Secret de callback |

### SUPABASE EDGE FUNCTIONS SECRETS

Configurar no Supabase Dashboard → Edge Functions → Manage Secrets:

```
GEMINI_API_KEY = <Google AI Studio>
SUPABASE_SERVICE_ROLE_KEY = <auto-disponível>
SUPABASE_URL = <auto-disponível>
SUPABASE_ANON_KEY = <auto-disponível>
```

---

## SEPARAÇÃO RADAR ↔ SINAL VERDE

### Mesmo Supabase, Dados Separados

| Camada | Mecanismo |
|--------|-----------|
| **Tabela** | `campanhas.product = 'radar_eleitoral'` ou `'sinal_verde'` |
| **Frontend** | Toda query inclui `.eq('product', 'radar_eleitoral')` |
| **RLS** | `user_has_campaign_access()` valida membership |
| **Edge Functions** | Validam `product` antes de processar |
| **Views** | `v_campanhas_radar` e `v_campanhas_sinal_verde` |

### Integração Explícita (Único Canal)

Radar → Sinal Verde acontece APENAS via `compliance_reviews`:
1. Radar gera conteúdo
2. Usuário clica "Enviar para Sinal Verde"
3. Edge Function cria `compliance_review`
4. Sinal Verde retorna parecer via webhook
5. Radar salva resultado

---

## EDGE FUNCTIONS DISPONÍVEIS

| Função | Arquivo | Uso |
|--------|---------|-----|
| `varrer-noticias` | `supabase/functions/varrer-noticias/index.ts` | Google News → Gemini → Supabase |
| `calcular-scores` | `supabase/functions/calcular-scores/index.ts` | IOC, IAT, CVP |
| `gerar-briefing` | `supabase/functions/gerar-briefing/index.ts` | Briefing executivo |
| `gerar-estrategia-midia` | `supabase/functions/gerar-estrategia-midia/index.ts` | Estratégia tráfego pago |
| `generate-narrative` | `supabase/functions/generate-narrative/index.ts` | Gerar narrativas por tipo/tom/tema |
| `classify-risk` | `supabase/functions/classify-risk/index.ts` | Classificar risco de conteúdo |
| `explain-recommendation` | `supabase/functions/explain-recommendation/index.ts` | Explicar recomendação |

Todas seguem o padrão:
```
Frontend (anon key) → Edge Function → Auth check → RLS → UF_LOCK → Gemini → Audit log → Response
```

---

## DEPLOY CHECKLIST

### Vercel
- [ ] Projeto criado na Vercel
- [ ] `VITE_SUPABASE_URL` configurado
- [ ] `VITE_SUPABASE_ANON_KEY` configurado
- [ ] Domínio `radareleitoral.ia.br` adicionado
- [ ] DNS A record → `216.198.79.1` configurado
- [ ] SSL ativo
- [ ] Build passando

### Supabase
- [ ] Schema V1 executado (`SUPABASE_SCHEMA_RADAR.sql`)
- [ ] Schema V2 executado (`SUPABASE_SCHEMA_RADAR_V2_INDEPENDENTE.sql`)
- [ ] RLS V1 executado (`SUPABASE_RLS_POLICIES_RADAR.sql`)
- [ ] RLS V2 executado (`SUPABASE_RLS_V2_PRODUCT_ISOLATION.sql`)
- [ ] Seed executado (`SEED_DEMO_RJ.sql`)
- [ ] Edge Functions deployadas
- [ ] Secrets configurados (GEMINI_API_KEY)
- [ ] Auth habilitado

### Segurança
- [ ] Nenhuma chave sensível no frontend
- [ ] Scripts de teste sem hardcode de keys
- [ ] `.env` contém apenas VITE_* vars
- [ ] `service_role` apenas em Edge Functions
- [ ] Product isolation ativo

---

## COMO DEPLOYAR EDGE FUNCTIONS

```bash
# Na pasta do projeto
cd app

# Deploy individual
npx supabase functions deploy generate-narrative
npx supabase functions deploy classify-risk
npx supabase functions deploy explain-recommendation

# Configurar secrets
npx supabase secrets set GEMINI_API_KEY=<sua-chave>
```

---

## COMO RODAR LOCAL

```bash
# Frontend
cd app
npm install
npx vite --port 3000

# Edge Functions (local)
npx supabase functions serve --env-file .env.local
```

Para scripts de teste, criar `scripts/.env`:
```
SUPABASE_SERVICE_ROLE_KEY=<chave>
GEMINI_API_KEY=<chave>
GOOGLE_SEARCH_API_KEY=<chave>
```

Rodar com: `node --env-file=scripts/.env scripts/teste-pipeline.mjs`
