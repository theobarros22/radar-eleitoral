# CODEX FINDINGS — Inspeção independente

Escopo: dimensões 1, 4, 5, 6, 7, 8, 9 e 10 do `AUDIT_PLAN.md`. Estado do banco de produção não foi consultado; quando aplicável, o achado é explicitamente “estado versionado/inferido de migrations”.

## [SEC-001] Arquivos de produção/segredos estão rastreados e presentes no histórico
- Categoria: segurança
- Descrição: `app/env.production.radar` e `radar_secrets.py` estão rastreados hoje e aparecem no histórico. Por regra da auditoria, seus conteúdos não foram abertos; portanto não é possível afirmar se contêm valores ativos. A presença de um arquivo de ambiente de produção versionado é uma suspeita de exposição que exige escalonamento imediato e verificação autorizada.
- Evidência: `git log --all --oneline -- app/.env app/.env.local app/env.production.radar radar_secrets.py app/scripts/.env` retornou commits `5b24f26`, `d3cdf71`, `88d2a21`; `git log --name-status` mostrou `A/M app/env.production.radar` e `A/M radar_secrets.py`; `git ls-files --stage` confirmou ambos rastreados. Scan case-sensitive dos demais arquivos rastreados não encontrou `sb_secret[_]`, `AIza...`, `sk-...` nem JWT; URLs PostgreSQL encontradas eram interpolação/mascaramento/placeholders.
- Cenário de ocorrência: clone, fork, backup ou acesso ao histórico pode expor valores caso esses arquivos tenham contido credenciais.
- Impacto: comprometimento de banco/APIs/produção conforme o tipo e validade de eventual segredo.
- Probabilidade: desconhecida; conteúdo e validade não puderam ser verificados por regra.
- Severidade sugerida: crítica
- Correção recomendada: fazer inspeção autorizada e redigida do histórico, rotacionar qualquer credencial real, remover o arquivo de ambiente do índice/histórico conforme política e manter apenas exemplos sem valor.
- Teste necessário: scanner de segredos sobre todos os commits, com saída apenas de tipo/local; validação de rotação sem registrar valores.
- Confiança: média; alta para o fato de estarem versionados, baixa para existência/validade de segredo dentro deles.

## [SEC-002] RPCs SECURITY DEFINER contornam isolamento entre campanhas
- Categoria: segurança
- Descrição: `fn_dossie_candidato` executa como owner e usa `current_user` para pular o check de tenant quando o owner é `postgres`/`service_role`. Em função `SECURITY DEFINER`, `current_user` é o dono da função, não o chamador; assim o check tende a nunca rodar. A RPC é concedida a `authenticated`. `fn_decompor_meta` também é `SECURITY DEFINER`, concedida a `authenticated` e não faz check de acesso.
- Evidência: `app/supabase/migrations/046_fn_dossie_candidato_snapshots.sql:43-76,438-440`; `app/supabase/migrations/054_resumo_eleitores_municipio_decompor.sql:34-53`; comando `rg -n 'fn_dossie_candidato|grant execute|security definer' app/supabase/migrations` confirmou que não há redefinição posterior de `fn_dossie_candidato`.
- Cenário de ocorrência: qualquer usuário autenticado que obtenha um UUID de campanha chama `rpc('fn_dossie_candidato', {p_campanha_id: ...})` ou `fn_decompor_meta` diretamente.
- Impacto: leitura cross-tenant de perfil, orçamento, scores, notícias, contexto socioeconômico e decomposição estratégica; criação/refresh de snapshot sob privilégio do owner.
- Probabilidade: alta no estado versionado; exige apenas conta autenticada e UUID alvo.
- Severidade sugerida: crítica
- Correção recomendada: remover o bypass por `current_user`; validar `user_has_campaign_access(p_campanha_id)` incondicionalmente para authenticated, ou separar RPC service-only; revogar EXECUTE de `authenticated` onde a chamada direta não é necessária.
- Teste necessário: com usuário A e campanha B, ambas as RPCs devem negar; service role deve continuar funcional.
- Confiança: alta; falta apenas confirmar owner/grants no banco remoto, que não foi acessado.

## [SEC-003] Views operacionais versionadas podem expor dados cross-tenant
- Categoria: segurança
- Descrição: três views sobre scores, agendas e lideranças são criadas sem `security_invoker=true` e concedidas a `authenticated`. Views comuns executam com privilégios do owner por padrão e podem ignorar RLS das tabelas base. A correção citada no contexto operacional não existe nas migrations versionadas.
- Evidência: `app/supabase/migrations/051_operacao_liderancas_agendas_tarefas_decisoes.sql:130-182`; `rg -n 'security_invoker|vw_territorio_abandonado|vw_eficiencia_agenda|vw_cobertura_lideranca' app/supabase` encontrou `security_invoker` apenas em M-070/M-072, não nessas views.
- Cenário de ocorrência: usuário autenticado consulta diretamente `vw_territorio_abandonado`, `vw_eficiencia_agenda` ou `vw_cobertura_lideranca` sem filtro de campanha.
- Impacto: exposição entre clientes de prioridades territoriais, presença operacional, custos e cobertura de lideranças.
- Probabilidade: alta em instalação criada pela trilha versionada; estado remoto pode conter hardening aplicado fora do Git.
- Severidade sugerida: crítica
- Correção recomendada: versionar `security_invoker=true`, revogar grants desnecessários e adicionar teste cross-tenant; reconciliar migration aplicada fora do repositório.
- Teste necessário: `SET ROLE authenticated`/JWT de usuário A consultando campanha B deve retornar zero linhas.
- Confiança: média; alta para o código versionado, banco de produção não verificado.

## [SEC-004] Rate limit de ativação é falsificável e falha aberto
- Categoria: segurança
- Descrição: `ativar-acesso` usa o primeiro item de `x-forwarded-for`, controlável pelo cliente em cadeias comuns, e ignora o erro da consulta de contagem. Trocar o header ou provocar falha na tabela desativa o limite prático.
- Evidência: `app/supabase/functions/ativar-acesso/index.ts:21-30`; a query desestrutura apenas `{ count }`, sem `error`.
- Cenário de ocorrência: atacante automatiza tentativas de chave variando `x-forwarded-for` ou durante indisponibilidade/erro da tabela de tentativas.
- Impacto: aumento de tentativas de força bruta e ruído operacional; a entropia da chave reduz a chance de acerto, mas não elimina abuso.
- Probabilidade: média.
- Severidade sugerida: média
- Correção recomendada: usar IP do proxy confiável (último hop/`cf-connecting-ip` conforme infraestrutura), validar erro fail-closed e complementar com limite por hash/e-mail.
- Teste necessário: dez requests com XFF forjado devem compartilhar o mesmo bucket real; erro de consulta deve bloquear ou retornar 503.
- Confiança: alta; falta validar headers efetivamente fornecidos pelo gateway remoto.

## [SEC-005] `ai-gateway` é proxy Gemini sem autorização de domínio nem quota
- Categoria: segurança
- Descrição: a function aceita prompt e system instruction arbitrários, não chama `auth.getUser`, não exige campanha e não consome `ai_requests`. `verify_jwt=true` valida token na borda, mas não implementa autorização/limite da aplicação.
- Evidência: `app/supabase/functions/ai-gateway/index.ts:12-50,78`; ausência da function na saída de `rg consumeUsage`; consumidores em `app/src/lib/aiConfig.ts:27-41` usam token de qualquer sessão autenticada.
- Cenário de ocorrência: uma conta válida automatiza prompts de até saída 4096 tokens, fora de qualquer plano/campanha; dependendo da aceitação do anon JWT pelo gateway, a superfície pode ser ainda mais ampla.
- Impacto: abuso de custo Gemini e indisponibilidade por esgotamento de quota.
- Probabilidade: alta para usuário autenticado.
- Severidade sugerida: alta
- Correção recomendada: validar `auth.getUser`, vincular a campanha/autorização, consumir quota atômica, limitar tamanho de prompt e aplicar rate limit.
- Teste necessário: usuário sem plano/campanha e usuário acima da quota devem receber 403/429 sem chamada externa.
- Confiança: alta para ausência de controles no código; aceitação de anon JWT não foi testada.

## [DB-001] Trilha de migrations não reproduz o schema necessário
- Categoria: infra
- Descrição: a sequência versionada tem duplicatas/gaps e depende de objetos criados fora de `migrations/`. M-007 altera tabelas/funções (`campaign_members`, `narratives`, `library_assets`, `audit_logs` etc.) não criadas pelas migrations anteriores. M-018 referencia `campanhas.usuario_id` e `usuarios`, enquanto o schema usado pelo app é `user_id`; uma instalação limpa tende a falhar antes de chegar às migrations posteriores.
- Evidência: duplicatas `004/007/008/009/031/037`, gaps `050/064/065`; `app/supabase/migrations/007_security_hardening.sql:1-30`; criação de `narratives/library_assets` só encontrada em `SUPABASE_SCHEMA_RADAR.sql`; `app/supabase/migrations/018_social_analytics.sql:64-93`; trilha paralela em `app/supabase/production/`.
- Cenário de ocorrência: bootstrap de staging, recuperação de desastre ou novo desenvolvedor executa somente `supabase db reset`/migrations.
- Impacto: instalação interrompida, schema parcial e drift impossível de auditar/reproduzir.
- Probabilidade: alta em instalação limpa.
- Severidade sugerida: alta
- Correção recomendada: criar baseline canônico testável, incorporar objetos de production SQL ao histórico formal e renumerar/manifestar ordem sem ambiguidade.
- Teste necessário: banco vazio deve aplicar todas as migrations em ordem e passar smoke SQL sem scripts paralelos.
- Confiança: alta; execução real foi proibida nesta etapa.

## [DB-002] `performance_redes_sociais` não tem RLS versionado
- Categoria: segurança
- Descrição: tabela com `campanha_id`, alcance, engajamento, demografia e posts é criada sem RLS/policy; hooks do frontend a consultam diretamente. Exposição efetiva depende dos grants/default privileges do banco remoto.
- Evidência: `app/supabase/migrations/010_campanha_redes_sociais.sql:5-18`; `app/src/hooks/useRedesSociais.ts:64-114`; scan global de `ENABLE ROW LEVEL SECURITY` não encontrou a tabela.
- Cenário de ocorrência: role `authenticated` com SELECT obtém dados de outra campanha informando/descobrindo o `campanha_id`.
- Impacto: vazamento de inteligência de marketing e demografia entre clientes.
- Probabilidade: média; grants reais não verificados.
- Severidade sugerida: alta
- Correção recomendada: habilitar e forçar RLS, aplicar policy via membership/role e revogar `anon`.
- Teste necessário: matriz owner/membro/outro usuário/anon para SELECT e escrita.
- Confiança: média; ausência de RLS é certa, acessibilidade remota depende de grants.

## [DB-003] Score final mistura anos e usa comparecimento/abstenção sintéticos
- Categoria: dados
- Descrição: a versão final filtra `cd_cargo`, mas não `ano_eleicao`. A pré-agregação de eleitorado soma todos os anos; votos do mesmo cargo também são somados entre anos. Além disso, a RPC fabrica comparecimento=80% e abstenção=20%, e esses números alimentam IOC/IAT/risco enquanto a explicação marca fonte TSE.
- Evidência: `app/supabase/migrations/067_fix_eleitores_zona_pre_agregada.sql:28-38,67-107`; `app/supabase/migrations/061_resumo_eleitores_zona.sql:10-31`; `app/supabase/functions/calcular-scores/index.ts:166-206,236-247`.
- Cenário de ocorrência: UF com perfil/votação de mais de um ano carregado; candidato cujo número colide entre eleições; qualquer score usa a regra fixa 80/20.
- Impacto: denominadores inflados, votos atribuídos ao número/cargo errado entre anos e scores apresentados como reais com componente sintético.
- Probabilidade: alta para mistura de anos quando há múltiplos anos; colisão específica depende dos dados.
- Severidade sugerida: alta
- Correção recomendada: definir ano eleitoral/histórico explicitamente, incluir ano na assinatura/filtro e usar comparecimento/abstenção reais por eleição ou remover o componente quando ausente.
- Teste necessário: fixture com dois anos e mesmo número/cargo deve provar isolamento; fixture de comparecimento conhecido deve bater com TSE.
- Confiança: alta para a lógica; cobertura/colisões do banco remoto não verificadas.

## [COR-001] `calcular-scores` confia em UF/cargo enviados pelo cliente
- Categoria: corretude
- Descrição: após autorizar a campanha, a function usa `sg_uf` e `cargo` do request na RPC e grava o `sg_uf` fornecido. Não deriva esses campos da campanha autorizada.
- Evidência: `app/supabase/functions/calcular-scores/index.ts:40-47,49-75,107-126`.
- Cenário de ocorrência: bug de frontend ou membro malicioso envia campanha RJ com `sg_uf=SP`/cargo diferente.
- Impacto: sobrescrita/inserção de scores incoerentes dentro da campanha e consumo de quota.
- Probabilidade: média.
- Severidade sugerida: alta
- Correção recomendada: ignorar UF/cargo do corpo e usar exclusivamente `campanha.sg_uf`/`campanha.cargo`; validar `nr_candidato`.
- Teste necessário: request com escopo divergente deve ser rejeitado ou normalizado ao cadastro.
- Confiança: alta.

## [COR-002] Acesso manual Starter aprovado pelo teste não pode virar `account_plan`
- Categoria: integração
- Descrição: o script emite entitlement `radar_starter_full`, mas o CHECK versionado de `account_plans.plan_code` não aceita esse valor. Na ativação, a function copia o plan_code para `account_plans`; o erro leva à exclusão do usuário e liberação da chave. O teste unitário valida justamente o valor incompatível e não cobre a integração.
- Evidência: `app/scripts/emitir-acesso-starter.py:31-42,94-104`; `app/tests/test_emitir_acesso_starter.py:36-56`; `app/supabase/migrations/017_quarterly_plan_catalog.sql:122-137`; `app/supabase/functions/ativar-acesso/index.ts:105-128`; `rg radar_starter_full` não encontrou migration que o adicione.
- Cenário de ocorrência: operador emite chave com o script e cliente tenta ativá-la.
- Impacto: ativação falha após criar e apagar usuário; cliente pago/manual fica sem acesso.
- Probabilidade: alta no schema versionado.
- Severidade sugerida: alta
- Correção recomendada: usar plan_code existente/canônico ou versionar explicitamente o novo plano e limites; adicionar teste de contrato entre script, migration e ativação.
- Teste necessário: integração local com schema real: emitir → ativar → confirmar `account_plans` e entitlement.
- Confiança: alta; banco remoto pode ter constraint divergente não versionada.

## [INT-001] Pagamento pode concluir sem entregar chave recuperável
- Categoria: integração
- Descrição: a chave clara é gerada, somente o hash é persistido e o envio de e-mail pode retornar `skipped` sem erro quando `RESEND_API_KEY` falta. Mesmo assim o evento é marcado processado. Se o Resend lançar após inserts, o retry encontra entitlement existente e encerra sem reenviar; a chave original não pode ser reconstruída.
- Evidência: `app/supabase/functions/payment-webhook/index.ts:131-191`; `app/supabase/functions/_shared/payment-email.ts:55-85`.
- Cenário de ocorrência: Resend ausente/indisponível/rejeita remetente durante webhook pago.
- Impacto: cobrança confirmada e entitlement criado, mas cliente não recebe nem recupera a chave de ativação.
- Probabilidade: alta quando e-mail não está configurado; média em falha transitória.
- Severidade sugerida: alta
- Correção recomendada: outbox transacional e chave recuperável de modo seguro até confirmação do envio, ou link/token de ativação regenerável; não marcar evento concluído sem entrega/estado de atendimento.
- Teste necessário: ausência de API key, 500 do Resend e retry do mesmo evento devem resultar em entrega posterior sem duplicar acesso.
- Confiança: alta.

## [INT-002] Idempotência do webhook tem corrida e operações críticas ignoram erros
- Categoria: integração
- Descrição: replay é “check then insert” sem UNIQUE por event id; entitlement é “check then insert” sem UNIQUE por order. Callbacks concorrentes podem criar duas chaves/entitlements. Update do pedido e insert do entitlement ignoram `.error`, permitindo marcar evento processado em estado parcial.
- Evidência: `app/supabase/functions/payment-webhook/index.ts:66-90,104-161,188-203`; `app/supabase/migrations/016_payment_gateway.sql:48-76,84-88`; busca global não encontrou UNIQUE posterior para `provider_event_id`/`order_id`.
- Cenário de ocorrência: Asaas entrega o mesmo evento simultaneamente ou o banco falha entre passos.
- Impacto: acesso duplicado, pedido com status incorreto, chave sem entitlement ou evento falsamente concluído.
- Probabilidade: média.
- Severidade sugerida: alta
- Correção recomendada: UNIQUE `(provider,provider_event_id)` e `order_id`, RPC/transação atômica, checagem de todo erro e estado de processamento com retry seguro.
- Teste necessário: duas chamadas paralelas idênticas e fault injection em cada write devem terminar com um único entitlement e estado consistente.
- Confiança: alta.

## [INT-003] Helper Gemini canônico está morto; 13 functions permanecem hardcoded
- Categoria: integração
- Descrição: `_shared/gemini.ts` implementa fallback e concatena todos os `parts`, mas nenhuma function o importa. Treze functions chamam `generateContent` diretamente com `gemini-3.5-flash`; algumas “fallbacks” contêm array de um único modelo. `inteligencia-superior` e `situacao-diaria` leem apenas `parts[0]`.
- Evidência: `app/supabase/functions/_shared/gemini.ts:13-76`; `rg -l generateContent` listou 13 functions; `rg -l callGemini|_shared/gemini` não listou consumidores; `inteligencia-superior/index.ts:134-154`; `situacao-diaria/index.ts:117-131`.
- Cenário de ocorrência: modelo indisponível/renomeado, resposta fragmentada em múltiplos parts ou erro transitório.
- Impacto: falha sistêmica de IA, JSON truncado e respostas/blocos perdidos, apesar de existir helper corretivo.
- Probabilidade: alta para ausência de fallback; fragmentação é eventual.
- Severidade sugerida: alta
- Correção recomendada: substituir chamadas diretas pelo helper único e deixar um teste local de parsing/múltiplos parts.
- Teste necessário: primeiro modelo 404 + segundo 200; resposta em dois parts deve ser concatenada e parseada.
- Confiança: alta.

## [INT-004] Frontend descarta o novo bloco `metas` da Inteligência Superior
- Categoria: integração
- Descrição: a working tree mudou `blocos_estruturados.metas` de array para objeto. `normalizarBlocos` só aceita propriedades cujo valor é array, portanto `metas` desaparece da UI. `cenarios` renderiza, mas sem título amigável.
- Evidência: `app/supabase/functions/inteligencia-superior/index.ts:197-217`; diff local mostra a mudança; `app/src/components/candidato/InteligenciaSuperior.tsx:14-41` filtra `Array.isArray(v)`.
- Cenário de ocorrência: resposta válida do Gemini em `meta_votos` com metas de sobrevivência/provável/segurança.
- Impacto: dado estratégico calculado é recebido e silenciosamente ocultado do usuário.
- Probabilidade: alta.
- Severidade sugerida: média
- Correção recomendada: tipar contrato compartilhado e renderizar objeto `metas` explicitamente; incluir `cenarios` nos títulos.
- Teste necessário: fixture com o novo shape deve renderizar os três níveis de meta e cenários.
- Confiança: alta.

## [INT-005] Landing page chama `criar-trial`, ausente do código implantável
- Categoria: integração
- Descrição: o modal de teste gratuito invoca uma Edge Function inexistente no diretório de functions e no config. Pode existir uma function remota órfã, mas não é reproduzível/deployável a partir deste repo.
- Evidência: `app/src/routes/index.tsx:304-323`; `rg criar-trial app` encontrou somente esse consumidor; inventário de `app/supabase/functions/` e `config.toml` não contém a function.
- Cenário de ocorrência: visitante envia o formulário de teste gratuito.
- Impacto: erro “Function not found” ou dependência silenciosa de código remoto não versionado.
- Probabilidade: alta no ambiente reproduzido pelo repo; produção não verificada.
- Severidade sugerida: alta
- Correção recomendada: versionar/configurar a function real ou remover/desabilitar o CTA até existir fluxo suportado.
- Teste necessário: smoke local/deploy preview do formulário sem rede de produção.
- Confiança: alta para ausência no repo; baixa para estado remoto.

## [PERF-001] `ia_cache` não evita nenhuma chamada de IA
- Categoria: desempenho
- Descrição: `inteligencia-superior` só insere depois da chamada Gemini; não lê cache. A chave inclui `crypto.randomUUID()`, impossibilitando hit determinístico. O objeto funciona como auditoria, não cache.
- Evidência: `app/supabase/functions/inteligencia-superior/index.ts:97-175`.
- Cenário de ocorrência: usuário repete mesma pergunta/modo com mesmo dossiê dentro de 6h.
- Impacto: latência/custo Gemini repetidos e crescimento de tabela sem benefício de cache.
- Probabilidade: alta.
- Severidade sugerida: média
- Correção recomendada: renomear para log se essa é a intenção, ou criar chave determinística por campanha/hash/modo/pergunta e ler antes da chamada.
- Teste necessário: duas chamadas idênticas devem produzir uma chamada externa quando cache estiver habilitado.
- Confiança: alta.

## [PERF-002] Views agregadoras pesadas estão expostas a `anon`
- Categoria: desempenho
- Descrição: M-026 concede a `anon` cinco plain views que fazem GROUP BY/window sobre tabelas TSE grandes. LIMIT do PostgREST não impede necessariamente o custo do aggregate subjacente.
- Evidência: `app/supabase/migrations/026_views_cruzamento.sql:10-30,34-66,70-124,128-195`.
- Cenário de ocorrência: chamadas anônimas repetidas às views sem filtros seletivos.
- Impacto: CPU/I/O no Postgres e degradação para usuários legítimos.
- Probabilidade: média; depende de uso/statement timeout/cache.
- Severidade sugerida: média
- Correção recomendada: revogar anon onde não necessário, materializar/agregar previamente e impor filtros/limites de API.
- Teste necessário: EXPLAIN ANALYZE controlado em staging e teste de carga com role anon.
- Confiança: média; sem benchmark/banco remoto.

## [TEST-001] Guardas de regressão estão desatualizadas e não cobrem contratos críticos
- Categoria: testes
- Descrição: `verify-real-data-guards.mjs` falha porque procura tokens em `useCampanha.ts` após a lógica migrar para `CampaignProvider.tsx`. O teste do script Starter passa apesar do plan_code incompatível. CVP depende de runner que cria temporários; execução direta falha por resolução ESM.
- Evidência: execução local: Python 3/3 PASS; guard FAIL por `maybeSingle()`/`setCampanha(null)` ausentes; `node --test tests/cvp.test.ts` falhou `ERR_MODULE_NOT_FOUND`; `run-cvp-tests.mjs:7-30` cria/remove temp.
- Cenário de ocorrência: equipe interpreta guard quebrada como regressão real ou ignora falha constante; contratos DB/function passam sem teste.
- Impacto: baixa confiança de release e regressões de pagamento/dados não detectadas.
- Probabilidade: alta.
- Severidade sugerida: média
- Correção recomendada: atualizar guard para o provider, adicionar testes de contrato para planos/webhook/RPC e runner sem side effects no workspace.
- Teste necessário: comando único offline deve passar em checkout limpo e falhar em mutação deliberada.
- Confiança: alta.

## [INFRA-001] Deploy manual omite functions e não possui gate de CI
- Categoria: infra
- Descrição: script de deploy lista 15 das 21 functions e afirma publicar todas; verificação lista 13 e omite inclusive pagamentos. Há duas convenções Vercel (raiz via `vercel.json` e `app/` via `PUBLICAR_RADAR.ps1`). Nenhum CI valida typecheck/testes/migrations/deploy manifest.
- Evidência: `app/scripts/deploy-edge-functions.ps1:3-32`; `app/scripts/verify-edge-functions.ps1:3-41`; `PUBLICAR_RADAR.ps1:3-27`; `vercel.json`; `git ls-files .github/**` vazio; `.vercel/project.json` existe em raiz e `app/`.
- Cenário de ocorrência: operador usa script “todas” após alterar uma function omitida ou executa Vercel a partir da raiz errada.
- Impacto: produção roda bundle antigo/inconsistente e verificações dão falso verde.
- Probabilidade: alta em operação manual.
- Severidade sugerida: alta
- Correção recomendada: manifesto único derivado de `functions/`, verificação simétrica, uma raiz de deploy documentada/testada e CI local/remoto mínimo.
- Teste necessário: comparar automaticamente diretórios reais x config x deploy x verify; dry-run de build/deploy em staging.
- Confiança: alta para scripts; config Vercel remota não verificada.

## [CODE-001] Duas narrativas divergentes são mantidas/deployadas
- Categoria: código
- Descrição: `generate-narrative` e `gerar-narrativa` diferem em 184 inserções/192 remoções. O frontend usa apenas a versão em português, mas deploy/verify mantêm ambas; a versão inglesa escreve em tabelas legadas.
- Evidência: `git diff --no-index --numstat` = `184 192`; consumidores encontrados apenas para `gerar-narrativa`; `app/scripts/deploy-edge-functions.ps1:14-15` inclui ambas.
- Cenário de ocorrência: correção aplicada em uma implementação não chega à outra; endpoint legado continua acessível.
- Impacto: comportamento divergente, custo/superfície extra e manutenção duplicada.
- Probabilidade: alta.
- Severidade sugerida: baixa
- Correção recomendada: confirmar consumidor externo; remover/despublicar a versão morta ou fazer alias único.
- Teste necessário: inventário de chamadas/deploy e smoke do endpoint canônico.
- Confiança: alta para uso no repo; consumidores externos não verificados.

## Reauditoria direcionada

### V2 — RLS e policies de `ia_cache` e `tarefas`
- Conclusão: o insert direto do frontend em `tarefas` é restringido por campanha: a policy `tarefas_member` exige, no `WITH CHECK`, que o usuário seja dono, membro ativo ou admin de plataforma. O botão em `InteligenciaSuperior.tsx` apenas envia `campanha_id`; a decisão é do banco. Já `ia_cache` não tem policy que valide vínculo à campanha: só exige `auth.uid() = user_id`. No fluxo atual de `inteligencia-superior`, a campanha é consultada antes pelo `userClient` e o insert usa o `user_id` autenticado, portanto esse caminho específico fica indiretamente limitado pela RLS de `campanhas`; uma inserção direta em `ia_cache`, se o papel possuir `INSERT`, pode associar o próprio `user_id` a qualquer `campaign_id` existente, pois a policy não testa dono/membro.
- Evidência: `app/supabase/migrations/051_operacao_liderancas_agendas_tarefas_decisoes.sql:90-105` cria RLS e `tarefas_member`, com `USING`/`WITH CHECK` de dono, `campaign_members.ativo` ou `is_platform_admin()`; `app/src/components/candidato/InteligenciaSuperior.tsx:220-231` faz o insert direto. `app/supabase/migrations/040_ia_cache_strategy.sql:3-30` define `campaign_id`, habilita RLS e cria insert policy somente com `auth.uid() = user_id`. `app/supabase/functions/inteligencia-superior/index.ts:57-95,165-172` autentica, consulta `campanhas` via `userClient` e só então grava cache com o usuário autenticado. `app/supabase/migrations/005_rls_policies.sql:7,14-16` é a policy versionada de `campanhas` (dono); `app/supabase/production/01_install_core_security_and_usage.sql:79-90` adiciona leitura para membro ativo fora da trilha de migrations.
- Comando usado: `rg -n ... "ia_cache|tarefas|..." app/supabase app/src ...`; leitura numerada de `040_ia_cache_strategy.sql`, `051_operacao_liderancas_agendas_tarefas_decisoes.sql`, `InteligenciaSuperior.tsx` e `inteligencia-superior/index.ts`; `rg -n -i "create policy.*campanhas|..." app/supabase/migrations app/supabase/production`.
- Confiança: alta para as policies/caminhos versionados; média para o comportamento em produção.
- Limitações: não houve conexão ao banco, inspeção de grants efetivos, nem confirmação de qual script manual de `production/` foi aplicado. O `INSERT` direto em `ia_cache` depende também de privilégio SQL, que M-040 não concede explicitamente.

### V3 — `access_activation_attempts`
- Conclusão: a hipótese de que o rate limit conta sempre zero por ausência de insert é refutada. `ativar-acesso` consulta as tentativas do IP antes da validação e grava uma linha tanto no sucesso quanto no `catch`; o 11º erro de limite também passa pelo `catch` e tenta registrar a falha. Persistem duas fragilidades: erros da consulta de contagem não são examinados (`count ?? 0`) e erros dos inserts são ignorados, podendo falhar aberto quando banco/permissão estiver indisponível.
- Evidência: `app/supabase/functions/ativar-acesso/index.ts:21-30` calcula IP e consulta `access_activation_attempts`; `:137-141` insere `{ ip, email, success: true }`; `:146-150` insere `{ ip, success: false }` no `catch`. `app/supabase/migrations/008_access_gateway.sql:22-38` cria a tabela, índice por IP/tempo, força RLS e revoga acesso direto de `anon`/`authenticated`; o handler usa cliente com service role em `ativar-acesso/index.ts:17-20`.
- Comando usado: `rg -n -F "access_activation_attempts" app ...`; leitura numerada de `ativar-acesso/index.ts:14-155` e `008_access_gateway.sql:22-38`.
- Confiança: alta para a existência e ordem dos inserts no código.
- Limitações: sem banco/telemetria não é possível provar que a tabela existe no ambiente implantado, que os inserts têm êxito, nem medir IPs reais atrás do proxy.

### V6 — `radar-command-router`: comandos, validação e autorização
- Conclusão: a superfície é texto livre, não uma allowlist de comandos HTTP. O router aceita qualquer `message` não vazio, classifica em 12 intenções e escolhe sete executores: `data_quality`; `crisis_strategy`; `reputation_scan`; `news_scan`; `content_strategy`; `territorial_strategy`; ou `general_guidance`. `news_scan` e `reputation_scan` acionam respectivamente `varrer-noticias` e `monitor-reputation`, com efeito de coleta/escrita; os demais montam resposta/auditoria a partir de dados. Não há validação estrutural, limite de tamanho, UUID, role/conteúdo de `conversation`, nem validação rígida do JSON devolvido pelo classificador.
- Autorização por comando: todos passam primeiro por `Authorization`, `auth.getUser()` e `SELECT campanhas WHERE id = campaign_id` com o `userClient`; se a RLS negar a campanha, a function retorna 403 antes de consumo, classificação ou executor. Portanto um autenticado que pertence somente a outra campanha não executa nenhum dos sete caminhos contra a campanha-alvo. Para uma campanha que ele consiga ler, não há gate adicional por papel: inclusive os comandos que disparam coleta usam o mesmo bearer e a mesma campanha; `varrer-noticias` e `monitor-reputation` repetem autenticação e leitura RLS. Na trilha versionada, `campanhas_own` permite o dono; o script manual de produção amplia SELECT para membro ativo. Em ambos, um usuário sem vínculo ativo com a campanha-alvo deve falhar; o estado aplicado no banco é desconhecido.
- Evidência: `app/supabase/config.toml:42-43` requer JWT. `app/supabase/functions/radar-command-router/index.ts:14-35` declara intenções/executores; `:89-185,188-263` aceita texto e usa fallback/Gemini sem schema de entrada; `:477-493` mapeia intenção para executor; `:991-1031` autentica, aceita só presença de `campaign_id`/`message` e faz o gate RLS; `:1033-1060` despacha os sete caminhos. `:370-393,571-609` encaminha `news_scan` a `varrer-noticias`; `:612-650` encaminha `reputation_scan` a `monitor-reputation`. As functions chamadas repetem o gate em `varrer-noticias/index.ts:193-230` e `monitor-reputation/index.ts:176-212`. A policy de campanha versionada está em `005_rls_policies.sql:7,14-16`; a variante de membro ativo, fora de migrations, em `production/01_install_core_security_and_usage.sql:79-90`.
- Comando usado: leitura numerada de `radar-command-router/index.ts:1-495,991-1092`, `varrer-noticias/index.ts:188-234`, `monitor-reputation/index.ts:170-225`; `rg -n "..."` para todos os efeitos `from/insert/update` e consumidores; leitura de `config.toml`.
- Confiança: alta para a superfície e ordem de autorização no código; média para a efetividade da RLS em produção.
- Limitações: não foram feitas chamadas de rede, nem testes com JWTs de campanhas distintas, nem consulta ao banco. Não foi possível confirmar grants, policies adicionais aplicadas manualmente ou o comportamento das dependências externas de coleta.
