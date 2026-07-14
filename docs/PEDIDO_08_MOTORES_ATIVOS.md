# PEDIDO 08 — Ativar TODOS os motores do Radar (13/07/2026)

Ordem do Theo: "o programa tem que estar todo funcional e com todos os motores ativos". Delegado a Codex (backend/dados) + Antigravity (frontend). Validador: Claude (banco + testes).
Contexto já investigado por Claude — NÃO redescobrir, só executar. Deploy é `vercel --prod` CLI (projeto radar-eleitoral), NÃO git.

## CHAVE-MESTRA: Gateway de IA (destrava varredura/DNA, Diretor IA, narrativas, recomendações, diagnóstico, crise, briefing, estratégia-mídia)

Estado: a edge function **`ai-gateway` JÁ EXISTE e está correta** (proxy Gemini seguro: recebe {prompt, systemInstruction, responseMimeType}, retorna {text}, lê `GEMINI_API_KEY` de Deno.env, modelo gemini-2.5-flash, CORS ok). URL:
`https://oshiovjmopuyrxzborli.supabase.co/functions/v1/ai-gateway`

Faltam 3 conexões:

### 8.1 (Codex) — GEMINI_API_KEY como secret do Supabase
A function faz `Deno.env.get("GEMINI_API_KEY")`. Se não estiver setado, retorna "GEMINI_API_KEY nao configurada".
Ação: `supabase secrets set GEMINI_API_KEY=<chave>` (chave está em `D:\PROJETO RADAR ELEITORAL\.secrets\radar.env`, começa com AQ.A — formato novo do Google). Theo tem a chave; Codex roda o comando (ou Theo). NUNCA colar a chave no repo/chat.
Validar: `supabase functions invoke ai-gateway` com body de teste → deve voltar {text}, não erro.

### 8.2 (Antigravity) — VITE_AI_BACKEND_URL no build
`src/lib/aiConfig.ts` lê `import.meta.env.VITE_AI_BACKEND_URL`. Não está setado → varredura falha.
Ação: setar no Vercel (env de build, prefixo VITE_ = build-time) E no `app/.env` local:
`VITE_AI_BACKEND_URL=https://oshiovjmopuyrxzborli.supabase.co/functions/v1/ai-gateway`
Depois `vercel --prod` (rebuild pega a env). Comando: `npx vercel env add VITE_AI_BACKEND_URL production` ou pelo dashboard Vercel → Settings → Environment Variables.

### 8.3 (Codex OU Antigravity) — resolver JWT do ai-gateway
A function está com `verify_jwt=true`, mas `aiConfig.ts` faz o fetch SEM header Authorization → daria 401.
Duas opções (escolher uma):
- (a) `aiConfig.ts` passar `Authorization: Bearer <session token>` + `apikey: <anon key>` no fetch (mais seguro, mantém verify_jwt). Pega o token de `supabase.auth.getSession()`.
- (b) redeploy do ai-gateway com `verify_jwt=false` (mais simples, menos seguro — a function não expõe dado sensível, só proxy IA, mas fica aberta).
Recomendação Claude: opção (a). Testar a varredura na tela Config depois.

## MOTOR TERRITORIAL: Scores do Beny (acende dashboard IOC/IAT/CVP/risco)

### 8.4 (Codex) — rodar fn_calcular_scores para o Dr. Beny
Função: `fn_calcular_scores(p_campanha_id uuid, p_cd_municipio integer)` → grava em `scores_territoriais`.
Campanha Beny: `520f0a6e-98e2-4f15-bcd2-f474736bd9eb`.
Territórios prioritários (cd_municipio TSE): Niterói 58653, São Gonçalo 58971, Maricá 58530, Itaboraí 58378.
Rodar primeiro nesses 4, validar que `scores_territoriais` popula (IOC/IAT/CVP/risco/score_prioridade), depois estender pros 92 municípios do RJ (em lote, respeitando I/O — sleep entre chamadas, NÃO tudo de uma vez).
Validação Claude: contagem de scores_territoriais por campanha + amostra de Niterói.

## MOTOR SOCIOECONÔMICO: card no dashboard

### 8.5 (Antigravity) — PEDIDO 07 (card socioeconômico)
Dados JÁ no banco (ibge_indicadores + ibge_municipios + renda IRPF, 92/92). Dashboard mostra "AGUARDANDO DADOS (CODEX)". Fazer o hook + card (spec em `docs/PEDIDO_07_CARD_SOCIOECONOMICO.md`). Narrativa PIB pc vs renda IRPF.

## BLINDAGEM (não bloqueia motores, mas trava cliente real)

### 8.6 (Antigravity) — bug do onboarding
"Sessão expirada" apaga o formulário. Corrigir `routes/onboarding/index.tsx`: (1) `supabase.auth.refreshSession()` antes do submit; (2) persistir `data` em localStorage a cada mudança e restaurar no mount (nunca perder input); (3) remover default hardcoded Natthalia em `routes/config/index.tsx` linha ~101.

### 8.7 (Theo/Codex) — Resend SMTP no Supabase
E-mail padrão do Supabase com rate limit estourado (bloqueia recovery/magic link + confirmação de cadastro de cliente). Configurar Resend como SMTP (Auth → SMTP Settings).

## Regras
Nada de mexer em views/funções/grants/policies de segurança sem PEDIDO. Hook pre-commit ativo. SP em pausa. Cada entrega volta pro Claude validar no banco antes de dar como concluída.
