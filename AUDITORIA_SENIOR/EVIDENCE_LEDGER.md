# EVIDENCE LEDGER — Codex Etapa 3 / Modo A

Diretório padrão, salvo indicação: `C:\Users\Theo Barros\Claude\Projects\RADAR ELEITORAL`. Todos os comandos foram locais/read-only, exceto a escrita autorizada destes três relatórios. Nenhuma rede/MCP foi usada.

| ID | Diretório | Comando executado | Resultado resumido | Achado(s) |
|---|---|---|---|---|
| E001 | repo | `Get-Content audit-context-building/SKILL.md; Select-String MEMORY.md ...` | Skill lida; memória usada só para preservar regra de auditoria sem edição. Saída de memória truncada, sem uso como prova técnica. | metodologia |
| E002 | repo | `Get-Content OUTPUT_REQUIREMENTS/COMPLETENESS_CHECKLIST; Get-Content CLAUDE.md, AUDIT_SCOPE.md, AUDIT_PLAN.md; git status; git rev-parse; Get-ChildItem` | Referências auxiliares da skill não existiam; documentos canônicos lidos; snapshot inicial confirmou 3 modificados e arquivos preexistentes em `AUDITORIA_SENIOR/`. | escopo, todos |
| E003 | repo | `rg --files AGENTS.md/CLAUDE.md; git ls-files rotas/hooks/lib/functions/migrations/scripts; Get-Content package.json, config.toml, vercel.json, .vercelignore` | 21 functions reais, config com 20 entradas, rotas/migrations/scripts enumerados; deps/configs coletados. | inventário, INFRA-001 |
| E004 | repo | `git log --all --oneline -- [env paths]; scan inicial de padrões` | Histórico retornou 3 commits. Scan inicial PowerShell era case-insensitive e produziu falsos positivos em nomes de env; não foi usado como conclusão. | SEC-001 |
| E005 | repo | `scan case-sensitive em arquivos rastreados de código/.md` | Nenhum token `sb_secret[_]`/Google/OpenAI/JWT; seis ocorrências de URL PostgreSQL classificadas para revisão. | SEC-001 |
| E006 | repo | `redação automática das linhas com postgres://` | Linhas exibidas somente com URL redigida; identificadas interpolação, placeholders e função de máscara. | SEC-001 |
| E007 | repo | `classificação password_form` | `check.py` interpolado; docs placeholders; dois literais eram sentinelas de máscara em `run_supabase_parity.py`. | ausência de vazamento confirmado |
| E008 | repo | `Get-Content run_supabase_parity.py` com URL redigida | Confirmou env `RADAR_DB_URL` e strings de mascaramento, não segredo literal. | ausência de achado |
| E009 | repo | `Get-Content app/scripts/check.py` com URL redigida | Confirmou import de loader e interpolação de `RADAR_DB_PASSWORD`, sem valor exposto. | ausência de achado |
| E010 | repo | leitura numerada de `ativar-acesso`, `payment-webhook`, `create-checkout`, `admin-console`, `_shared/*` | Reconstrução de autenticação, idempotência, CORS, Gemini, quota e e-mail. Saída agregada truncou parte de checkout, relida em E011. | SEC-004, INT-001, INT-002, INT-003 |
| E011 | repo | leitura de `create-checkout` 119-fim e migrations 016/017/024 | Planos, constraints, tabelas de pagamento/RLS e fluxo de checkout confirmados. | COR-002, INT-001, INT-002 |
| E012 | repo | leitura `usePlatformAdmin`, rotas admin/command, `usePlanGate`, `supabase.ts` | Gate server-side confirmado; frontend apenas oculta UI. | evidência de ausência (admin) |
| E013 | repo | `rg SECURITY DEFINER/search_path/GRANT anon/platform_admins` | Inventário inicial de grants e funções; definição de platform admin ausente das migrations. | SEC-003, DB-001 |
| E014 | repo | `rg platform_admins/is_platform_admin` em repo | Definição encontrada apenas em `app/supabase/production/`, não migrations. | DB-001 |
| E015 | repo | leitura numerada dos instaladores 05 de platform admin | RLS e RPC admin corretos na trilha production; e-mail de bootstrap foi redigido quando aplicável. | inventário, DB-001 |
| E016 | repo | script PowerShell: duplicatas/gaps, CREATE TABLE x RLS, DDL destrutivo, grants | Duplicatas/gaps e matriz RLS produzidas; parser não detectou RLS dinâmico, corrigido por leitura manual E017. | DB-001, DB-002, PERF-002 |
| E017 | repo | leitura migrations 005/048/051/059/069/068 | RLS dinâmico confirmado; views sensíveis sem invoker; policies 059/069 dependem de estado não versionado. | SEC-003, DB-001 |
| E018 | repo | leitura migrations 058/061/063/066/067 e `calcular-scores` | Última função é M-067; filtro cargo existe, ano não; eleitorado multi-ano e 80/20 sintético; input cliente usado. | DB-003, COR-001 |
| E019 | repo | `rg generateContent/modelos/callGemini/fetch` | 13 callers diretos; zero importadores do helper; modelos fixos. | INT-003 |
| E020 | repo | `rg consumeUsage/auth.getUser`; contagem `any`, supressões e console | Quotas/autorização mapeadas; 419 linhas `any`, 0 suppressions, 91 console. | SEC-005, inventário |
| E021 | repo | leitura `ai-gateway`, `situacao-diaria`, `registrar-auth-event`, `processar-social-analytics` | Gateway sem auth de aplicação/quota; cron com secret próprio; outros fluxos reconstruídos. | SEC-005, inventário |
| E022 | repo | `git diff --no-index` entre narratives; `rg` consumidores | Diferença 184/192; frontend usa somente `gerar-narrativa`; deploy mantém ambas. | CODE-001 |
| E023 | repo | `rg` de contratos internos das duas narratives | `generate` persiste em tabelas legadas; `gerar` retorna narrativa ao frontend. | CODE-001 |
| E024 | repo | busca de criação/uso `narratives` e `library_assets` | Migrations só alteram; CREATE está em SQL raiz. | DB-001 |
| E025 | repo | busca global `CREATE TABLE narratives/library_assets` | Criação encontrada somente em `SUPABASE_SCHEMA_RADAR.sql`. | DB-001 |
| E026 | repo | leitura `007_security_hardening.sql` + busca CREATE/ALTER | M-007 depende de vários objetos não criados pela trilha anterior. | DB-001 |
| E027 | repo | leitura `inteligencia-superior`, `useInteligencia`, `parseAiJson`; `git diff`; busca consumidores | Shape novo `metas` objeto confirmado; função ainda usa `parts[0]`. | INT-003, INT-004, PERF-001 |
| E028 | repo | leitura `InteligenciaSuperior.tsx` | Normalizador filtra apenas arrays; `metas` objeto é descartado. | INT-004 |
| E029 | `app/` | `npx --no-install tsc --noEmit` (binário local previamente verificado) | PASS, exit 0, 27,1s; não houve tentativa de instalação/download. | evidência de ausência TypeScript |
| E030 | repo | leitura dos dois testes e seis `.mjs` relevantes | Classificados em local seguro, temp-writing e rede/banco; nenhum teste remoto executado. | TEST-001 |
| E031 | repo | leitura `emitir-acesso-starter.py`; `node --version`; `py --version` | Script separa funções puras de rede; Node 24.16.0, Python 3.14.5. | COR-002, testes |
| E032 | `app/` | `node --test tests/cvp.test.ts; py -B -m unittest ...; node verify-real-data-guards.mjs` | CVP FAIL `ERR_MODULE_NOT_FOUND`; Python 3/3 PASS; guard FAIL por tokens ausentes em hook antigo. | TEST-001, COR-002 |
| E033 | repo | leitura `useCampanha.ts`; `git log` do hook/guard | Hook agora só delega ao provider; mudança recente explica guard obsoleta. | TEST-001 |
| E034 | repo | leitura `CampaignProvider.tsx` | Estado vazio/seleção válida implementados no provider; falha do guard é falso positivo de localização. | TEST-001 |
| E035 | repo | contagens de rotas/functions/migrations/scripts | 33 rotas em subdiretórios + rota raiz, 21 functions, 76 migrations, 129 scripts. | inventário |
| E036 | repo | `git status -uall --short`; listagem `app/tests` | Snapshot intermediário igual ao inicial; nenhum arquivo rastreado alterado pelos testes. | integridade |
| E037 | repo | timestamps de `app/tests/__pycache__` | Diretório preexistente de 09/07/2026; não foi criado nesta execução. | integridade |
| E038 | repo | recomputação de duplicatas com nomes completos | Duplicatas exatas 004/007/008/009/031/037. | DB-001 |
| E039 | repo | `git log --format --name-status` nos paths sensíveis | `env.production.radar` e `radar_secrets.py` adicionados/modificados em 3 commits. | SEC-001 |
| E040 | repo | `git ls-files --stage`/status nos paths sensíveis | Ambos continuam rastreados; conteúdo não lido. | SEC-001 |
| E041 | repo | parser de ocorrências `SECURITY DEFINER` x `search_path` | Todas as ocorrências reais têm path fixo; único “false” era comentário M-043. | evidência de ausência |
| E042 | repo | leitura M-043:50-65 | Confirmou que “security definer” era comentário sobre views, não função sem path. | evidência de ausência |
| E043 | repo | leitura M-026 e sumário de M-036/039/043/057 | Grants anon são sobre agregados TSE; plain views pesadas confirmadas. | PERF-002 |
| E044 | repo | inventário de todas as CREATE VIEW/security_invoker | Views sensíveis M-051 e outras legadas identificadas; invoker explícito apenas em M-070/M-072. | SEC-003 |
| E045 | repo | leitura M-023 e M-025 | Views observer/social e segunda definição de social_analytics mapeadas. | DB-001 |
| E046 | repo | leitura M-018 social analytics | Policies referenciam `usuario_id`/`usuarios`; incompatibilidade com schema atual. | DB-001 |
| E047 | repo | busca de campos social em types/hooks | Hooks dependem de colunas do primeiro schema; types gerados não forneceram prova adicional. | inventário |
| E048 | repo | `rg functions.invoke` e nomes críticos no frontend | Contratos function-consumidor enumerados; chamada `criar-trial` apareceu. | INT-005 |
| E049 | repo | leitura landing page checkout/trial; `rg criar-trial` | Único consumidor existe; nenhuma implementação/config local. | INT-005 |
| E050 | repo | leitura hooks/infra: pre-commit, deploy/verify, Vite, tsconfig, publish | Deploy lista subconjunto; sem CI; duas convenções Vercel. | INFRA-001 |
| E051 | repo | `Test-Path`/listagem `.vercel` raiz e app | Ambos os links locais existem; config remota não inspecionada. | INFRA-001 |
| E052 | repo | listagem dos `.mjs` e testes rastreados | 6 MJS e 2 testes formais confirmados. | testes/inventário |
| E053 | repo | parse read-only de `package-lock.json` | Versões resolvidas de 25 dependências registradas; CVEs não verificados. | inventário |
| E054 | repo | `rg` integrações (Gemini, Asaas, Resend, Firecrawl, RSS, OSM) | Integrações e pontos de chamada mapeados sem rede. | inventário, INT-003 |
| E055 | repo | leitura `aiConfig.ts`; busca `fetchGemini` | Frontend exige sessão, mas backend gateway não consome quota/vínculo de campanha. | SEC-005 |
| E056 | repo | leitura M-046 e busca grants/redefinições | `current_user` em SECURITY DEFINER e grant authenticated confirmados; sem fix posterior versionado. | SEC-002 |
| E057 | repo | leitura M-053/M-054 | `fn_decompor_meta` sem auth interna e grant authenticated; refreshes service-only. | SEC-002 |
| E058 | repo | leitura blocos de M-009 | `consume_campaign_usage`/`get_campaign_usage` validam acesso corretamente; evidência de contraste/ausência. | ausência de achado |
| E059 | repo | busca security_invoker nas views operacionais | Fix de views M-051 ausente da trilha versionada. | SEC-003 |
| E060 | repo | inventário CREATE VIEW e referência a `vw_campanhas_plano` | Superfície de views consolidada. | inventário |
| E061 | repo | leitura M-010 e busca de consumidores | `performance_redes_sociais` tem dados tenant e nenhum RLS. | DB-002 |
| E062 | repo | leitura M-032 e M-035 | Backtest/ETL grants e tabelas sem RLS inventariados; dados majoritariamente técnicos/públicos. | inventário |
| E063 | repo | busca de `radar_starter_full`/constraint/activation | Nenhuma migration aceita o plan_code; contrato quebrado confirmado. | COR-002 |
| E064 | repo | busca de UNIQUE/idempotência no webhook | Nenhum UNIQUE posterior para event id/order id; paths críticos localizados. | INT-002 |
| E065 | repo | busca MEMORY.md com linha e contexto | Linha 105 reafirma auditoria sem edição; linha 84/90 localiza histórico do script Starter. Não usada como prova de código. | metodologia |
| E066 | repo | `Test-Path` dos três relatórios | Confirmado que não existiam antes da escrita autorizada. | integridade |
| E067 | repo | `apply_patch` criando `SYSTEM_INVENTORY.md`, `CODEX_FINDINGS.md`, `EVIDENCE_LEDGER.md` | Escrita limitada aos três arquivos autorizados. | entrega |
| E068 | repo | validação dos relatórios + `git status -uall --short` | 20 achados e 20 ocorrências de cada campo obrigatório; inventário 189 linhas, achados 243 e ledger 80 antes desta entrada. Status preservou os 3 modificados e não rastreados preexistentes, acrescentando somente os 3 relatórios autorizados. | entrega; integridade |
| E069 | repo | leitura da skill `audit-context-building` e busca pontual em `MEMORY.md` | Skill orientou rastreio bottom-up; referências complementares citadas pela skill não existem no diretório instalado. Memória só serviu de pista, não de evidência. | metodologia |
| E070 | repo | `rg -n` de `ia_cache`, `tarefas`, `access_activation_attempts` e `radar-command-router` em `app/` | Localizados M-040, M-051, M-008, insert direto de tarefa, handler de ativação, function de inteligência e router. | V2, V3, V6 |
| E071 | repo | leitura numerada de M-040, M-051, M-008, `InteligenciaSuperior.tsx`, `inteligencia-superior/index.ts` e `ativar-acesso/index.ts` | Confirmadas policy de `tarefas` por dono/membro/admin; policy de `ia_cache` somente por usuário; inserts de tentativa em sucesso e falha. | V2, V3 |
| E072 | repo | busca/leituras de policies `campanhas`, `005_rls_policies.sql`, `007_security_hardening.sql` e script manual `production/01_install_core_security_and_usage.sql` | Trilha versionada limita `campanhas` ao dono; script manual acrescenta membro ativo. Estado efetivo de produção permanece não verificado. | V2, V6 |
| E073 | repo | leitura de `radar-command-router/index.ts`, `config.toml`, `varrer-noticias/index.ts`, `monitor-reputation/index.ts` e busca de efeitos DB | Mapeados 12 intents/7 executores, gate comum por JWT+RLS de campanha, e revalidação nas duas coletas com escrita. | V6 |
| E074 | repo | `rg -n -F "access_activation_attempts" app` e `rg -n -F ".insert({" .../ativar-acesso/index.ts` | Confirmado que os únicos writes locais da tabela estão nas linhas 137 e 147 do handler; não há ausência de insert. | V3 |
| E075 | repo | `apply_patch` nos dois relatórios autorizados | Anexada seção `Reauditoria direcionada` e evidência cronológica; nenhum arquivo de implementação alterado. | entrega |

## Verificações deliberadamente não executadas

- Nenhum MCP, browser/computer-use, GitHub, curl/fetch ou chamada de rede.
- Nenhum banco local/produção, `.env*`, `radar_secrets.py`, `env.production.radar`, `radar_eleitoral.db`, `locais_cep.csv`, `node_modules`, worktrees ou logs proibidos foi aberto.
- Nenhum build, deploy, migration, script de produção ou teste que escrevesse no banco foi executado.
- `run-cvp-tests.mjs` não foi executado porque cria/remove diretório temporário fora dos três relatórios; a execução direta read-only foi tentada e registrada.
