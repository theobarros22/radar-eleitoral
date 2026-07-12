# PLANO DE EXECUÇÃO — Radar Eleitoral: Motor de Inteligência de Campanha

> **Para agentes executores.** Este documento é autocontido: cada tarefa tem objetivo,
> arquivos, passos, critérios de aceite (DoD) e validação. Execute na ordem das fases;
> dentro de uma fase, tarefas sem dependência declarada podem rodar em paralelo.
> Arquiteto/orquestrador: Claude (sessão de 07/07/2026). Dono do produto: Theo Barros.

---

## 0. VISÃO

O Radar Eleitoral deve responder às perguntas que decidem uma campanha 2026:

1. **"Onde estão meus votos e meus eleitores?"** → Motor Territorial (IOC/IAT por zona, mapa)
2. **"Que posicionamento tomar? Que estratégia vence aqui?"** → Diretor IA (perguntas complexas em linguagem natural, respostas auditáveis)
3. **"Como gastar a verba de tráfego pago?"** → CVP + brief de mídia + Ad Library dos concorrentes
4. **"Como fazer a mensagem chegar (internet + rua)?"** → Narrativa por território + Planejador de Rua

### Princípios INEGOCIÁVEIS (violar = reprovar o PR)

- **P1 — Determinismo:** todo número vem de SQL/código determinístico. O LLM **nunca** cria município, número, ranking ou justificativa quantitativa. LLM só classifica intenção e narra resultados que recebeu prontos.
- **P2 — Honestidade:** dimensão sem fonte conectada = `null` declarado + limitação explícita na resposta. **Nunca** zero, mock ou fallback inventado (esse era o defeito do v0 — ver `loadFallbackScores` em `calcular-scores/index.ts`, que inventa números; NÃO repetir).
- **P3 — Confiança:** todo score carrega `confianca` 0-100 composta. Confiança < 40 não gera recomendação automática forte.
- **P4 — Compliance:** só dados públicos e agregados (LGPD + Res. TSE 23.610). Proibido inferência individual, microtargeting de pessoas, religião/raça/saúde/orientação. Segmentação de anúncio político na Meta = só geografia + demografia agregada.
- **P5 — Segurança:** credencial nunca em código. Query sempre parametrizada. RLS em toda tabela nova. Edge function nova sempre valida auth + consome `usage` (`_shared/usage.ts`).
- **P6 — Versionamento de modelo:** pesos são hipótese em `modelos_score.pesos_json` até o backtest validar. v1 roda em shadow; só vira `active` superando baseline (`docs/BACKTEST_PLAN.md`).

### Documentos de referência obrigatórios (ler antes de executar)

| Doc | Conteúdo |
|---|---|
| `docs/MODEL_V1_SPEC.md` | Especificação matemática de IOC/IAT/CVP, confiança, suavização |
| `docs/DIRETOR_IA_TERRITORIAL_ARCHITECTURE.md` | Pipeline pergunta→resposta do Diretor IA |
| `docs/BACKTEST_PLAN.md` | Protocolo de validação de modelo |
| `app/scripts/data/README.md` | Pipeline de dados TSE |
| `CLAUDE.md` (raiz do app, se existir) + `.gitignore` | Convenções |

### Estado atual (o que JÁ EXISTE — não refazer)

- Dados TSE no banco (RJ/SP/MG, 2022+2024): `tse_votacao_secao` (com `cd_cargo`/`status_cargo`), `tse_locais_votacao` (PostGIS), `tse_perfil_eleitorado`, `tse_candidatos`, `tse_prestacao_contas`.
- Views: `vw_potencial_eleitoral`, `vw_ranking_territorial`, `vw_perfil_demografico_zona`, `vw_resumo_municipal`, `vw_diretor_territorial_eleitoral` (036), `tse_resumo_municipio_cargo` (042).
- Infra de modelo: `modelos_score`, `score_execucoes`, `score_snapshots`, `score_evidencias` (031), tabelas de backtest (032).
- **Criado em 07/07 (AINDA NÃO APLICADO NO BANCO / NÃO COMMITADO):**
  - `app/scripts/data/` — db.py, importar_tse.py, golden_queries.py, sync_news.py, dump_backup.py, backtest_v1.py, README, .env.example
  - `app/supabase/migrations/045_unificar_vollare_noticias.sql`
  - `app/supabase/migrations/046_motor_territorial_v1.sql`
  - `app/supabase/functions/calcular-scores-v1/index.ts`
- App: 30 rotas TanStack Start; edge functions com Gemini (`ai-gateway`, `gerar-estrategia-midia` com cache+usage), `varrer-noticias`, `radar-command-router`.
- Projeto Supabase: `oshiovjmopuyrxzborli` (região sa-east-1).

### Convenções para TODO agente executor

- Branch por fase: `fase-N-<slug>`; PR para `main`; commit descritivo em pt-BR.
- Migrations: numeração sequencial (próxima livre: **047**). Sempre `IF NOT EXISTS`/idempotente. RLS + GRANT no fim.
- Edge functions: copiar o esqueleto de auth de `calcular-scores-v1/index.ts` (userClient p/ RLS + adminClient p/ dados TSE; `consumeUsage` sempre).
- Frontend: TanStack Start + Tailwind 4 + Leaflet (`~/lib/leaflet-global` para plugins). Sem lib nova sem justificar no PR.
- Validação mínima de PR: `npx tsc --noEmit` limpo + build ok + evidência de execução real (query/screenshot/log).
- Python: scripts em `app/scripts/data/`, conexão só via `db.py`, queries parametrizadas.

---

## FASE 0 — FUNDAÇÃO E SEGURANÇA (bloqueia tudo; ~1 sessão)

### T0.1 — Rotacionar senha do Postgres ⚠️ HUMANO (Theo)
A senha atual está exposta em dezenas de scripts locais. Dashboard Supabase → projeto `oshiovjmopuyrxzborli` → Settings → Database → Reset database password. Colocar a nova connection string em `app/scripts/data/.env` (`DATABASE_URL=...`; o `.gitignore` já cobre). **DoD:** senha antiga inválida; `python app/scripts/data/golden_queries.py --uf RJ` conecta com a nova.

### T0.2 — Limpar scripts legados da raiz
Deletar da raiz do repo (todos untracked, todos com a senha antiga hardcoded; o conteúdo útil já foi preservado em `app/scripts/data/`):
`check_*.py` (16 arquivos), `test_mv.py`, `test_schema.py`, `test_supa.py`, `test_view.py`, `peek_zip.py`, `peek_zip2.py`, `fix_p1_mg.py`, `fix_p1_sp.py`, `fix_p1_sp_fast.py`, `run_vollare_migration.py`, `golden_queries.py`, `golden_queries_rj.py`, `importar_fast.py`, `importar_mem_safe.py`, `validate_p1.py`, `dump_supabase_psycopg2.py`, `VOLLARE_MIGRATION.sql`, `app/scripts/sync_news.py` (substituído pelo de `data/`).
**DoD:** `grep -r "postgresql://" --include="*.py" --include="*.sql" .` (fora de node_modules) retorna vazio; `git status` sem os arquivos.

### T0.3 — Aplicar migrations 045 e 046
Via MCP Supabase (`apply_migration`) ou SQL Editor, nesta ordem: 045 → 046. A 045 dropa as tabelas do experimento Vollare depois de migrar as notícias para `noticias_monitoramento`. A 046 cria as MVs do motor v1 (exige `cd_cargo`/`status_cargo` populados — se `SELECT count(*) FROM tse_votacao_secao WHERE status_cargo='validado'` = 0, PARAR e reportar; a dimensão de cargo precisa ser populada antes, ver migration 035).
**DoD:** `SELECT * FROM fn_territorio_v1_zonas('RJ', 2022, 6, ARRAY['MDB','PSD'], 1000) LIMIT 5` retorna linhas com `ioc` e `confianca` não nulos; `modelos_score` tem linha `territorial_v1`.

### T0.4 — Deploy da edge function calcular-scores-v1
`supabase functions deploy calcular-scores-v1` (ou MCP `deploy_edge_function`). Testar com uma campanha real: POST com `{campanha_id, sg_uf:'SP'}` → deve gravar `score_execucoes` (status success) e `score_snapshots`.
**DoD:** snapshots no banco com `componentes_json` preenchido e `evidencias_json.limitacoes` declarando dimensões ausentes.

### T0.5 — Commit e PR da Fase 0
Commitar `app/scripts/data/`, migrations 045/046, edge function nova. PR `fase-0-fundacao` → main.
**DoD:** CI/build verde; PR mergeado.

---

## FASE 1 — MOTOR TERRITORIAL COMPLETO (a resposta a "onde estão os votos")

### T1.1 — Backtest do v1 (gate da fase)
Rodar `python app/scripts/data/backtest_v1.py --uf RJ` (e SP, MG). Gravar resultados em `docs/BACKTEST_V1_RESULTS.md`: Spearman IOC×share futuro, IOC×volume futuro, correlação cruzada (aceite: |r| < 0.7). Se reprovar, ajustar `prior_m`/fórmula na 046 (nova migration 047) e repetir — **não** seguir para UI com modelo colapsado.
**DoD:** doc com métricas das 3 UFs + parecer aprovado/reprovado por UF.

### T1.2 — Camadas do motor v1 no mapa tático
Arquivo: `app/src/routes/mapa/index.tsx` (grande — extrair componentes novos para `app/src/components/mapa/`).
- Nova camada "Motor v1" com seletor: IOC | IAT | Confiança | Share do bloco.
- Fonte: `score_snapshots` do modelo `territorial_v1` mais recente da campanha ativa (query via supabase client; `componentes_json.lat_centro/lon_centro` para posicionar círculos por zona; cor = quintil do score; raio = eleitorado).
- Clique na zona → painel lateral com: score + barra de confiança + `componentes_json` legível (pool, share suavizado, HHI) + `evidencias_json.limitacoes` sempre visíveis.
- Estado vazio honesto: sem snapshot → CTA "Calcular scores v1" que chama a edge function; **nunca** renderizar dado fake.
**DoD:** preview no navegador com camada renderizando dados reais de SP; clique mostra evidências; tsc limpo.

### T1.3 — Comparador v0 × v1 na War Room
Arquivo: `app/src/routes/warroom/index.tsx`.
Tabela top-20 territórios: colunas [município/zona, score v0 (`scores_territoriais`), score v1 (`score_snapshots`), Δ ranking, confiança v1]. Filtro por UF. Objetivo: Theo decidir promoção do v1 para `active` com evidência.
**DoD:** tela funcional com dados reais; divergências de ranking visíveis.

### T1.4 — Diretor IA territorial (perguntas complexas → respostas auditáveis)
**Esta é a feature-exemplo do produto** ("que posicionamento tomar?", "onde trabalhar na rua e na internet?"). Implementar o pipeline da `DIRETOR_IA_TERRITORIAL_ARCHITECTURE.md` na edge function `radar-command-router` (reescrever) + rota `copilot`:

1. **Classificador de intenção** (LLM via `ai-gateway`): pergunta → JSON `{primary_intent, secondary_intents, geography:{uf, granularity}, needs_*}` validado com Zod (intents da spec §1). JSON inválido → resposta honesta "não interpretei", **nunca** seguir silencioso.
2. **DataCoverageService** (determinístico, TS): por dimensão (eleitoral, demográfica, temática, digital, mídia_paga, operacional, notícias) retorna `{status: available|partial|not_connected, coverage, updated_at}`. Fontes: contagens reais nas tabelas (`score_snapshots`, `noticias_monitoramento`, `mv_base_zona_cargo`...). TSE **nunca** conta como cobertura digital.
3. **Data Planner** (determinístico): dimensões requeridas × disponíveis → `answer_mode: full | partial_with_limitations | refuse`.
4. **StrategyService** (determinístico): consulta `score_snapshots` v1 + `tse_resumo_municipio_cargo` + `noticias_monitoramento`; monta o contrato por território da spec §5 (campo ausente = `null` + motivo). Dois rankings: volume (pool) e share (afinidade).
5. **Narrador** (LLM): recebe SÓ o resultado estruturado + regras ("não crie municípios/números; diferencie fato/estimativa/limitação") → texto em blocos.
6. **Cache auditável**: tabelas `diretor_ia_queries/responses` (criar migration 047 se não existirem — verificar 037_diretor_ia_audit.sql primeiro).
7. **UI (`copilot`)**: renderizar blocos estruturados (eleitoral / rua / digital-pendente) + chips de limitação + fontes. Sem JSON cru.
**DoD:** pergunta real "Onde a campanha deve concentrar rua e tráfego pago em SP?" retorna: ranking de municípios com números do banco, seção de rua, seção digital declarando "dimensão digital não conectada", fontes citadas. Zero número inventado (auditar 3 respostas contra SQL manual).

### T1.5 — Dimensão temática do IAT
Ligar `noticias_monitoramento` (temas classificados via `varrer-noticias`/`ai-gateway`) ao motor: função SQL `fn_aderencia_tematica_zonas(uf, temas_candidato TEXT[])` = share de notícias dos municípios da zona que intersectam os temas do candidato (`candidato_perfil.temas_principais`), percentilizada. Atualizar `calcular-scores-v1` para preencher `dims.tematica` quando houver ≥ N notícias classificadas no município (senão `null`, como hoje).
**DoD:** snapshots de municípios com notícias têm `iat_dims.tematica` ≠ null; sem notícias → null.

---

## FASE 2 — INTELIGÊNCIA DE TRÁFEGO PAGO

### T2.1 — Coletor Meta Ad Library (concorrência de anúncios)
- Nova migration `ads_biblioteca`: `(id, page_id, page_name, ad_id UNIQUE, sg_uf, municipios TEXT[], snapshot_url, criativo_texto, data_inicio, data_fim, gasto_min, gasto_max, impressoes_min, impressoes_max, moeda, coletado_at)` + RLS leitura autenticada.
- Edge function `coletar-ad-library`: consome a **Meta Ad Library API** (grátis; endpoint `https://graph.facebook.com/v21.0/ads_archive`, requer `META_AD_LIBRARY_TOKEN` — Theo cria em developers.facebook.com com verificação de identidade; `ad_type=POLITICAL_AND_ISSUE_ADS`, `ad_reached_countries=['BR']`, `search_terms` = nomes dos concorrentes cadastrados na campanha). Upsert por `ad_id`. Agendar via pg_cron diário (extensão já instalada).
- Cadastro de concorrentes: reusar tabela de concorrentes existente se houver (verificar rota `concorrencia`); senão criar `campanha_concorrentes (campanha_id, nome, page_id?)`.
**DoD:** tabela populada com anúncios políticos reais de ≥1 concorrente; job agendado; token via env (nunca em código).

### T2.2 — Tela "Radar de Gastos" na rota concorrencia
Por concorrente: total estimado gasto (somatório min–max), nº de anúncios ativos, tempo médio no ar, criativos recentes (link para snapshot da Meta), série temporal semanal. Filtro por UF/município. Declarar que valores são faixas estimadas da Meta (P2).
**DoD:** tela com dados reais coletados por T2.1.

### T2.3 — Simulador CVP (orçamento → custo por voto projetado)
Rota `simulador` (existente). Implementar spec §CVP:
- Input: orçamento, UF, cargo, lista de municípios-alvo (default: top IOC do v1).
- Cálculo determinístico em TS puro (`app/src/lib/cvp.ts` + testes): `impressões = orçamento/cpm×1000; alcance = impressões×fator_freq; apoio = alcance×engaj×afinidade×conversão; cvp = orçamento/apoio` — três cenários (central/otimista/conservador) com parâmetros em constante versionada `CVP_PARAMS_HIPOTESE` (documentar que são hipótese; sem CPM real → badge "estimativa de baixa confiança", P3).
- Output: tabela de alocação por município (proporcional a IOC×eleitorado), CVP por cenário, votos projetados com intervalo.
**DoD:** tela funcional; `cvp.ts` com testes unitários dos 3 cenários; nenhuma promessa determinística na copy (é projeção).

### T2.4 — Gerador de brief de mídia executável
Estender `gerar-estrategia-midia` (edge function existente): para um território top-IOC, gerar brief pronto para o Meta Ads Manager:
- **Geografia:** raios de 2-5km sobre os locais de votação de maior pool da zona (`tse_locais_votacao.geo`; query PostGIS `ST_ClusterKMeans` ou top-N por seções).
- **Público:** SÓ demografia agregada permitida para political ads (idade, gênero) derivada do perfil TSE dominante da zona — o prompt do Gemini recebe os dados prontos e redige o brief (P1: o LLM não escolhe números).
- **Mensagem:** dores locais = top notícias do município por relevância.
- Saída estruturada: JSON `{geografia:[{lat,lon,raio_km,justificativa}], publico:{...}, mensagens:[...], verba_sugerida, compliance_checklist:[...]}` + render na rota `diretor-midia` com botão copiar.
**DoD:** brief gerado para 1 município real com coordenadas reais; checklist de compliance (P4) presente em toda saída.

### T2.5 — Google Trends regional
Script `app/scripts/data/sync_trends.py` (pytrends): interesse por termos das bandeiras do candidato por região metropolitana/estado → tabela `tendencias_busca (termo, sg_uf, regiao, semana, interesse)`. Alimenta `inteligencia_territorial` e o Diretor IA (dimensão temática, timing de pautas).
**DoD:** série de ≥8 semanas para os temas de 1 campanha real.

---

## FASE 3 — MENSAGEM E RUA

### T3.1 — Planejador de Rua
Rota `execucao`. Gerar agenda semanal por território:
- Ranking de bairros/zonas por `score_prioridade` v1 × confiança.
- Pontos âncora: locais de votação de maior pool na zona (PostGIS, com endereço real de `ds_endereco`).
- Pauta por parada: top dores do município (`noticias_monitoramento` por relevância/sentimento).
- Saída: roteiro dia-a-dia (mapa Leaflet com rota + lista) exportável (impressão/PDF via print CSS).
- Botão "gerar roteiro" chama edge function nova `gerar-roteiro-rua` (determinística na seleção; LLM só redige o "o que falar", recebendo dados prontos — P1).
**DoD:** roteiro real para Indaiatuba/SP (dados seed existem, migration 030) com ≥3 paradas georreferenciadas e pauta por parada.

### T3.2 — Narrativa por território
Ligar `generate-narrative` (existente) ao motor: input = `{zona: componentes_json do snapshot, dores: notícias do município, dna: candidato_perfil}` → narrativa com marcação `[FATO]`/`[ESTIMATIVA]`/`[HIPÓTESE]` em cada afirmação. Render na rota `narrativas` com as marcações visíveis.
**DoD:** narrativa gerada para 2 zonas distintas com marcações; números citados conferem com o snapshot (auditar).

### T3.3 — Ingestão contínua de notícias (cron)
Portar `app/scripts/data/sync_news.py` para edge function `sync-news` agendada (pg_cron a cada 6h, padrão da `varrer-noticias`):
- Google News RSS por `nome_candidato`+UF e pelos top-10 municípios prioritários da campanha (query = "nome do município" + tema).
- Classificação tema/sentimento via `ai-gateway` (batch, respeitando usage limits).
- Dedup 2 níveis: URL (constraint) + semântico (embedding `text-embedding-004` → pgvector cosine > 0.92 = duplicata; coluna criada na 045).
**DoD:** cron ativo; tabela crescendo; duplicatas semânticas marcadas; custo de IA dentro do usage limit.

---

## FASE 4 — COBERTURA E ESCALA

### T4.1 — Painel "Fontes Conectadas"
Componente global (config ou dashboard) consumindo o DataCoverageService (T1.4-2): status por dimensão com ✅/⏳/❌, cobertura % e data. Transparência como feature de venda.
**DoD:** painel reflete o estado real (conferir com contagens SQL).

### T4.2 — Expansão nacional TSE
Rodar `importar_tse.py` para as 24 UFs restantes (2022+2024), **uma UF por vez**, com `golden_queries.py --uf XX --refresh-mvs` como gate após cada uma. Popular dimensão de cargo (mesmo processo da migration 035/D1). Reportar tabela de status por UF em `docs/IMPORT_NACIONAL_STATUS.md`.
**DoD:** 27 UFs com golden queries verdes; MVs atualizadas; doc de status completo.

### T4.3 — Conexão de contas reais (premium)
Meta Marketing API / Instagram Graph com token do cliente: audiência/alcance/engajamento por cidade → tabela `audiencia_digital_municipio` → preenche `dims.digital` do IAT e habilita os quadrantes digital×eleitoral do Diretor IA (spec §8 — só renderizar com AMBOS os eixos disponíveis). Fluxo OAuth no app (rota `config`), tokens criptografados no banco (nunca no cliente).
**DoD:** 1 conta conectada end-to-end; quadrantes aparecem só para campanhas com dado digital; demais continuam com limitação declarada.

---

## ORDEM DE EXECUÇÃO E PARALELISMO

```
F0: T0.1 (humano) ─┬─ T0.2 ─ T0.5
                   └─ T0.3 ─ T0.4 ─┐
F1: T1.1 (gate) ─ T1.2 ─ T1.3      │
    T1.4 (Diretor IA) ← depende de T0.3/T0.4
    T1.5 ← depende de T3.3 parcialmente (pode usar notícias já existentes)
F2: T2.1 ─ T2.2 | T2.3 | T2.4 ← depende de T1.1 aprovado | T2.5 independente
F3: T3.1, T3.2 ← dependem de F1 | T3.3 independente (pode adiantar)
F4: T4.1 ← T1.4-2 | T4.2 independente (rodar em background) | T4.3 por último
```

## RISCOS CONHECIDOS

1. **Dimensão de cargo não populada** (`status_cargo`) em alguma UF → 046/motor v1 retornam vazio. Mitigação: checagem explícita no T0.3; reimportar com o processo D1.
2. **Backtest 2022→2024 compara cargos diferentes** (federal vs municipal) — limitação documentada; não usar como única evidência para promover o v1.
3. **Token da Meta Ad Library** exige verificação de identidade do Theo (dias). Iniciar T2.1 pelo cadastro do token o quanto antes.
4. **Classificador do modo auto instável** nesta máquina (07/07): se Bash/MCP falharem com erro de "deepseek unavailable", aguardar e repetir; escritas de arquivo funcionam.
5. **`mapa/index.tsx` tem 1500+ linhas** — qualquer trabalho nele deve extrair componentes, não crescer o arquivo (regra: arquivos < 800 linhas).

## O QUE NÃO FAZER (decisões já tomadas)

- Não recriar tabelas Vollare (unificadas pela 045).
- Não usar `loadFallbackScores`/dados sintéticos em NENHUMA tela (P2).
- Não importar Brasil inteiro antes do gate T1.1 (decisão do Theo: validar com RJ/SP/MG).
- Não conectar contas de cliente (Meta/Instagram) antes da F4 (decisão: fontes públicas primeiro).
- Não prometer previsão eleitoral na copy — scores são análise estratégica (disclaimer existente em `scores.ts`).


---

## SINCRONIZAÇÃO — 08/07/2026, sessão Claude (Cowork), orquestrador

Consolidando estado real do repo (havia trabalho em paralelo de mais de um agente sem
registro central — este bloco existe pra isso não voltar a acontecer).

**ONDA 0 — progresso real:**
- T0.1 (rotacionar senha Postgres) — **pendente, é do Theo.** Confirmado que a senha
  antiga (`$Malvado$...`) estava em texto puro em ~20 scripts na raiz. Removidos, mas a
  senha em si continua válida até o Theo rotacionar no dashboard Supabase.
- T0.2 (limpar scripts legados) — ✅ feito 08/07. 33 arquivos apagados.
- T0.3 (aplicar migrations 045+046) — **bloqueado até agora por bug, não por falta de
  dado.** `importar_tse.py` nunca extraía `cd_cargo`/`ds_cargo` do CSV do TSE — todo
  import novo caía em `status_cargo='cargo_desconhecido'`. Corrigido (commit
  `0926de1`, já validado: PR/2024 reimportado com 2.215.453 linhas, 100% `validado`).
  RJ (2022+2024) e MG (2024) reimportando em background no momento deste commit.
  Migrations 045/046 só serão aplicadas depois que todos os UF/ano já carregados
  tiverem `status_cargo='validado' > 0`.
- T0.4 (deploy `calcular-scores-v1`) — ainda não feito, depende de T0.3.

**Trabalho de outro agente detectado nesta sessão (não iniciado por mim):**
- Commit `6a963f0` — hardening de auth na edge function `ai-gateway`. Fora da minha
  ação direta; território de segurança/edge function é do Claude Code por regra do
  `DIVISAO_AGENTES.md` — se foi o Antigravity, está fora do escopo dele. Revisar.
- Commit `0615d2e` — atualização de `STATUS_PROJETO.md` e `MODEL_V1_MATHEMATICAL_SPEC.md`.
- WIP não commitado (Antigravity, IDE ativo confirmado no processo): suporte a
  múltiplas campanhas por conta — nova rota `/campanhas`, `CampaignProvider` como
  fonte única da campanha ativa, `useCampanha` delegando pro contexto,
  `criar-campanha` não desativa mais campanhas antigas ao criar uma nova. Diff revisado,
  coerente e não quebra nada que eu tenha visto — **não commitei** porque ainda parece
  em edição ativa (dev server subiu às 12:06). Feature não estava no plano original;
  é escopo novo, provavelmente decisão direta do Theo com o Antigravity.

**Regra a partir de agora:** qualquer agente que tocar `supabase/migrations`,
`supabase/functions` ou credenciais deve registrar aqui antes de aplicar. Front-end
(`src/routes`, `src/components`, exceto `mapa/index.tsx` que é do Antigravity por
tarefa) segue livre por regra de convivência já definida.


**Atualização:** commit `6a963f0` (hardening `ai-gateway`) foi o Theo direto, na sessão Code. Não é violação de divisão de trabalho — resolvido.


---

## META — RJ 100% operacional (definida 08/07/2026 com o Theo)

**Prazo:** 25/07/2026 (F0-F3 completos) + 28/07 (F4.1, painel de transparência).
Buffer de ~3 semanas antes do início da propaganda eleitoral (16/08/2026).

**Definição de "100% operacional":** toda funcionalidade do produto rodando com
dado real de RJ, testável ponta a ponta numa campanha real — não só o motor
territorial.

**Escopo fora dessa meta (de propósito):** F4.2 (expansão nacional, 24 UFs) e
F4.3 (contas reais Meta/Instagram) são pós-RJ, não bloqueiam a meta.

**3 frentes ativas a partir de 08/07:**
- Claude Code (esta sessão / orquestrador): banco, migrations, edge functions,
  segurança, Diretor IA.
- Antigravity: front-end (mapa, war room, painel de fontes, planejador de rua).
- Codex (a partir de ~18h de 08/07): módulos isolados. Primeiras tarefas:
  T2.5 (sync_trends.py, sem dependência) e T2.3 (simulador CVP, depende de T0.4).

**Risco de prazo sinalizado ao Theo:** T2.1 (Ad Library) depende de token da
Meta com verificação de identidade do Theo — pode levar dias e não é
controlável pelos agentes. Ação: Theo iniciar o cadastro em
developers.facebook.com o quanto antes.

**Marcos:**
| Fase | Entrega | Prazo |
|---|---|---|
| F0 | Migrations 045/046 + calcular-scores-v1 no ar | 08/07 |
| F1 | Motor v1 nas telas + Diretor IA territorial | 15/07 |
| F2 | Ad Library + Radar de Gastos + CVP + brief mídia + Trends | 22/07 |
| F3 | Planejador de Rua + Narrativa por território + ingestão contínua | 25/07 |
| F4.1 | Painel Fontes Conectadas | 28/07 |


**Atualização 08/07, tarde:** Codex entrou AGORA (não às 18h, a pedido do Theo
pra acelerar), com escopo dividido pra não ficar bloqueado:
- T2.5 (sync_trends.py) — completa, sem dependência.
- T2.3 — só a lib pura `cvp.ts` + testes agora; integração na rota `simulador`
  fica pra depois de T0.4 (score_snapshots existir).
- T2.1 — só o código (migration proposta + edge function), sem deploy nem
  teste real; fica pra depois que o token Meta Ad Library existir.

Reimport RJ 2022 mostrou 2 checagens seguidas sem avançar em linhas (2,31M
de ~6,8M) mas processo vivo com CPU alta — provável contenção de recursos na
máquina do Theo com 3 frentes rodando ao mesmo tempo. Monitorando.


**INCIDENTE 08/07 ~15:51 — resolvido.** Um agente (provavelmente Antigravity,
rodando T1.2) trocou a branch da pasta raiz `RADAR ELEITORAL` de
`fase-3-map-clustering` pra `fase-1-motor-v1-mapa`. Isso apagou do disco os
arquivos que meu reimport de RJ/MG dependia (`app/scripts/data/*.py`, não
existem nessa branch) e matou o processo sem erro. Nada foi perdido em commit.

**Correção:** passei a trabalhar em worktree isolada
(`.claude/worktrees/claude-code-fase-3`, checkout próprio de
`fase-3-map-clustering`), mesmo padrão que as sessões Claude Code CLI nativas
já usam nesta máquina (ver `.claude/worktrees/busy-chandrasekhar-0026cd`).

**Regra nova de convivência, a partir de agora:** nenhum agente deve trocar a
branch da pasta raiz `C:\Users\Theo Barros\Claude\Projects\RADAR ELEITORAL`
(nem `app\` dentro dela) enquanto outro agente estiver ativo. Cada agente usa
sua própria worktree. Se isso não for possível pro Antigravity, ele deve
avisar antes de trocar de branch na pasta raiz.


---

## SINCRONIZAÇÃO — 12/07/2026, sessão Claude (direção técnica)

- **PEDIDO 04 APROVADO em 10/07** (`CHECKPOINT_04_VALIDACAO_PR_RJ_2022_2024.md`): PR 2022 +
  RJ 2022/2024 íntegros, `status_cargo` 100% validado. **A pré-condição do T0.3 está satisfeita —
  o Motor v1 (045/046 + calcular-scores-v1) está desbloqueado** e volta à fila do Claude
  (CL1-CL4 do novo doc de ciclo).
- **Novo doc de ciclo:** `docs/DIRECAO_2026-07-12_CICLO_RJ.md` — 4 pistas (Codex C1-C4,
  Antigravity A1-A4, Claude CL1-CL5, Theo T1-T4), com dependências e DoD por etapa. Decisão do
  Theo: duas frentes em paralelo (dados RJ + Motor v1).
- **Bug de integração registrado:** o WIP do Antigravity (`usePois.ts`) consulta `osm_pois` por
  nome de município, mas o PEDIDO 06-B define `poi_osm` com `cd_municipio`/`sg_uf`. Contrato
  canônico fixado no doc de ciclo; correção obrigatória antes do commit do WIP (etapa A2).
- **Higiene de git:** branch `t-codex-starter-access-script` (3 commits: script de acesso starter,
  COPY+reconnect na carga pesada, .gitignore/hook anti-segredos) mesclada na main via PR.
- Migrations 045/046 continuam existindo só na branch `fase-3-map-clustering` — aplicação e
  commit são o CL1/CL3 do ciclo.
