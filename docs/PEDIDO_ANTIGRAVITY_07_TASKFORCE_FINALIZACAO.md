# PEDIDO 07 — Força-tarefa até o launch (16/08/2026) — Frontend/UI

Autorizado pelo Theo em 17/07/2026. Executor: Antigravity. Validador: Claude (evidência — captura de tela real, não relato).
Escopo: frontend/UI. Contraparte backend/ETL é `docs/PEDIDO_CODEX_11_TASKFORCE_FINALIZACAO.md` (Codex) — rodam em paralelo, sem sobreposição de arquivos.

## Estado real (verificado nesta sessão, não é achismo de checkpoint)

- Deploy de `99262c6` confirmado no ar em `radareleitoral.ia.br` (CHECKPOINT_36) — mas ninguém confirmou visualmente as telas pós-deploy.
- RJ e PR fechados no banco (dado real, ver PEDIDO_CODEX_11) — se as telas de território/mapa tático dependerem de dado antigo em cache/memória, precisam refletir os números novos.
- Views `vw_eficiencia_agenda`/`vw_cobertura_lideranca`/`vw_territorio_abandonado` tiveram RLS corrigido nesta sessão — se alguma tela consumia essas views via `anon`/sem sessão autenticada, vai passar a retornar vazio/erro de permissão a partir de agora. Checar.

## Tarefas

### T1 — CONCLUÍDO (17/07 à noite, validado por Claude via Chrome na sessão autenticada do Theo)
`/dashboard`, `/warroom`, `/operacao` e `/meta` carregam corretamente, dado real sincronizado (IOC 74.8, Score Geral 77.84, sem alerta crítico pendente). War room NÃO está preso em "AGUARDANDO IA" — mostra Estrategista IA com ação prioritária real (Zona 55/Niterói). `/meta` testado ponta a ponta com votos-alvo 20.000: retornou VIAVEL, teto 1.214.246, piso 47.344 — bate com a referência já conhecida, confirma que a pré-agregação (migrations 053/054) segue rápida em produção.
**Achado novo (não bloqueante, não é da sessão de hoje):** console mostra erro recorrente `useSocioeconomico-vfA7fOz5.js: "Município IBGE não encontrado"` no dashboard — combina com o badge "AGUARDANDO DADOS (CODEX)" no painel de Inteligência Socioeconômica. Não investigado a fundo; registrar como item novo de backlog, não came do trabalho de hoje.

### T2 — CONCLUÍDO (17/07 à noite, validado ao vivo)
`/operacao` (que consome as 3 views) testado logado como Theo/admin na campanha do Beny: "Territórios Abandonados: 38", "Prioridades sem Liderança: 38" — números reais, não vazios, não erro de permissão. Confirma que `security_invoker=true` não quebrou o consumo autenticado, só fechou o vazamento pra `anon`. "Eficiência de Agenda (30D): N/D" é esperado (zero agendas/lideranças cadastradas ainda, não é bug das views).

### T3 — Investigar página nunca ficar "idle" (bloqueia automação/perf)
Registrado em memória: Chrome/Claude in Chrome não consegue tirar screenshot do Radar após ~3s de load porque a página nunca estabiliza (algo re-renderiza continuamente — suspeita: animação ou contador). Pro usuário funciona, mas isso pode ser CPU/bateria desperdiçada em produção.
**O que checar:** abrir DevTools Performance, identificar o que re-renderiza em loop (provável: contador/timer no war room ou no mapa).
**Evidência de conclusão:** identificar o componente e decidir se é intencional (ex: relógio) ou bug (loop de render).
**Prioridade:** baixa — não bloqueia launch, mas registrar achado.

### T4 — Refletir números novos de RJ/PR nas telas de território
Território agora tem dado 100% fechado (PR 2022, RJ 2022, RJ 2024) — se alguma tela usa dado pré-agregado/cache que rodou antes do reimport, os números vão estar errados até reprocessar.
**O que checar:** se `scores_territoriais` já reflete o reimport (Claude confirma via banco) e se o frontend não guarda cópia própria desatualizada em algum lugar (ex: material estático, snapshot salvo).
**Evidência de conclusão:** número de um município específico bate entre banco e tela.

## Regras inegociáveis
- Uma etapa por vez.
- Nenhuma alteração de schema/RLS/função — isso é exclusivamente Claude (regra 2 do CLAUDE.md). Se T1-T4 revelarem necessidade de mudança de backend, reportar pra Claude, não mexer direto.
- Reportar com evidência visual (captura de tela real) — "parece que tá funcionando" não conta.

## Fora de escopo
- Qualquer mudança de banco/migration — Claude.
- `criar-trial`, Auth Settings, extensões, deploy webhook — Codex (`PEDIDO_CODEX_11`).
