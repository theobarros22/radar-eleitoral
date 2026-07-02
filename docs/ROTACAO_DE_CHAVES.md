# Rotação de Chaves — AÇÃO OBRIGATÓRIA (2026-07-02)

As credenciais abaixo estavam hardcoded em 30+ arquivos do projeto e devem ser
consideradas **comprometidas**. O código já foi limpo (os scripts agora leem de
`D:\PROJETO RADAR ELEITORAL\.secrets\radar.env`), mas **a rotação é manual e só o
Theo pode fazer**. Enquanto não rotacionar, os valores antigos continuam válidos.

## Passo a passo

### 1. Senha do banco Postgres
1. Supabase Dashboard → projeto `oshiovjmopuyrxzborli` → **Settings → Database → Reset database password**.
2. Gerar senha forte NOVA (não reutilizar a senha antiga em lugar nenhum).
3. Atualizar em `D:\PROJETO RADAR ELEITORAL\.secrets\radar.env`:
   - `RADAR_DB_PASSWORD=` (senha nova)
   - `RADAR_DB_URL=` (mesma URL, senha nova URL-encoded: `@` vira `%40`)

### 2. Service role key (JWT)
1. Supabase Dashboard → **Settings → API → JWT Settings → Generate new secret**.
   ⚠️ Isso invalida TODOS os JWTs: service_role, anon key **e sessões de usuários logados** (terão de logar de novo). Fazer fora de horário de uso.
2. Copiar a NOVA `service_role` key → atualizar `SUPABASE_SERVICE_ROLE_KEY` em `D:\PROJETO RADAR ELEITORAL\.secrets\radar.env`.
3. Copiar a NOVA `anon` key → atualizar:
   - `app/.env` local (`VITE_SUPABASE_ANON_KEY`)
   - Vercel → projeto radar-eleitoral → Settings → Environment Variables → `VITE_SUPABASE_ANON_KEY` → **Redeploy**.
4. Edge Functions: `SUPABASE_SERVICE_ROLE_KEY` é injetada automaticamente pelo Supabase — nada a fazer. Mas conferir secrets customizados (`ASAAS_WEBHOOK_SECRET`, `ASAAS_API_KEY`, `RESEND_API_KEY` etc.) em **Edge Functions → Secrets**.

### 3. Conta Facebook do perfil observador
A senha do Postgres era **a mesma** da conta Facebook `11991754585`
(perfil observador, id 61591528941612). Trocar a senha dessa conta no Facebook
e atualizar `FB_OBSERVER_SENHA` no radar.env. Depois rodar
`app/scripts/salvar_credenciais_observer.py` para regravar as credenciais criptografadas.

### 4. Webhook Asaas (pré-requisito do deploy do fix)
1. Painel Asaas → Integrações → Webhooks → conferir/gerar o **token de autenticação**.
2. Supabase → Edge Functions → Secrets → setar `ASAAS_WEBHOOK_SECRET` com esse token.
3. Só então deployar a função `payment-webhook` corrigida (agora ela REJEITA
   qualquer chamada se o secret não estiver configurado — comportamento correto).

### 5. Validação pós-rotação
```powershell
cd app
npm run audit:data          # deve conectar com a chave nova
python ..\test_connection.py  # deve conectar com a senha nova
```
Login no app em produção + teste de pagamento sandbox (se disponível).

## O que já foi feito no código (não repetir)
- 32 scripts Python limpos → importam de `radar_secrets.py` (lê o radar.env em D:).
- `check_perfil.js` e `audit-data-reality.mjs` → leem de env var / radar.env.
- `INSTRUCOES_ANTIGRAVITY.md` → chave substituída por placeholder.
- `app/scripts/.env` → esvaziado (só a URL pública).
- `.vercelignore` (raiz e app) reforçados para nunca subir env/scripts.
- `payment-webhook` → fail-closed + proteção contra replay de eventos.
