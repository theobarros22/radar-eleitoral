# AUDIT_SCOPE - Auditoria Sênior do Radar Eleitoral

Data: 19/07/2026
Chefe da auditoria: Claude Fable 5 (Analista Sênior)
Auditor técnico: GPT-5.6 Sol via Codex CLI 0.144.4
Autorização: Theo Barros (decisões registradas em 19/07 via sessão Claude Code)

## Missão em uma frase

Auditar profundamente o Radar Eleitoral (código, banco, segurança, integrações e operação), produzir um registro de riscos priorizado com evidência verificável, corrigir apenas achados P0 confirmados, e deixar legado técnico e guia de continuidade para os próximos responsáveis.

## Sistema analisado

- **Produto**: Radar Eleitoral - SaaS de inteligência eleitoral para campanhas 2026 (Vollare Intelligence). Piloto ao vivo: Dep. Federal Beny Balabram (RJ).
- **Repo**: `C:\Users\Theo Barros\Claude\Projects\RADAR ELEITORAL` (branch `main`, sincronizada com github.com/theobarros22/radar-eleitoral em 19/07).
- **Stack**: TanStack Start + React 19 + TypeScript + Vinxi + Tailwind 4 (frontend em `app/`); Supabase (projeto `oshiovjmopuyrxzborli`) com Postgres + PostGIS, 20 edge functions Deno, ~76 migrations; IA via Gemini (`gemini-3.5-flash` com fallback); scraping via Firecrawl; pagamentos via Asaas; deploy manual Vercel; produção em `radareleitoral.ia.br`.
- **ETL**: scripts Python na raiz e em `scripts/` (dados TSE/IBGE), SQLite local de trabalho (`radar_eleitoral.db`, ~1GB, fora do escopo de leitura).

## Objetivo

1. Mapear o estado real do sistema (inventário verificado, não o dos docs).
2. Identificar falhas, riscos, lacunas e decisões perigosas com evidência (arquivo:linha, comando+resultado).
3. Priorizar P0-P4 e produzir plano de correção.
4. Corrigir somente P0 confirmados (autorização prévia do Theo), com revisão adversarial.
5. Produzir legado técnico e guia de handover.

## Estado atual (no início da auditoria)

- Working tree com 3 arquivos não commitados (CLAUDE.md, `app/supabase/functions/inteligencia-superior/index.ts`, `codex_push_e2e_is.txt`) - fazem parte do objeto auditado e NÃO devem ser revertidos.
- Últimos marcos: M-058 a M-072 (correções calcular-scores, varrer-noticias, espectro ideológico, mapa validado em produção com 92 municípios RJ).
- CLAUDE.md do repo registra 10 "Pendências vivas" (17/07), parte já resolvida, parte aberta (ex.: escopo `cd_cargo` em `fn_zonas_com_votacao`; `site_url` de auth apontando pra localhost).
- Sem CI, sem lint/typecheck script, sem runner formal de testes.

## Material disponível

- Código-fonte completo (frontend, edge functions, migrations, scripts ETL).
- ~89 documentos .md na raiz (checkpoints, handoffs, dispatches) + ~56 em `docs/` (direções, planos, pedidos, auditorias anteriores).
- CLAUDE.md do repo (regras permanentes e pendências vivas).
- Git history local e remoto.
- SEM acesso direto ao banco de produção nesta auditoria: afirmações sobre estado do banco serão marcadas como "inferido do código/migrations" salvo evidência em contrário.

## Áreas críticas (prioridade de profundidade)

1. **Autenticação/autorização**: edge functions com `verify_jwt=false` (`ativar-acesso`, `payment-webhook`), portal de acesso, `admin-console`, RLS e policies.
2. **Pagamentos** (Asaas): `payment-webhook`, `create-checkout`, idempotência, validação de origem.
3. **Motor de scores territoriais**: `calcular-scores`, migrations 058/061/063/066, pendência `cd_cargo`.
4. **Motor Inteligência Superior**: `inteligencia-superior/index.ts` (incl. mudanças não commitadas - contrato `metas`/`cenarios`), consumo no frontend, custo/limites de uso.
5. **Integridade de migrations**: numeração duplicada (004/007/008/009/031/037), gaps (050/064/065), drift com histórico real.
6. **Segredos**: histórico do git (`.env` nunca commitado?), padrões de vazamento em código e docs.

## Áreas incluídas / excluídas

**Incluídas**: `app/` completo (src, supabase, scripts), config do repo (.githooks, .gitignore, .claude/launch e settings), scripts ETL (nível inventário + riscos óbvios), docs (como contexto e fonte de regras de negócio).
**Excluídas de leitura**: `radar_eleitoral.db` (~1GB), `locais_cep.csv` (~22MB), `node_modules/`, worktrees `.claude/worktrees/` e `.codex/`, logs volumosos (`codex_*.txt`, `tsc_*.txt`) exceto se um achado exigir, **valores** de qualquer `.env*` (nomes de variáveis podem ser citados; valores jamais).

## Limitações

- Sem acesso ao dashboard Supabase/Vercel nem ao banco de produção; auditoria é estática (código + git + docs) com execução apenas de comandos locais não destrutivos.
- Volume documental grande: docs são amostrados por relevância, não lidos integralmente.
- Uma sessão; profundidade concentrada nas áreas críticas acima (decisão do Theo: "completa priorizada").

## Resultado esperado

12 documentos em `AUDITORIA_SENIOR/` (escopo, plano, inventário, achados Codex, achados Fable, evidências, riscos, remediação, decisões, legado, handover, relatório final), correções P0 implementadas e revisadas (se existirem P0 confirmados), e relatório de execução final ao Theo.

## Modos autorizados

- **Modo A** (esta fase): somente leitura + criação dos .md desta pasta.
- **Modo B**: pré-autorizado pelo Theo SOMENTE para P0 confirmados. Proibido em qualquer modo: deploy, aplicação de migration no banco, alteração de credenciais, mudanças em produção, tocar nos 3 arquivos não commitados do Theo.
