# TECHNICAL_LEGACY - O que os próximos analistas não podem perder

Data: 19/07/2026. Escrito pelo Analista Sênior ao fim da auditoria. Isto é o mapa mental do sistema como ele REALMENTE é, não como os docs dizem.

## Como o sistema realmente funciona (fluxos reais)

- **Motor Inteligência Superior** (`inteligencia-superior/index.ts`): o frontend chama a edge function → ela valida o usuário via `userClient` (RLS), consome quota (`consumeUsage`), busca um snapshot de dossiê fresco (<6h) em `dossie_snapshots` ou gera via RPC `fn_dossie_candidato` (service_role) → monta prompt → Gemini → grava em `ia_cache` (que é AUDITORIA, não cache - ver R-P2-2) → devolve. O dossiê é determinístico (`dossie_v1`): `lacunas`/`fontes_usadas` são computadas em SQL, não pelo LLM (bom design, direção R2 de 13/07 cumprida).
- **Scores territoriais** (`calcular-scores` + `fn_zonas_com_votacao`): pré-agregações (migrations 058/061/063/067) evitam timeout; a versão final filtra `cd_cargo` mas NÃO `ano_eleicao`, e injeta comparecimento/abstenção sintéticos 80/20 (ver R-P1-5). `explicacao.fonte` DEVE conter "tse" senão o frontend (`useTerritoriosReais`) esconde o score - isso é um contrato implícito frágil (comentado em `calcular-scores/index.ts:237`).
- **Pagamentos**: `create-checkout` → Asaas → `payment-webhook` (verify_jwt=false, autenticado por secret no header, fail-closed) → gera `access_keys` (só hash salvo) → `payment_entitlements` → e-mail com a chave (Resend). `ativar-acesso` (verify_jwt=false) troca chave+senha por usuário criado. Admin de plataforma via tabela `platform_admins` (roles superadmin/suporte).
- **Central de Comando** (`radar-command-router`): recebe texto livre, classifica intenção via Gemini, despacha para 7 executores; gate de acesso é a RLS de `campanhas` lida com `userClient` (403 antes de qualquer efeito). `news_scan`/`reputation_scan` disparam `varrer-noticias`/`monitor-reputation`.

## Regras implícitas (não óbvias, quebram se ignoradas)

1. **`current_user` NÃO é o chamador em funções `SECURITY DEFINER`** - é o owner (postgres). Todo gate de autorização em função definer que usa `current_user` está errado (causa raiz do R-P0-1). Use `auth.uid()` / `auth.jwt()->>'role'`.
2. **`user_has_campaign_access` retorna FALSE para service_role** (usa `auth.uid()`, que é NULL sem JWT de usuário). Qualquer RPC chamada pelo motor via service_role precisa de um caminho que não dependa dela.
3. **O repo NÃO é fonte de verdade do schema.** Objetos críticos (`user_has_campaign_access`, `user_campaign_role`, leitura de membro em `campanhas`) só existem em `app/supabase/production/*.sql`, fora do `migrations/`. Correções de segurança (as 3 views, 17/07) foram aplicadas via `execute_sql` e não estão no Git. Nunca assuma que `migrations/` recria o banco de produção.
4. **`explicacao.fonte` com "tse"** é obrigatório em cada score ou ele fica invisível no ranking.
5. **Numeração de migration tem duplicatas e gaps** (004/007/008/009/031/037 duplicados; 050/064/065 faltando). A ordem real é ambígua; algumas migrations assumem objetos criados em `production/`.

## Decisões históricas relevantes

- Gemini modelo real: `gemini-3.5-flash` com fallback OBRIGATÓRIO (`_shared/gemini.ts`) - mas o utilitário está morto e 13 functions não o usam (R-P1-6). Já causou incidente ("zero notícias sobre Beny", 18/07).
- CAPTCHA desligado por decisão do Theo; leaked-password protection ligada.
- Aprendizado pós-eleição do motor: TRAVADO até apuração 2026 (decisão registrada no CLAUDE.md; 2026 é federal/estadual, não municipal).
- Persona do motor foi reescrita (working tree não commitada) de "Estrategista-Chefe" para "Analista Sênior" com funil de voto/faixas de meta - mudou o contrato `metas` (array→objeto) e o frontend ainda não acompanha (R-P2-1).

## Soluções temporárias vivas (gambiarras a não confiar)

- `ia_cache` chamado de cache mas é log (chave com `randomUUID`, sem leitura).
- Rate limit de `ativar-acesso` por `x-forwarded-for[0]` (spoofável) e fail-open no erro de contagem.
- Deploy manual com 2 convenções Vercel (raiz e `app/`) e scripts que listam 13-15 de 21 functions.
- SQLite de ~1GB (`radar_eleitoral.db`) na árvore de trabalho como staging de ETL.

## Dependências críticas

- Supabase projeto `oshiovjmopuyrxzborli` (Postgres+PostGIS, extensões postgis/pg_net/vector no schema public).
- Gemini (`GEMINI_API_KEY`), Firecrawl, Asaas (`ASAAS_*`), Resend (`RESEND_API_KEY` - AUSENTE hoje, e-mail de acesso não sai).
- Segredos reais em `D:\PROJETO RADAR ELEITORAL\.secrets\radar.env` (fora do repo; loaders em `radar_secrets.py`).

## Erros que não devem se repetir

- Aplicar correção só no banco sem versionar a migration (gera o drift que cega a auditoria).
- Escrever gate de autorização com `current_user` em função definer.
- Adicionar function que chama Gemini com modelo hardcoded sem fallback.
- Somar votos/eleitores de anos diferentes no mesmo denominador de score.
- Marcar evento de pagamento como processado antes de garantir entrega da chave.

## Sinais de alerta / áreas frágeis

- Qualquer tabela nova com `campanha_id`: confirmar RLS `*_member` (padrão da 048/051). `performance_redes_sociais` ficou sem (R-P1-8).
- Qualquer function `security definer` nova: revisar o gate.
- Mudança no shape de `blocos_estruturados` do motor: quebra silenciosa no frontend.
- Pagamento: idempotência é check-then-insert sem UNIQUE (corrida).

## Práticas obrigatórias

- DDL só via migration versionada + "executa" do Theo (nunca à mão no dashboard).
- Rodar `get_advisors` do Supabase após qualquer DDL.
- Segredo nunca em arquivo commitado.

## Pontos que exigem validação humana (Theo)

- Owner real de `fn_dossie_candidato`/`fn_decompor_meta` em produção.
- Se as 3 views já têm `security_invoker` em produção.
- Se os scores 80/20 já foram apresentados ao Beny (impacta como corrigir sem perder credibilidade).
- Aplicar ou não as migrations 073/074 propostas.

## Riscos residuais (após esta auditoria)

- Tudo que depende do estado real do banco de produção (grants, owners, correções fora do Git) permanece não verificado - a auditoria foi estática.
- CVEs de dependências não verificadas (offline).

## Perguntas ainda sem resposta

- `criar-trial` existe deployada em produção mas fora do repo? (R-P1 governança / SR-003 / INT-005)
- Quantas correções de segurança/schema vivem só em produção e não no Git?
- O motor de scores em produção usa a 067 (sintético) ou uma versão posterior aplicada à mão?
