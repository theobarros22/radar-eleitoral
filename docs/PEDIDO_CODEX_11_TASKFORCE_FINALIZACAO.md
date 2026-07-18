# PEDIDO 11 — Força-tarefa até o launch (16/08/2026)

Autorizado pelo Theo em 17/07/2026. Executor: Codex. Validador: Claude (evidência via banco/logs, não relato verbal).
Escopo: scripts/ETL/backend pontual (fora disso é Antigravity — frontend/UI, ou Claude — arquitetura/segurança).

## Estado real verificado nesta sessão (não confiar em checkpoint antigo sem reler)

- **RJ e PR estão 100% fechados.** Verificado ao vivo no banco (não é relato, é `count(*)` direto):
  - PR 2022: 3.397.518 linhas, 399/399 municípios.
  - RJ 2022: 6.833.325 linhas, sem_partido = 271.949 = exatamente branco (136.003) + nulo (135.946) — zero problema nos votos nominais.
  - RJ 2024: 3.384.471 linhas (bate com a referência do PEDIDO_ANTIGRAVITY_04), `cd_cargo` nulo = 0 (era 100% quebrado antes).
  - **Isso desbloqueia a regra permanente #1 do CLAUDE.md** ("só retoma SP depois que RJ e PR estiverem 100% fechados"). Retomada de SP é decisão do Theo — Codex não deve tocar em SP sem ele dizer explicitamente.
- 3 views SECURITY DEFINER corrigidas nesta sessão (`vw_eficiencia_agenda`, `vw_cobertura_lideranca`, `vw_territorio_abandonado`) — não é mais pendência.
- Módulo Gemini canônico (`_shared/gemini.ts`/`db.ts`) sincronizado no repo — não é mais pendência.

## Tarefas (ordem de prioridade — receita/validação rápida primeiro)

### T1 — ~~Fechar rate limit de `criar-trial`~~ JÁ RESOLVIDO (verificado 17/07 à noite)
Baixado o bundle real (`supabase functions download criar-trial`, v3, deployado 17/07 10:56) — `extractClientIp` já usa o ÚLTIMO hop de `x-forwarded-for` (não o primeiro) com fallback pra `cf-connecting-ip`, exatamente a mitigação correta. Confirmado contra discussão oficial da comunidade Supabase (github.com/orgs/supabase/discussions/34647): o IP real de conexão é sempre concatenado como último valor da cadeia, então tomar o último hop neutraliza o spoofing client-side. Alguém (Codex, provavelmente, dado o horário) já corrigiu isso antes desta sessão — pendência do CLAUDE.md estava desatualizada. Nenhuma ação nova necessária aqui.

### T2 — CONCLUÍDO (17/07 à noite, via Codex acionado direto por Claude)
Script `app/scripts/check_auth_config.py` criado e rodado (GET-only, token lido de `radar.env`, revisado por Claude antes de aceitar — sem PATCH, sem hardcode de segredo). Achados reais:

- **`password_hibp_enabled: true`** — leaked password protection JÁ está ativa. Não é pendência.
- **`security_captcha_enabled: false`** — CAPTCHA/attack protection DESLIGADO. Rate limits numéricos existem (`rate_limit_anonymous_users: 30`, `rate_limit_otp: 30`, `rate_limit_email_sent: 2`, `rate_limit_token_refresh: 150`) mas não há barreira contra bot/script simples. Decisão de ligar CAPTCHA é do Theo (muda config de conta, regra 2).
- **`site_url: "http://localhost:3000"` e `webauthn_rp_id/origins` também em localhost** — achado novo, não estava mapeado antes. Se isso não foi trocado por engano, links de confirmação/recovery de e-mail e passkey/WebAuthn em produção podem estar apontando pro lugar errado. **Precisa confirmação do Theo antes de qualquer mudança** — pode ser intencional (ambiente de config separado) ou bug real que afeta o fluxo de trial/recovery em produção.

Evidência: log completo da execução + JSON revisado por Claude.

### T3 — Extensões fora do schema `public`
**Problema:** `postgis`/`pg_net`/`vector` instaladas em `public` — cosmético, mas advisor reclama toda vez e suja o schema.
**Fix:** `ALTER EXTENSION ... SET SCHEMA extensions` (criar schema `extensions` se não existir), ajustar `search_path` se alguma function depender de path implícito.
**Evidência de conclusão:** `get_advisors` sem esse warning; funções que usam PostGIS/pgvector continuam funcionando (rodar `situacao-diaria` e `calcular-scores` uma vez pós-mudança).
**Prioridade:** baixa — só depois de T1/T2.

### T4 — `dim_vagas_eletivas`: falta cargo 8 (Deputado Distrital) do DF
**Problema:** 53 linhas (26 UFs × 2 cargos + 1 do DF só com cargo 6) — falta Distrital.
**Fix:** inserir linha faltante validada contra fonte oficial (mesmo padrão da migration 056).
**Prioridade:** baixa — só bloqueia se houver campanha no DF, que hoje não existe.

### T5 — Investigar por que o auto-deploy Vercel↔GitHub não disparou (15/07)
**Problema:** push de `99262c6` não disparou deploy automático (Theo/Codex tiveveram que forçar com `--force`). Se o webhook está intermitente, todo merge futuro corre o mesmo risco.
**Fix:** checar webhook do GitHub no repo (Settings → Webhooks) e a integração Git do projeto Vercel — confirmar se está apontando pro repo/branch certos e sem erros de entrega recentes.
**Evidência de conclusão:** print ou log do último webhook delivery com status 200, ou identificação da causa raiz.

## Regras inegociáveis (mesmas de todo PEDIDO anterior)
- Uma etapa por vez, nunca em paralelo.
- Nenhuma migration nova sem reservar número em `HANDOFF_AGENTES.md` ANTES de codar, e aplicar via `apply_migration` (fica no histórico automático) — não via `execute_sql` solto.
- Nada de policy/grant/função/view sem aprovação explícita do Theo no chat — T1-T5 acima são pré-aprovados no escopo descrito; qualquer coisa fora disso (ex: mexer em SP, mexer em Auth config de fato, não só ler) precisa de novo "executa".
- Rodar `get_advisors` (security) depois de qualquer DDL.
- Reportar pro Claude ao final de cada T com evidência (query, log, screenshot de config) — não só "feito".

## Não é escopo do Codex (fora desta força-tarefa)
- Validação visual do front-end pós-deploy (`/meta`, `/operacao`, war room) — Antigravity.
- Decisão de retomar SP — Theo.
- `RESEND_API_KEY` — só o Theo tem a credencial.
- Campanha da Natthalia (arquivar de vez ou não) — decisão do Theo, dado de cliente.
