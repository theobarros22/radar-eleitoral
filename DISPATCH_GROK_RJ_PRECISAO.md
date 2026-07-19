# DISPATCH GROK - Backend/Dados: precisão das respostas do RJ

Origem: auditoria sênior de 19/07/2026 (pasta `AUDITORIA_SENIOR/`, ver `RISK_REGISTER.md` e `FINAL_AUDIT_REPORT.md`). Orquestração: Claude (arquiteto). Executor: **Grok** (backend + dados). Meta: **Radar Eleitoral 100% operacional e PRECISO para o RJ** (piloto Dep. Federal Beny Balabram). Toda tarefa aqui ataca uma fonte de imprecisão nas respostas do sistema.

## Contexto mínimo do sistema
- Repo: `C:\Users\Theo Barros\Claude\Projects\RADAR ELEITORAL`. Backend = Supabase (Postgres+PostGIS, projeto `oshiovjmopuyrxzborli`), edge functions Deno em `app/supabase/functions/`, migrations em `app/supabase/migrations/`.
- Motor de resposta: `inteligencia-superior` monta um dossiê determinístico (`fn_dossie_candidato`) e manda ao Gemini. A PRECISÃO da resposta depende 100% da qualidade do dossiê e dos scores.

## REGRAS INEGOCIÁVEIS (do CLAUDE.md do projeto)
1. **Nenhuma DDL/migration é aplicada no banco por você.** Você ESCREVE a migration versionada (arquivo em `app/supabase/migrations/`, próximos números a partir de **075**) e PARA. Quem aplica é o Theo, depois de revisar. Nunca rode SQL direto no banco de produção.
2. Nenhum segredo em arquivo commitado.
3. O bloco TSE das artes não é deste repo (isso é outro produto). Ignore.
4. Há 3 arquivos NÃO commitados que são trabalho em andamento do Theo - **não reverta nem edite**: `CLAUDE.md`, `app/supabase/functions/inteligencia-superior/index.ts`, `codex_push_e2e_is.txt`.
5. Após qualquer proposta de DDL, deixe explícito que o Theo deve rodar `get_advisors` no Supabase.
6. Os scores do Beny JÁ foram validados ao vivo. Mudar a fórmula muda recomendação real - sempre entregue um comparativo "antes x depois" para o Theo decidir antes de aplicar.

## Tarefas (ordem de prioridade)

### G1 [CRÍTICO] - Scores usam comparecimento/abstenção SINTÉTICOS rotulados como TSE
Fonte de imprecisão nº1. Hoje o pipeline INVENTA comparecimento=80% e abstenção=20% do eleitorado e alimenta isso em IOC/IAT/risco, enquanto marca a fonte como TSE real.
- Evidência: `app/supabase/migrations/067_fix_eleitores_zona_pre_agregada.sql:103-104` (`total * 0.80` e `* 0.20`); consumo em `app/supabase/functions/calcular-scores/index.ts:171-206`; rótulo enganoso em `calcular-scores/index.ts:240` (`fonte: "tse_votacao_secao"`).
- Também: a pré-agregação de eleitores NÃO filtra `ano_eleicao` - soma eleitorado/votos de anos diferentes no mesmo denominador.
- O que fazer:
  1. Localizar a fonte REAL de comparecimento/abstenção do TSE por zona/seção no RJ (as tabelas de detalhe de votação/eleitorado do TSE têm comparecimento e abstenção por seção - verificar o que já foi importado no schema; procurar em `tse_*`). Se o dado real existir, usar; se NÃO existir para o RJ, REMOVER o componente sintético da fórmula e recalibrar os pesos de IOC/IAT/risco para não depender dele (melhor um score honesto sem esse fator do que um score com número inventado).
  2. Filtrar/assinar tudo por `ano_eleicao` explícito (não somar 2018+2022+2024). Definir com o Theo qual ano-base usar para o RJ 2026 (provavelmente 2022, a última federal).
  3. Corrigir `explicacao.fonte` para refletir a verdade (ex.: `tse_votacao_secao` só quando for; marcar `estimativa` quando houver componente estimado).
- Migration nova (075) reescrevendo a pré-agregação + ajuste no `calcular-scores/index.ts`.
- Entregar ao Theo: tabela comparativa dos scores dos 92 municípios RJ ANTES x DEPOIS, para ele validar contra a realidade do Beny antes de aplicar.
- Aceite: nenhum número sintético alimenta score sem estar marcado como estimativa; denominador de um único ano; recálculo valida nos 92 municípios RJ.

### G2 [ALTO] - `calcular-scores` confia em UF/cargo enviados pelo cliente
Um request pode pedir scores da campanha RJ com `sg_uf=SP` e gravar dado incoerente.
- Evidência: `calcular-scores/index.ts:40` lê `sg_uf`/`cargo` do corpo; deveria derivar da campanha autorizada.
- Fazer: ignorar UF/cargo do body; usar `campanha.sg_uf`/`campanha.cargo`; validar `nr_candidato`. Só código da function (sem DDL).
- Aceite: request com escopo divergente é normalizado ao cadastro ou rejeitado.

### G3 [ALTO] - Cobertura/junção de fontes do dossiê no RJ (dados incompletos = resposta imprecisa)
O dossiê cruza scores × IBGE × POI × notícias. Se a junção falha, o Gemini responde com buraco sem saber.
- Pontos frágeis conhecidos: o join IBGE é por nome de município normalizado via regexp (`fn_dossie_candidato` na migration 046, blocos `nomes`/`municipios_json`) - nomes que não batem perdem dado socioeconômico silenciosamente; `scores_territoriais` marca lacuna se RJ tem <90 municípios (deveria ter 92).
- Fazer: auditar, para a campanha do Beny (`520f0a6e-98e2-4f15-bcd2-f474736bd9eb`), a cobertura REAL de cada fonte nos 92 municípios RJ: quantos têm score, quantos casam com IBGE, quantos têm POI. Onde o casamento por nome falha, trocar por casamento por código IBGE/TSE (há `municipios_correspondencia` no schema - usar). Garantir que `lacunas`/`fontes_usadas` do dossiê reflitam a verdade.
- Entregar: relatório de cobertura por fonte (92 municípios RJ) + correções (migration se for view/RPC, ou script).
- Aceite: os 92 municípios RJ com score e socioeconômico casados; lacunas honestas.

### G4 [ALTO - já preparado] - Vazamento entre campanhas (cross-tenant)
Já existem 2 migrations escritas e revisadas pela auditoria: `073_fix_rls_cross_tenant_rpcs_p0.sql` e `074_fix_security_invoker_views_p0.sql` (+ `AUDITORIA_SENIOR/P0_SMOKE_TESTS.sql`). NÃO reescreva - elas estão prontas para o Theo aplicar (guia em `AUDITORIA_SENIOR/GUIA_APLICAR_073_074.md`).
- Seu trabalho aqui: (a) revisar o SQL delas de forma independente e confirmar/contestar; (b) fechar o que ficou de fora: `performance_redes_sociais` sem RLS (`migration 010`), e varrer TODA tabela com `campanha_id` que não tenha o padrão de policy `*_member` (ver `051_...:90-105` como referência). Escrever migration (076) para as que faltarem.
- Aceite: lista de todas as tabelas com `campanha_id` e status de RLS; migration fechando as abertas.

### G5 [ALTO] - Terminar o fallback Gemini + TOLERÂNCIA ZERO a resposta truncada/vazia
Já foi feito em `varrer-noticias`, `situacao-diaria`, `monitor-reputation` (usam `_shared/gemini.ts` → `callGemini`, com fallback de modelos e concatenação de todos os `parts`). FALTAM as demais que ainda têm `gemini-3.5-flash` hardcoded sem fallback e leem só `parts[0]` (resposta truncada = imprecisa): `classify-risk`, `gerar-briefing`, `gerar-estrategia-midia`, `generate-narrative`, `gerar-narrativa`, `analisar-crise`, `radar-command-router`, `explain-recommendation`. **NÃO toque em `inteligencia-superior` (não commitado).** `ai-gateway` também usa modelo fixo.
- Padrão: importar `callGemini`/`stripJsonFences` de `../_shared/gemini.ts`, trocar o bloco `fetch(...generateContent...)` preservando a config de cada função (temperatura, maxOutputTokens, responseMimeType, systemInstruction), manter o parsing downstream. Rodar `npx tsc --noEmit` em `app/` (deve dar exit 0).
- Detalhe: em `varrer-noticias/index.ts:300` o rótulo `processado_por: "gemini-3.5-flash"` ficou estático - ajustar para refletir que agora há fallback (ou remover o hardcode).
- **REGRA DO THEO - resposta truncada/vazia é PROIBIDA de passar como sucesso.** Além do fallback, endurecer o contrato de saída em TODAS as functions de IA:
  1. Checar `finishReason` do Gemini: se for `MAX_TOKENS` (truncou), NÃO seguir com o texto parcial - retentar com `maxOutputTokens` maior (o helper aceita opts) ou falhar com erro claro. O `callGemini` já loga `finishReason`; promover isso a validação.
  2. Quando a resposta deveria ser JSON (`responseMimeType: application/json`): `JSON.parse` estrito. As "recuperações" silenciosas de JSON truncado (ex.: `varrer-noticias` cortando no último `}` - linhas ~155-165; `situacao-diaria` com regex `/\{[\s\S]*\}/`) passam a registrar em log/campo `degradado: true` e a descartar o lote quando a recuperação alterar o conteúdo - nunca gravar dado meia-boca como se fosse íntegro.
  3. Resposta vazia = erro sempre (o helper já lança em `!text` - garantir que nenhuma function engula esse erro e siga com default silencioso tipo `?? "{}"` ou `?? "[]"`).
- Aceite: nenhuma function (exceto a não commitada) com URL/modelo Gemini hardcoded; nenhuma aceita `finishReason=MAX_TOKENS` como sucesso; nenhuma grava JSON "recuperado" sem marcar degradação; tsc verde.

### G6 [ALTO] - Segurança de ponta a ponta (pedido explícito do Theo)
Fechar a cadeia inteira, mesmo operando solo (as bordas são públicas na internet):
1. **`ai-gateway`** (`app/supabase/functions/ai-gateway/index.ts`): hoje é proxy Gemini aberto pra qualquer JWT válido - sem `auth.getUser`, sem campanha, sem quota, prompt/systemInstruction arbitrários. Adicionar: `auth.getUser` obrigatório, vínculo a campanha com validação RLS, `consumeUsage` (ver `_shared/usage.ts`), limite de tamanho de prompt. Verificar quem consome (`app/src/lib/aiConfig.ts`) para não quebrar o frontend.
2. **`ativar-acesso`** (`index.ts:21-30`): IP do rate limit usa `x-forwarded-for[0]` (spoofável) e ignora `error` da contagem (fail-open). Corrigir: último hop + `cf-connecting-ip`, fail-closed no erro, limite complementar por e-mail.
3. **`payment-webhook`**: idempotência é check-then-insert sem UNIQUE (corrida) e erros de write ignorados. Escrever migration (077) com `UNIQUE (provider, provider_event_id)` em `payment_webhook_events` e `UNIQUE (order_id)` em `payment_entitlements` + checar todo `.error` no código da function.
4. **Chave Gemini na URL** (`?key=`): trocar por header `x-goog-api-key` no `_shared/gemini.ts` (um ponto só - todas as functions migradas herdam).
5. **Varredura final**: nenhuma function com `verify_jwt=false` além de `ativar-acesso`/`payment-webhook` (conferir `config.toml`), e cada uma dessas duas com sua compensação validada (rate limit real / secret fail-closed).
- Aceite: relatório da cadeia completa (borda → function → RLS → banco) com cada elo e sua proteção; migrations escritas (não aplicadas); tsc verde.

## Como reportar
Para cada tarefa: arquivos alterados, migrations criadas (número), evidência do antes/depois, e o que exige o Theo aplicar. NÃO aplique nada no banco. NÃO faça deploy. Segredos nunca em commit.
