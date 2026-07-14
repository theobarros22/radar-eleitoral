# PEDIDO ANTIGRAVITY 06 — UI DA CENTRAL DE COMANDO (flags, meta, operação, war room)

> Emitido por Claude (13/07/2026, continuação do CHECKPOINT_33). Documento autocontido — cole
> este arquivo no Antigravity como instrução de trabalho. Contexto completo:
> `docs/PLANO_CENTRAL_DE_COMANDO_2026-07-13.md` §S0.2/§S0.3/§S1.2/§S2.2/§S3.2,
> `docs/EXECUCAO_COMPRIMIDA_CENTRAL_COMANDO.md`. Validador de toda entrega: Claude.

## CONTEXTO EM 5 LINHAS
Backend das 4 áreas abaixo já está escrito (Claude, hoje): migrations 047 (flags+cobertura),
048 (metas, com `fn_viabilidade_meta` agora generalizada por cargo), 049 (operação: liderancas/
agendas/tarefas/decisoes+views), 050 (situacao_diaria). **Ainda não aplicadas no banco** — Codex
aplica em paralelo (`PEDIDO_CODEX_10`). Você não depende do apply para começar a UI contra o
contrato descrito aqui; só depende dele para ver dado real na tela.

## TAREFA 0 — Fechar WIP pendente (A-IS0, ainda em aberto no checkpoint)
Antes de abrir frente nova: commitar/PR do WIP atual (Sala Master / Inteligência Superior UI),
sair da branch da raiz, confirmar `usePois.ts` no contrato canônico (tabela `poi_osm`, join por
`cd_municipio` via `municipios_correspondencia`, sem fallback silencioso). Se isso já foi feito
neste ciclo, só confirmar working tree limpo — não é preciso refazer.

## TAREFA 1 — Feature flags + badge de cobertura (§S0.2/§S0.3)
- Sidebar lê `feature_flags` (047): rota com `ativa = false` fica oculta/desabilitada (10 rotas-
  casca: `/simulador /performance /audiencia /narrativas /biblioteca /memoria /match /execucao
  /copilot /diretor-midia`). `/meta` e `/operacao` já nascem `ativa = true` — construir agora.
- Badge de cobertura por UF: ler `cobertura_uf` (047, dimensões `coordenadas/ibge/poi/noticias_7d/
  tse_votacao`), mostrar `%` + `detalhe` por UF na tela de contexto da campanha.
- Rótulo **"proxy histórico"** em qualquer número derivado de `scores_territoriais` ou de
  `fn_viabilidade_meta`/`fn_decompor_meta` — são estimativas por dado histórico, não previsão.
  Tooltip padrão: "estimativa baseada em eleições anteriores, não é previsão de resultado".
**DoD:** rotas desativadas somem da sidebar sem precisar de deploy (só update na tabela); badge
mostra % real por UF; nenhuma tela de score/meta sem o rótulo de proxy histórico.

## TAREFA 2 — Wizard `/meta` (§S1.2)
Fluxo: candidato define votos-alvo → `fn_viabilidade_meta(campanha_id, votos)` classifica
(`viavel/apertada/irreal`) → aceitar decompõe via `fn_decompor_meta(campanha_id, votos_total)` →
grava em `metas_campanha`/`metas_territorio`.
**Estado obrigatório (honestidade, mesma regra da Inteligência Superior):** `fn_viabilidade_meta`
só suporta Deputado Federal e Deputado Estadual hoje. Para qualquer outro cargo (Vereador,
Prefeito, Senador, Governador) a função retorna `{"erro": "...", "motivo": "..."}` explícito —
a UI deve mostrar esse motivo tal como veio, nunca esconder o wizard nem simular um número. Ex.:
campanha do Rudson (Vereador/BH) bate nesse caminho — é esperado, não bug.
**DoD:** wizard completo para Deputado Federal (Beny/RJ, Natthalia/SP) grava meta real; para
cargo não suportado, mostra o erro da função de forma legível, sem quebrar a tela.

## TAREFA 3 — `/operacao` (§S2.2)
- Kanban de `tarefas` (colunas = `status`: aberta/em_andamento/concluida/cancelada), com
  `prioridade` e `prazo` visíveis.
- Calendário de `agendas` (tipo/status/data_hora/município).
- Lista de `liderancas` com `status` (ativa/inativa/potencial) e aviso de LGPD: sem
  `consentimento_registrado = true`, não expor telefone na UI (mascarar mesmo para admin).
- Botão **"→ virar tarefa"** na tela da Inteligência Superior: pega uma recomendação/ação da IS
  e insere em `tarefas` com `origem = 'ia_recomendacao'`, `origem_ref` e `dossie_hash` preenchidos
  a partir da resposta da IA — não deixar esses campos em branco quando a origem é a IA.
- Views prontas para os cards de alerta: `vw_territorio_abandonado`, `vw_eficiencia_agenda`,
  `vw_cobertura_lideranca` (049) — já filtram por `campanha_id`, só consumir.
**DoD:** CRUD completo de tarefas/agendas/liderancas pela UI; botão "virar tarefa" cria linha
rastreável; os 3 cards de alerta puxam das views sem lógica duplicada no frontend.

## TAREFA 4 — War room reformulado (§S3.2)
- Farol no topo (`verde/ambar/vermelho`) vindo de `situacao_diaria.status_geral` (050) — quando
  o Codex ainda não tiver a edge/cron rodando, mostrar estado vazio honesto ("situação do dia
  ainda não gerada"), nunca simular farol verde por padrão.
- 3 colunas: riscos, oportunidades, ações recomendadas — arrays `riscos`/`oportunidades`/
  `acoes_recomendadas` de `situacao_diaria`.
- Aceitar/rejeitar ação grava em **`decisoes`** (049): `tipo`, `decisao` (`aceita/rejeitada/
  ajustada`), `justificativa` (campo obrigatório de texto curto — não deixar vazio), `dossie_hash`.
  **`decisoes` é imutável** (sem update/delete no banco) — se o usuário errar uma decisão, a UI
  registra uma NOVA linha de correção, nunca tenta editar a antiga.
**DoD:** farol reflete a regra do banco (não calculado no frontend); aceitar/rejeitar grava em
`decisoes` de forma auditável; estado vazio honesto quando não há `situacao_diaria` do dia.

## DEPENDÊNCIAS
- Tarefa 1: zero dependência de apply — dá pra montar contra o schema já descrito aqui.
- Tarefas 2/3/4: precisam das migrations 048/049/050 aplicadas (Codex) para dado real; construir
  a UI antes contra o contrato, com estado "sem dado ainda" honesto, igual ao padrão já usado na
  Inteligência Superior.

## REGRAS PERMANENTES
1. Nunca trocar a branch da pasta raiz com outro agente ativo; worktree/branch própria.
2. PROIBIDO tocar migrations/views/funções/grants/policies do banco — você é frontend neste ciclo.
3. Sem lib nova sem justificativa no PR. Sem `--no-verify`. Sem segredo em código.
4. Princípio P2 (honestidade) vale para toda tela nova deste pedido, não só a Inteligência
   Superior: dado ausente = estado vazio explícito, nunca placeholder/fallback silencioso.
5. SP segue EM PAUSA.
6. Toda entrega fecha só com validação independente do Claude.
