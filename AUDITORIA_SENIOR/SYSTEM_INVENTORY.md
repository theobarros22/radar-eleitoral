# SYSTEM INVENTORY — Radar Eleitoral

Data da inspeção: 19/07/2026  
Modo: A, estático/local, sem rede e sem acesso ao banco de produção  
Raiz verificada: `C:\Users\Theo Barros\Claude\Projects\RADAR ELEITORAL`

## 1. Superfície versionada

- Git root confirmado pelo comando `git rev-parse --show-toplevel`.
- Working tree inicial: `CLAUDE.md`, `app/supabase/functions/inteligencia-superior/index.ts` e `codex_push_e2e_is.txt` modificados; arquivos preexistentes de auditoria não rastreados.
- App: `app/`.
- Frontend: 34 arquivos de entrada de rota (`app/src/routes/index.tsx` + 33 `*/index.tsx`) e `app/src/routes/__root.tsx`.
- Edge Functions: 21 diretórios reais em `app/supabase/functions/`, além de `_shared/`.
- Migrations: 76 arquivos SQL em `app/supabase/migrations/`, faixa nominal `000`–`072`.
- Scripts rastreados em `app/scripts/`: 129 (78 Python, 11 PowerShell, 6 MJS, 4 SQL, 2 JS, 2 BAT, 1 TS e artefatos/documentação).
- CI: nenhum arquivo em `.github/workflows/`, GitLab CI, Azure Pipelines ou Jenkins.

## 2. Frontend

### Rotas verificadas

- Pública/comercial: `/` (`app/src/routes/index.tsx`), `/login`, `/onboarding`.
- Produto: `/dashboard`, `/mapa`, `/ranking`, `/meta`, `/receptividade`, `/espectro`, `/audiencia`, `/analise/candidato`, `/diagnostico`, `/performance`, `/relatorios`, `/simulador`, `/biblioteca`, `/narrativas`, `/monitoramento`, `/crise`, `/concorrencia`, `/operacao`, `/execucao`, `/warroom`, `/diretor-midia`, `/copilot`, `/match`, `/memoria`, `/compliance`, `/config`, `/auditoria`.
- Administração: `/command`; `/admin` e `/master` redirecionam para `/command`; `/adm` redireciona para `/master`.
- Shell/autenticação/campanha: `app/src/routes/__root.tsx`, `app/src/auth/AuthProvider.tsx`, `app/src/campaign/CampaignProvider.tsx`.

### Hooks e bibliotecas críticas

- Campanhas: `app/src/hooks/useCampanha.ts` delega para `app/src/campaign/CampaignProvider.tsx`; seleção persistida em `localStorage` pela chave `radar.activeCampaignId`.
- Admin de plataforma: `app/src/hooks/usePlatformAdmin.ts` chama RPC `is_platform_admin`; o gate efetivo das ações fica no servidor em `admin-console`.
- Plano: `app/src/hooks/usePlanGate.ts` é gate de UI; não substitui autorização no backend.
- Inteligência territorial: `app/src/hooks/useInteligencia.ts` lê `inteligencia_territorial`; não é consumidor da Edge Function `inteligencia-superior`.
- Inteligência Superior: `app/src/components/candidato/InteligenciaSuperior.tsx` chama a function diretamente.
- Supabase: `app/src/lib/supabase.ts`; exige `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`, persiste/refresca sessão.
- IA genérica: `app/src/lib/aiConfig.ts` chama `VITE_AI_BACKEND_URL` com access token de sessão.
- Scores: `app/src/lib/scores.ts`, `app/src/hooks/useScores.ts`, `app/src/hooks/useTerritoriosReais.ts`.
- Parsing IA: `app/src/lib/parseAiJson.ts`.

### Chamadas frontend → Edge Functions

Verificadas por `rg functions.invoke`:

- `registrar-auth-event`, `radar-command-router`, `admin-console`, `calcular-scores`, `varrer-noticias`, `inteligencia-superior`, `create-checkout`, `criar-trial`, `analisar-crise`, `criar-campanha`, `gerar-narrativa`, `ativar-acesso`, `monitor-reputation`, `gerar-estrategia-midia`, `gerar-briefing`.
- `criar-trial` é invocada por `app/src/routes/index.tsx:316`, mas não existe em `app/supabase/functions/` nem em `app/supabase/config.toml`.
- `generate-narrative` não tem consumidor frontend encontrado; `gerar-narrativa` é a versão usada por `/mapa` e `/narrativas`.

## 3. Edge Functions e autenticação

`verify_jwt` abaixo é o valor explícito em `app/supabase/config.toml`. “Default” significa function ausente do arquivo de configuração; estado remoto não foi consultado.

| Function | verify_jwt | Comportamento verificado / compensação |
|---|---:|---|
| `admin-console` | true | Valida bearer com `auth.getUser`, depois consulta `platform_admins` com service role; ações privilegiadas são server-side. |
| `ai-gateway` | true | Proxy genérico para Gemini; não chama `auth.getUser`, não vincula campanha e não consome quota. |
| `analisar-crise` | true | Valida usuário e acesso à campanha via client RLS; consome `ai_requests`; chama Gemini diretamente. |
| `ativar-acesso` | false | Público por desenho; compensa com chave aleatória armazenada por SHA-256, e-mail, produto, expiração e reserva atômica de `used_at`. Rate limit usa IP informado. |
| `calcular-scores` | true | Valida usuário e lê campanha via RLS; RPC e upsert usam service role. UF/cargo vêm do corpo do cliente. |
| `classify-risk` | true | Valida usuário/campanha e quota; Gemini direto. |
| `create-checkout` | true | Cria cliente/cobrança Asaas e pedido local; não chama `auth.getUser`; planos estão hardcoded no arquivo. |
| `criar-campanha` | true | Valida `auth.getUser`; grava via service role. |
| `explain-recommendation` | true | Valida usuário/campanha e quota; Gemini direto. |
| `generate-narrative` | true | Gera e persiste em `narratives`/`library_assets`; sem consumidor frontend encontrado. |
| `gerar-briefing` | true | Briefing Gemini, autenticação/campanha/quota. |
| `gerar-estrategia-midia` | true | Estratégia Gemini, autenticação/campanha/quota. |
| `gerar-narrativa` | true | Narrativa usada pelo frontend, autenticação/campanha/quota. |
| `inteligencia-superior` | true | Snapshot/dossiê, Gemini, auditoria em `ia_cache`, quota; arquivo contém mudança local não commitada. |
| `monitor-reputation` | true | Google News RSS + Gemini + persistência; autenticação/campanha e duas quotas. |
| `payment-webhook` | false | Só POST; compara `asaas-access-token`/headers alternativos com secret obrigatório e falha fechado. |
| `processar-social-analytics` | true | Upload CSV/XLSX/PDF; valida usuário; insert com client RLS. |
| `radar-command-router` | true | Valida usuário/campanha, roteia comandos, chama outras functions/Gemini, consome quota. |
| `registrar-auth-event` | true | Valida usuário; registra login/logout via service role. |
| `situacao-diaria` | default | Ausente de `config.toml`; o código exige bearer igual ao service secret. |
| `varrer-noticias` | true | Google News RSS + Gemini + persistência; valida usuário/campanha e quotas. |

### `_shared/`

- `cors.ts`: `Access-Control-Allow-Origin: *`; headers aceitos incluem `authorization`, `apikey` e `content-type`.
- `db.ts`: `mustData` lança; `checkError` apenas loga e retorna `data`/`null`.
- `gemini.ts`: helper com modelos `gemini-3.5-flash`, `gemini-flash-latest`, `gemini-2.5-flash` e concatenação de todos os `parts`; nenhuma function importa esse helper.
- `usage.ts`: RPC `consume_campaign_usage`.
- `payment-email.ts`: Resend; sem `RESEND_API_KEY`, retorna `skipped` sem lançar.

## 4. Banco e migrations

### Numeração

- Duplicatas: `004`, `007`, `008`, `009`, `031`, `037`.
- Gaps na faixa 000–072: `050`, `064`, `065`.
- Arquivos `066_cd_cargo_scope_zonas_votacao.sql` e `067_fix_eleitores_zona_pre_agregada.sql` se autodenominam migrations 064 e 065 nos comentários.
- O diretório contém uma trilha `000_FULL_DEV_SETUP.sql`, migrations numeradas, e uma trilha separada `app/supabase/production/` com 11 instaladores SQL.

### Estado final versionado do pipeline de scores

- M-058 cria `tse_votos_zona_candidato` e primeira versão pré-agregada.
- M-061 cria `tse_eleitores_zona` e substitui a leitura pesada de perfil.
- M-063 remove fan-out por join não único.
- M-066 reconstrói a pré-agregação com `cd_cargo` e `ano_eleicao`.
- M-067 é a última definição versionada de `fn_zonas_com_votacao`; filtra `z.cd_cargo = v_cd_cargo` (`067...sql:83-85`) e volta a usar `tse_eleitores_zona`.
- A versão final não filtra `ano_eleicao`; soma os anos existentes do mesmo cargo.
- `tse_eleitores_zona` soma todos os anos presentes por UF/município/zona.
- `comparecimento` e `abstencao` são calculados como 80%/20%, não lidos de resultado TSE.
- `calcular-scores` chama a RPC com `sg_uf` e `cargo` fornecidos no request e grava `modelo_versao = territorial_v0`.

### RLS verificado na trilha versionada

- Tenant com RLS/policies explícitas: `campanhas`, `candidato_perfil`, `campanha_territorios`, `scores_territoriais`, `recomendacoes`, `relatorios`, `inteligencia_territorial`, `account_*`, tabelas de reputação, pagamentos, `social_analytics`, `fontes_monitoramento`, `noticias_monitoramento`, modelagem de score, dossiês, feature flags, situação diária e pré-agregações 053/054/058/061.
- RLS por SQL dinâmico: `metas_campanha`, `metas_territorio`, `liderancas`, `agendas`, `tarefas`.
- Sem RLS no SQL de criação: tabelas TSE/IBGE/Datasus de referência, `performance_redes_sociais`, `partidos_espectro`, tabelas de backtest, `dim_cargo_eleitoral`, `etl_runs`, `etl_rejected_rows`, `tse_resumo_municipio_cargo`, `dim_vagas_eletivas`.
- `performance_redes_sociais` contém `campanha_id` e dados de performance; não há migration posterior habilitando RLS.
- M-059 e M-069 criam policies para tabelas que a trilha versionada não habilita com RLS; os comentários afirmam estado do banco não reproduzido pelas migrations.
- `dossie_snapshots` tem RLS e policies, mas `fn_dossie_candidato` é `SECURITY DEFINER`.

### Views/RPCs sensíveis

- `vw_territorio_abandonado`, `vw_eficiencia_agenda` e `vw_cobertura_lideranca` são criadas sem `security_invoker` e concedidas a `authenticated` na M-051.
- A correção descrita em `CLAUDE.md` para essas views não está presente em `app/supabase/migrations/`.
- `fn_dossie_candidato` é `SECURITY DEFINER`, concedida a `authenticated`; usa `current_user` para decidir se executa o check de tenant.
- `fn_decompor_meta` e `fn_viabilidade_meta` são `SECURITY DEFINER`, concedidas a `authenticated`; não validam acesso à campanha internamente.
- As demais ocorrências reais de `SECURITY DEFINER` nas migrations têm `search_path` fixo. A ocorrência em M-043 é apenas comentário.

### DDL/DML destrutivo

- `DROP VIEW IF EXISTS` em M-057.
- `DROP TABLE IF EXISTS tse_votos_zona_candidato` em M-066, seguido de rebuild/reload.
- `TRUNCATE` nas funções de refresh de M-053/M-054.
- `DELETE` em migrations 028/029/030 e M-066, todos com `WHERE`; não foi encontrado `DELETE` sem filtro nem `DROP` sem guarda entre os padrões obrigatórios.

### GRANT para `anon`

- Catálogo público: `plan_catalog`.
- Views/tabelas eleitorais públicas: M-026, M-027, M-031, M-035, M-036/039/057, M-038, M-043 e M-071/072.
- Não foi encontrado GRANT explícito para `anon` nas tabelas de pagamento/campanha.
- Views eleitorais agregadoras de M-026 são plain views sobre tabelas grandes e ficam disponíveis sem autenticação.

## 5. Pagamentos e acesso

- Asaas: `create-checkout` e `payment-webhook`.
- Persistência: `payment_customers`, `payment_orders`, `payment_webhook_events`, `payment_entitlements` (M-016); catálogo/limites em M-017.
- Webhook: secret obrigatório; consulta de replay somente para evento já `processed=true`.
- Não existe UNIQUE em `(provider, provider_event_id)` nem UNIQUE em `payment_entitlements.order_id`.
- A criação de acesso não é transacional; erros de update de pedido e insert de entitlement não são checados.
- A chave clara existe somente em memória; a tabela recebe `code_hash`.
- Ativação: `ativar-acesso` reserva a chave, cria usuário, membership e `account_plans` a partir do entitlement.
- Script manual: `app/scripts/emitir-acesso-starter.py`; usa `plan_code=radar_starter_full`, ausente do CHECK versionado de `account_plans`.

## 6. IA e integrações externas

- Gemini: 13 Edge Functions contêm URL `generateContent` direta; nenhuma usa `_shared/gemini.ts`.
- Google News RSS: `varrer-noticias`, `monitor-reputation` e scripts de pipeline.
- Firecrawl: `app/scripts/coletar_noticias_firecrawl.py`; não é usado pelas Edge Functions verificadas.
- Asaas: API v3, default sandbox em `create-checkout`; URL configurável por `ASAAS_API_URL`.
- Resend: `_shared/payment-email.ts`.
- Mapas: Leaflet/OSM no frontend; CSS adicional via `unpkg.com` em `/mapa` e `/espectro`.
- Vercel: `vercel.json`, `.vercelignore`, links locais em `.vercel/` e `app/.vercel/`; deploy manual.
- Supabase/PostGIS: `app/supabase/config.toml`, migrations e production installers.

## 7. Testes e verificações

- `npx --no-install tsc --noEmit` em `app/`: PASS, exit 0, 27,1s.
- `app/tests/test_emitir_acesso_starter.py`: 3 testes PASS com `py -B`; são unitários e não cobrem o CHECK real de `account_plans`.
- `app/tests/cvp.test.ts`: 3 casos; execução direta por `node --test` falha em resolução ESM do import sem extensão.
- Runner `app/scripts/run-cvp-tests.mjs`: empacota com esbuild em diretório temporário; não executado porque criaria/removeria arquivos fora dos três relatórios autorizados.
- `app/scripts/verify-real-data-guards.mjs`: executado, FAIL; ainda exige tokens em `useCampanha.ts`, embora a lógica tenha migrado para `CampaignProvider.tsx`.
- `audit-data-reality.mjs`, `teste-pipeline.mjs` e `teste-pipeline-v2.mjs`: não executados; leem env/segredos, chamam rede/banco e, nos pipelines, escrevem dados.
- Contagens estáticas: 419 linhas com `any`, 0 supressões `@ts-ignore/@ts-expect-error`, 91 linhas de `console.log/warn/error` em `src` + functions.

## 8. Dependências resolvidas no lockfile

Produção: `@supabase/supabase-js@2.108.1`, `@tanstack/react-router@1.170.15`, `@tanstack/react-start@1.168.25`, `clsx@2.1.1`, `date-fns@4.4.0`, `driver.js@1.5.0`, `leaflet@1.9.4`, `leaflet.markercluster@1.5.3`, `lucide-react@0.475.0`, `react@19.2.7`, `react-dom@19.2.7`, `tailwind-merge@3.6.0`, `vinxi@0.5.11`, `xlsx@0.18.5`.

Desenvolvimento: `@tailwindcss/vite@4.3.0`, `@types/leaflet@1.9.21`, `@types/leaflet.markercluster@1.5.6`, `@types/react@19.2.17`, `@types/react-dom@19.2.3`, `autoprefixer@10.5.0`, `postcss@8.5.15`, `tailwindcss@4.3.0`, `typescript@5.9.3`, `vite-tsconfig-paths@5.1.4`.

CVEs/desatualização: não verificados offline; nenhuma conclusão de vulnerabilidade de dependência foi feita.

## 9. Infraestrutura e deploy

- `vercel.json`: build `cd app && npm run build`, output `app/dist`, SPA rewrite.
- `PUBLICAR_RADAR.ps1`: muda para `app/`, roda build e `npx vercel --prod --force --yes`; isso é uma segunda convenção de raiz.
- `.vercel/project.json` existe tanto na raiz quanto em `app/.vercel/`; config remota não verificada.
- `app/scripts/deploy-edge-functions.ps1`: lista 15 das 21 functions e declara “todas” publicadas.
- `app/scripts/verify-edge-functions.ps1`: verifica 13 functions por OPTIONS; omite inclusive `create-checkout` e `payment-webhook`.
- `.githooks/pre-commit`: bloqueia `.env`, chaves e padrões de segredo no staged diff, mas pode ser ignorado com `--no-verify` e não substitui CI.
- Sem CI/CD versionado; deploy de frontend e functions é manual.

## 10. Variáveis identificadas no código (nomes somente)

`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_AI_BACKEND_URL`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SB_SECRET_KEY`, `GEMINI_API_KEY`, `ASAAS_API_URL`, `ASAAS_API_KEY`, `ASAAS_WEBHOOK_SECRET`, `PAYMENT_WEBHOOK_SECRET`, `PAYMENT_SUCCESS_URL`, `PAYMENT_SUPPORT_EMAIL`, `PAYMENT_FROM_EMAIL`, `RESEND_API_KEY`, `FIRECRAWL_API_KEY`, `RADAR_DB_URL`.

Nenhum valor de `.env*`, `radar_secrets.py` ou `env.production.radar` foi lido.
