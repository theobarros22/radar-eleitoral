# HANDOVER_GUIDE - Manual para uma nova equipe assumir o Radar Eleitoral

Data: 19/07/2026. Público: um desenvolvedor que nunca viu o projeto. Objetivo: instalar, rodar, testar, publicar e reagir a incidentes sem depender do Theo. Onde a informação exigiu acesso a produção não disponível na auditoria, está marcado [VERIFICAR COM O THEO].

## 1. Visão geral em 30 segundos
SaaS de inteligência eleitoral (campanha 2026). Frontend TanStack Start + React 19 em `app/`. Backend = Supabase (Postgres+PostGIS, 20+ edge functions Deno). IA via Gemini. Pagamento via Asaas. Deploy Vercel manual. Produção: `radareleitoral.ia.br`. Supabase: projeto `oshiovjmopuyrxzborli`.

## 2. Como instalar
```
cd app
npm install
```
Copiar `app/.env.example` → `app/.env.local` e preencher (valores reais NÃO estão no repo; ficam em `D:\PROJETO RADAR ELEITORAL\.secrets\radar.env` [VERIFICAR COM O THEO]). Variáveis usadas pelo código (nomes): `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_AI_BACKEND_URL`; nas functions: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SB_SECRET_KEY`/`SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `ASAAS_API_KEY`, `ASAAS_WEBHOOK_SECRET`, `RESEND_API_KEY`.

## 3. Como rodar (dev)
```
cd app
npm run dev        # Vite em http://localhost:3000
```
Preview de produção local: `npm run build && npm run preview` (porta 4173, ver `.claude/launch.json`).

## 4. Como testar (estado real - frágil)
Não há suíte formal nem CI. O que existe:
```
cd app
node scripts/run-cvp-tests.mjs         # testes CVP (cria temporários)
node scripts/audit-data-reality.mjs    # audita realidade dos dados
node scripts/verify-real-data-guards.mjs   # ATUALMENTE FALHA (procura token em arquivo que mudou - R-P1-10)
npx tsc --noEmit                        # typecheck manual (é a "verificação" real de fato usada)
```
`app/tests/cvp.test.ts` não roda direto por ESM (`ERR_MODULE_NOT_FOUND`). Prioridade de melhoria: adotar vitest + CI (R-P1-10).

## 5. Como publicar
Frontend (Vercel), a partir da raiz - HÁ DUAS convenções, cuidado (R-INFRA-001):
- `vercel.json` na raiz: build `cd app && npm run build`, output `app/dist`.
- `PUBLICAR_RADAR.ps1`: entra em `app/` e roda `npx vercel --prod`.
Confirme com o Theo qual é a canônica antes de publicar. [VERIFICAR COM O THEO]

Edge functions (Supabase CLI):
```
supabase functions deploy <nome>       # uma a uma
```
`app/scripts/deploy-edge-functions.ps1` deploya um subconjunto (lista 15 de 21 - NÃO confie no "todas"). Sempre confira o diretório `app/supabase/functions/` como fonte de verdade das functions que existem.

## 6. Como aplicar migrations com segurança
- Migrations em `app/supabase/migrations/`. Numeração tem duplicatas/gaps - NÃO recria o banco do zero de forma confiável (R-P1-4).
- REGRA DO PROJETO: nada de DDL à mão no dashboard. Toda mudança = migration versionada + confirmação explícita do Theo ("executa").
- Após aplicar DDL, rodar `get_advisors` no Supabase (checa RLS/security).
- Objetos que estão SÓ em `app/supabase/production/*.sql` (ex.: `user_has_campaign_access`) precisam ser aplicados junto num banco novo.

## 7. Como fazer rollback
- Frontend: redeploy do commit anterior na Vercel.
- Migration: como não há down-migrations, o rollback é uma migration nova que reverte (escreva o SQL de reversão como comentário no topo de cada migration de risco).
- As migrations 073/074 propostas por esta auditoria trazem o SQL de reversão comentado.

## 8. Como investigar erros
- Frontend: console do navegador; o app já faz unwrap do erro real da edge function (`FunctionsHttpError.context`).
- Edge functions: `supabase functions logs <nome>` [VERIFICAR COM O THEO - acesso].
- Erros comuns conhecidos: "MOTOR DE IA NÃO CONFIGURADO" = `GEMINI_API_KEY` ausente ou function não deployada; "zero notícias" = `varrer-noticias`/modelo Gemini (já corrigido, mas fallback ainda frágil).

## 9. Como acessar logs / banco
- Supabase Studio (projeto `oshiovjmopuyrxzborli`) - login vollareintelligence@gmail.com [VERIFICAR COM O THEO].
- `audit_logs` (tabela) registra ações administrativas e de pagamento.

## 10. Como restaurar backups
[VERIFICAR COM O THEO] - não há procedimento versionado no repo. Supabase tem PITR/backup no plano; confirmar política. Recomendação da auditoria: criar `supabase db dump` periódico versionado como baseline (R-P1-4).

## 11. Como renovar credenciais
- Segredos ficam em `D:\PROJETO RADAR ELEITORAL\.secrets\radar.env` e no painel Supabase/Vercel. NUNCA commitar. Ao rotacionar: atualizar no painel Supabase (secrets das functions) + Vercel (env) + arquivo local. O `.githooks/pre-commit` bloqueia commit de segredo.

## 12. Como verificar integrações
- Gemini: qualquer modo do motor IS; se falhar, checar `GEMINI_API_KEY` e o fallback.
- Asaas: `create-checkout` gera link; webhook precisa do `ASAAS_WEBHOOK_SECRET` batendo com o header.
- Resend: HOJE ausente (`RESEND_API_KEY`) - e-mail de acesso não é enviado (falha silenciosa tratada). Configurar antes de vender (R-P1-3).

## 13. Como responder a incidentes
- Vazamento suspeito de segredo: rotacionar no painel, varrer histórico, avisar o Theo. (Nesta auditoria os arquivos "de segredo" rastreados foram verificados SEM segredo real - R-P3-1.)
- Cross-tenant suspeito: as RPCs `fn_dossie_candidato`/`fn_decompor_meta` e as 3 views operacionais são os pontos conhecidos (R-P0-1/R-P0-2); migrations 073/074 propostas corrigem.
- Pagamento sem acesso: checar `payment_webhook_events.processed`/`processing_error` e `payment_entitlements`; a chave clara não é recuperável (só hash) - reemitir via novo fluxo.

## 14. Como uma nova equipe deve estudar o projeto (ordem)
1. `CLAUDE.md` (raiz) - regras e pendências vivas.
2. `AUDITORIA_SENIOR/` (esta pasta) - estado real com evidência.
3. `docs/DIRECAO_2026-07-13_MOTOR_CONHECIMENTO_IS.md` - direção do motor.
4. `app/supabase/functions/inteligencia-superior/` e `_shared/` - o coração.
5. `app/supabase/migrations/` + `app/supabase/production/` - schema (lembrar do drift).
6. Ignorar os ~89 checkpoints da raiz como fonte primária (são histórico; muitos desatualizados).
