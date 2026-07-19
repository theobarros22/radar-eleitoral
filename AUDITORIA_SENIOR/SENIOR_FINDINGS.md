# SENIOR_FINDINGS - Achados do Analista Sênior (Fable 5)

Data: 19/07/2026. Análise independente (Etapa 4), realizada em paralelo e SEM leitura dos achados do Codex. Evidências citadas foram verificadas por leitura direta. Itens marcados [HIPÓTESE] dependem de confirmação técnica do Sol na Etapa 5/6.

---

## SR-001 - Quebra silenciosa de contrato `metas` entre motor IS e frontend (não commitada)
- Categoria: corretude / contrato
- Evidência: `app/supabase/functions/inteligencia-superior/index.ts:204-216` (working tree) define `metas` como OBJETO `{sobrevivencia, provavel, seguranca, pressupostos}` e novo array `cenarios`. O consumidor `app/src/components/candidato/InteligenciaSuperior.tsx:36-41` (`normalizarBlocos`) filtra `Object.entries(...).filter(([, v]) => Array.isArray(v) && v.length > 0)` - objeto `metas` é descartado sem erro; `cenarios` passa mas `stringificarItem` (linhas 44-53) não conhece as chaves `tipo/votos_estimados/pressuposto` e renderiza `JSON.stringify` cru.
- Impacto: no modo "META DE VOTOS" (feature central), a faixa de metas nunca aparece na UI; cenários aparecem como JSON ilegível. Falha silenciosa: sem erro, sem log, o operador só vê resposta incompleta.
- Severidade sugerida: ALTA (se o novo index.ts for deployado sem ajustar o frontend).
- Correção: atualizar `normalizarBlocos`/`stringificarItem` para o novo shape (metas objeto → itens "Sobrevivência: X votos", cenários → "provável: N votos - pressuposto") ANTES do deploy da function; teste de contrato entre function e componente.

## SR-002 - Regra de fallback Gemini existe, utilitário existe, e quase nenhuma function usa
- Categoria: confiabilidade / disciplina de engenharia
- Evidência: `_shared/gemini.ts:13` define `GEMINI_MODELS = ["gemini-3.5-flash","gemini-flash-latest","gemini-2.5-flash"]` com `fetchGeminiWithFallback`. Grep em `app/supabase/functions/`: modelo único hardcoded SEM fallback em `classify-risk`, `ai-gateway`, `gerar-briefing`, `gerar-estrategia-midia`, `inteligencia-superior`, `generate-narrative`, `situacao-diaria`, `varrer-noticias:130`, `monitor-reputation`, `radar-command-router`, `explain-recommendation`. `gerar-narrativa:173-179` e `analisar-crise:207-213` têm cópia INLINE de `fetchGeminiWithFallback` com lista de UM modelo só (fallback de fachada).
- Impacto: a exata classe de falha que já derrubou `varrer-noticias` ("zero notícias", pendência 7 do CLAUDE.md) está latente em ~11 functions: uma depreciação de `gemini-3.5-flash` derruba o produto inteiro de uma vez. A regra do CLAUDE.md ("fallback obrigatório") é violada pelo próprio código novo (`inteligencia-superior` modificado HOJE na working tree ainda usa URL hardcoded, linha 5).
- Severidade sugerida: ALTA (probabilidade média, impacto total, correção barata).
- Correção: migrar as 13 functions para `_shared/gemini.ts`; deletar as cópias inline; teste que falha se alguma function importar URL própria do Gemini.

## SR-003 - `criar-trial` é chamada pelo frontend mas não existe no repo
- Categoria: integridade do versionamento / continuidade
- Evidência: `app/src/routes/index.tsx:316` invoca `supabase.functions.invoke("criar-trial", ...)`. Não existe `app/supabase/functions/criar-trial/` nem entrada em `config.toml`. CLAUDE.md referencia a function como viva (pendência 4, "corrigido v3 17/07").
- Impacto: duas leituras possíveis, ambas ruins: (a) o trial da landing está quebrado em produção; (b) a function existe deployada mas o código-fonte dela NÃO está versionado - correções (como o fix de IP spoofing v3) vivem só no dashboard do Supabase. Perda de código em caso de recriação do projeto; impossibilidade de auditar o que roda.
- Severidade sugerida: ALTA (governança de código de produção).
- Correção: baixar o código deployado (`supabase functions download criar-trial`) para o repo, ou declarar oficialmente a function morta e remover a chamada do frontend.
- [HIPÓTESE a confirmar por Sol: verificar se existe em outro caminho do repo ou em worktree]

## SR-004 - Rate limit de `ativar-acesso` usa `x-forwarded-for[0]` (spoofável)
- Categoria: segurança
- Evidência: `app/supabase/functions/ativar-acesso/index.ts:21` - `req.headers.get("x-forwarded-for")?.split(",")[0]` (primeiro hop, controlado pelo cliente). O CLAUDE.md registra que `criar-trial` teve EXATAMENTE esse padrão corrigido (último hop + `cf-connecting-ip`) - a correção não foi replicada aqui.
- Impacto: o limite de 10 tentativas/15min por IP é contornável trocando o header a cada request. Mitigação existente: chave de acesso tem 48 hex chars aleatórios hasheados (brute force inviável); o risco real é enumeração/abuso do endpoint (verify_jwt=false) e custo de chamadas.
- Severidade sugerida: MÉDIA (defesa em profundidade furada, exploração de baixo valor).
- Correção: mesma técnica aplicada ao criar-trial v3; extrair util compartilhado de IP real.

## SR-005 - Falha no insert de auditoria (`ia_cache`) descarta resposta já paga
- Categoria: corretude / custo
- Evidência: `inteligencia-superior/index.ts:165-173` - após `consumeUsage` (linha 95, quota consumida) e chamada Gemini (paga), um erro no insert de `ia_cache` lança `Falha ao auditar resposta` e o usuário recebe 500 sem a resposta.
- Impacto: usuário perde 1 crédito de `ai_requests` + custo Gemini sem receber nada, sempre que `ia_cache` falhar (tabela cheia, RLS, mudança de schema). Design "auditoria obrigatória" é defensável, mas o custo já incorrido não é devolvido.
- Severidade sugerida: MÉDIA.
- Correção: ou devolver a resposta com flag `auditoria_falhou` + log, ou estornar o uso quando o insert falhar; decisão de produto do Theo (trade-off auditabilidade × experiência).

## SR-006 - Chave Gemini na query string da URL
- Categoria: segurança (higiene)
- Evidência: `inteligencia-superior/index.ts:134` (`${GEMINI_URL}?key=${geminiKey}`), padrão repetido em `varrer-noticias:130`, `monitor-reputation:119`, `gerar-narrativa:179`, `analisar-crise:213`, `_shared/gemini.ts:35`.
- Impacto: chave de API em URL aparece em logs de proxy/APM/erros de rede. O Google aceita header `x-goog-api-key`, que não vaza em log de URL.
- Severidade sugerida: BAIXA-MÉDIA (padrão documentado pelo Google, mas header é estritamente melhor).
- Correção: trocar para header no `_shared/gemini.ts` (um ponto só, após SR-002).

## SR-007 - Gate de qualidade do motor IS (R5, "golden questions") não implementado
- Categoria: regra de negócio / qualidade
- Evidência: `docs/DIRECAO_2026-07-13_MOTOR_CONHECIMENTO_IS.md` exige R5 (10 perguntas douradas verificáveis no banco como gate). Grep por "golden" no repo: só docs e logs de agente; nada em `migrations/` nem `functions/`. R1 (RPC `fn_dossie_candidato`), R2 (dossie_v1 com `lacunas`/`fontes_usadas`), R3 (caps top-30/15) e R4 (`dossie_snapshots` hash+TTL, migration 046) FORAM implementados - verificado no código do IS e migration 046.
- Impacto: o motor responde sem verificação objetiva de qualidade; regressões de dossiê (ex.: fonte que some) só são percebidas por humano.
- Severidade sugerida: MÉDIA (a direção foi 80% cumprida; o gate era justamente a parte anti-regressão).
- Correção: implementar as 10 perguntas como script/function de verificação, rodando pós-mudança de dossiê.

## SR-008 - Ausência total de CI e de suíte de testes executável
- Categoria: continuidade / qualidade
- Evidência: sem `.github/workflows`; `app/package.json` sem scripts `lint`/`typecheck`/`test`; "suíte" real = scripts .mjs ad-hoc + `tests/cvp.test.ts` sem runner; dezenas de `tsc_*.txt` commitados evidenciam typecheck manual.
- Impacto: todo deploy depende de disciplina manual de UMA pessoa; regressões como SR-001 não têm rede de proteção; o repo aceita commit de código que não compila.
- Severidade sugerida: ALTA (estrutural; multiplica a probabilidade de todos os outros riscos).
- Correção mínima viável: 1 workflow GitHub Actions com `tsc --noEmit` + `vitest` (adotar) nos scripts críticos (`parseAiJson`, `scores`, `cvp`, contrato IS↔frontend). Nem exige cobrir tudo: exige existir.

## SR-009 - Deploy manual sem gate + funções de produção possivelmente fora do repo
- Categoria: infraestrutura / governança
- Evidência: deploy Vercel manual da raiz (CLAUDE.md); funções Supabase deployadas via CLI/dashboard sem pipeline; SR-003 sugere pelo menos 1 function só em produção; CLAUDE.md admite "aplicações via execute_sql fora do histórico" para migrations.
- Impacto: o repo NÃO é fonte de verdade completa do que roda em produção (functions e schema). Auditoria e rollback ficam parcialmente cegos.
- Severidade sugerida: ALTA (governança).
- Correção: ritual de reconciliação (supabase functions list + download; diff schema remoto vs migrations) e regra "nada em produção que não esteja na main".

## SR-010 - Migrations: numeração duplicada e gaps institucionalizados
- Categoria: banco / governança
- Evidência: duplicatas 004/007/008/009/031/037, gaps 050/064/065 (listagem do diretório); CLAUDE.md normaliza o drift ("não confiar em checkpoint").
- Impacto: ordem de aplicação ambígua para quem chegar depois; impossibilidade de reproduzir o schema do zero com confiança; risco em disaster recovery.
- Severidade sugerida: MÉDIA-ALTA (não quebra hoje; quebra exatamente no pior dia).
- Correção: congelar numeração legada, adotar timestamp-prefix daqui pra frente, e gerar um baseline schema dump verificado (`supabase db dump`) como marco 000-NOVO.

## SR-011 - Conhecimento operacional pulverizado em ~89 .md de raiz + contradições entre docs
- Categoria: continuidade / documentação
- Evidência: 89 .md na raiz (36+ CHECKPOINT_*, HANDOFF_*, DISPATCH_*), ~56 em docs/; planos que se substituem (PLANO_EXECUCAO_AGENTES 12/07 → ATE_16_08 16/07 → DEFINITIVO_17_07) sem indicador de vigência; CLAUDE.md manda "não confiar em checkpoint sem redatar".
- Impacto: bus factor 1 (Theo). Um sucessor não sabe qual doc vale. A própria auditoria precisou tratar docs como hipótese.
- Severidade sugerida: MÉDIA (crônico, não agudo).
- Correção: um índice `docs/INDICE_VIGENTE.md` com 10 linhas (o que vale hoje) + mover histórico para `docs/arquivo/`. Parte disso é entregue por esta auditoria (TECHNICAL_LEGACY/HANDOVER_GUIDE).

## SR-012 - Superfícies administrativas redundantes (admin/adm/master/command)
- Categoria: UX / superfície de ataque
- Evidência: rotas `admin`, `adm`, `master`, `command` em `app/src/routes/` (admin/master redirecionam pra command, segundo exploração; manter 4 entradas).
- Impacto: cada alias é uma porta a proteger e testar; confunde operador não-técnico.
- Severidade sugerida: BAIXA.
- Correção: manter `/command`, redirecionar os demais com log, remover código morto.

## SR-013 - Lixo de agente/artefatos no repo (inclui `.fuse_hidden` dentro de src/routes)
- Categoria: higiene / risco de build
- Evidência: `app/src/routes/.fuse_hidden0000001000000001` (artefato Linux DENTRO da pasta de roteamento file-based do TanStack - risco de ser tratado como rota ou quebrar build em ambiente que o enxergue); raiz com `_cmd_tmp*.py`, `tmp/`, `_to_delete/`, `__pycache__/`, logs `codex_*.txt`/`tsc_*.txt` commitados; `radar_eleitoral.db` ~1GB no working dir (ignorado, mas presente na cópia).
- Impacto: builds não determinísticos, clones lentos, confusão de sucessores.
- Severidade sugerida: BAIXA-MÉDIA (o .fuse_hidden em routes/ merece verificação imediata).
- Correção: limpeza guiada por lista (respeitando regra do War Thunder no CLAUDE.md - não é limpeza geral de máquina) + entrada no .gitignore para `.fuse_hidden*`.

## SR-014 - Custos de IA com teto por campanha, mas sem teto global nem observabilidade
- Categoria: custos
- Evidência: `consume_campaign_usage` limita por campanha/métrica (`_shared/usage.ts`); crons (`situacao-diaria` 06h15, cobertura 6h, migration 055) e `varrer-noticias` chamam Gemini/Firecrawl recorrentemente; não localizei painel/alerta de custo agregado nem circuit breaker global.
- Impacto: multi-campanha futura multiplica custo linearmente sem alarme; um bug em cron pode queimar quota Gemini silenciosamente (classe de incidente já vivida com varrer-noticias).
- Severidade sugerida: MÉDIA (baixa hoje com 1 campanha; alta ao escalar).
- Correção: tabela de custo diário agregado + alerta simples (e-mail/log) ao passar limiar.

## SR-015 - Agenda regulatória 2026 como risco de prazo
- Categoria: risco futuro / estratégico
- Evidência: produto para eleição 2026 (federal/estadual; piloto Dep. Federal RJ). Marcos: registro de candidaturas ago/2026, período eleitoral com regras de impulsionamento e prestação de contas; CLAUDE.md já registra "aprendizado pós-eleição" travado até apuração.
- Impacto: janela útil do produto é curta e inflexível; pendências ALTAS (SR-001/002/008) precisam fechar ANTES da fase quente da campanha, quando mudar código vira risco.
- Severidade sugerida: MÉDIA (gestão de prazo, não defeito).
- Correção: congelamento de features não essenciais a partir de ago/2026; hardening antes.

---

## Pontos fortes registrados (contrapeso honesto)

1. `ativar-acesso`: desenho de segurança acima da média do repo - chave hasheada (sha256), reserva atômica (`update ... is null`), rollbacks compensatórios em cada falha, senha forte obrigatória.
2. `payment-webhook`: fail-closed na ausência de secret; registro de evento antes do processamento; checagem de replay por `provider_event_id` (robustez da corrida a confirmar pelo Sol).
3. Motor IS: direção técnica de 13/07 (R1-R4) de fato implementada - RPC determinística, snapshot com hash e TTL, caps de amostra, lacunas/fontes computadas fora do LLM. O SYSTEM_PROMPT novo (working tree) é maduro (funil de voto, faixas, anti-falsa-precisão).
4. `.githooks/pre-commit` com detecção de segredos e aviso de migration - raro em projeto desse estágio.
5. Frontend trata o erro real da edge function (unwrap de FunctionsHttpError) em vez da mensagem genérica.

## Solicitações de verificação ao Sol (para Etapa 5/6)

- V1: unique constraint em `payment_webhook_events (provider, provider_event_id)`? Sem ela, a checagem de replay (read-then-insert) tem corrida real. E o fluxo marca `processed=true` onde?
- V2: RLS de `ia_cache` e `tarefas` - o insert do frontend (`tarefas`, InteligenciaSuperior.tsx:222) é restrito por campanha/membro?
- V3: `access_activation_attempts` - onde é feito o INSERT das tentativas? (Se só se registra sucesso, o rate limit não limita nada.)
- V4: `criar-trial` existe em algum caminho do repo/worktrees? (SR-003)
- V5: estado FINAL de `fn_zonas_com_votacao` no repo: a migration 066 escopa `cd_cargo`? Ela é a última definição?
- V6: `radar-command-router` - superfície de comandos aceitos e autorização por comando.
