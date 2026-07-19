# G6 — Cadeia de segurança ponta a ponta

Data: 19/07/2026. Código versionado; nada aplicado em produção por este dispatch.

## Mapa: borda → function → RLS → banco

| Borda pública | Function | verify_jwt | Auth extra | Quota | RLS / isolamento | Banco |
|---|---|---|---|---|---|---|
| POST `/functions/v1/ai-gateway` | `ai-gateway` | **true** | `auth.getUser` + `campanhas` via userClient (RLS) | `consumeUsage(ai_requests)` | campanha_id obrigatório | campanhas, usage |
| POST `/functions/v1/ativar-acesso` | `ativar-acesso` | **false** (público) | chave hash + e-mail | rate limit IP+email fail-closed | service_role só | access_keys, attempts |
| POST `/functions/v1/payment-webhook` | `payment-webhook` | **false** (Asaas) | `ASAAS_WEBHOOK_SECRET` fail-closed | n/a | service_role | events UNIQUE, entitlements UNIQUE |
| Demais functions IA/scores | várias | **true** | `getUser` + campanha RLS | `consumeUsage` onde aplicável | policies campanha | tabelas tenant |
| RPC `fn_dossie_candidato` | — | n/a (PostgREST) | 073: service_role JWT ou `user_has_campaign_access` | — | SECURITY DEFINER com guarda | dossie_snapshots |
| Views operacionais | — | n/a | 074 `security_invoker` | — | RLS das bases | agendas/scores |

## verify_jwt (config.toml)

| Function | verify_jwt | Compensação se false |
|---|---|---|
| `ativar-acesso` | false | Rate limit IP (cf-connecting-ip / último hop XFF) + e-mail; fail-closed se query de contagem falhar |
| `payment-webhook` | false | Secret obrigatório; sem secret = 401; UNIQUE 078 anti-corrida; todo `.error` checado |
| **Todas as outras listadas** | true | JWT Supabase na borda + auth no código |
| `situacao-diaria` | true (adicionado) | Também exige Bearer = service_role no código (cron) |

## Correções G6 neste dispatch

1. **ai-gateway**: auth + campanha_id + consumeUsage + limites de prompt; front `fetchGemini` exige campanhaId.
2. **ativar-acesso**: IP não spoofável pelo primeiro hop; fail-closed; limite por e-mail.
3. **payment-webhook**: migration **078** UNIQUE; código trata 23505; checa `.error` em writes.
4. **Gemini key**: header `x-goog-api-key` em `_shared/gemini.ts` (nunca `?key=`).
5. **G5**: MAX_TOKENS não é sucesso; `parseStrictJson`; remoção de recuperação silenciosa.

## Migrations a aplicar (ordem)

| Nr | Conteúdo | Status |
|---|---|---|
| 073 | cross-tenant RPCs | pronta |
| 074 | security_invoker views | pronta |
| 076 | RLS tabelas campanha_id + patch decompor_meta | pronta |
| 075 | scores ano + comparecimento real | pronta |
| 077 | dossiê join IBGE por código | pronta |
| **078** | payment webhook idempotência UNIQUE | **nova** |

Após cada DDL: `get_advisors` (security).

## Aceite G6

- [ ] ai-gateway sem campanha_id → 400
- [ ] ai-gateway JWT inválido → 401
- [ ] ativar-acesso com XFF spoof no 1º hop não burla (usa último / CF)
- [ ] contagem rate limit com erro de DB → bloqueia
- [ ] payment-webhook sem secret → 401
- [ ] double-delivery Asaas → 1 event / 1 entitlement (UNIQUE)
- [ ] nenhuma function com `?key=` na URL Gemini
- [ ] `verify_jwt=false` só ativar-acesso e payment-webhook
