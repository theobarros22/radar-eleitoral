# PLANO DE EXECUÇÃO — CENTRAL DE COMANDO ELEITORAL
**Emitido:** 13/07/2026 · **Meta:** triângulo completo em produção até **25/07/2026** (D-22 da propaganda)
**Escopo:** N2 Planejador de Meta · N4 Operação Territorial · N1 Sala de Situação Diária · Protetores de credibilidade (flags + badge)
**Executor principal:** Claude (Codex fora de operação; Antigravity pode assumir frentes de UI marcadas [AG])
**Validação:** golden questions por entrega + queries independentes no banco. Nada fecha sem validação.

---

## 0. REGRAS DO PLANO

1. Ordem de dependência é lei: **Sprint 0 → S1 → S2 → S3**. Dentro do sprint, tarefas paralelas marcadas ∥.
2. Migrations: próximo número livre é **047** (045/046 ocupadas pelo motor IS; a colisão com a branch `fase-3-map-clustering` se resolve no S0). Reserva deste plano: **047-053**.
3. Toda tabela nova nasce com RLS + policy por `campanha_id` (padrão `campaign_members`) + GRANT mínimo.
4. Toda entrega tem DoD verificável por SQL ou screenshot. Sem "está pronto" sem evidência.
5. Branch única deste plano: `claude/central-de-comando` (a partir de `claude/inteligencia-superior` mesclada).
6. O dossiê da IS é o integrador: CADA sprint termina adicionando seu bloco ao `fn_dossie_candidato` (meta → adversários/execução → situação). A IA fica mais inteligente a cada sprint sem mudar a edge function.

---

## SPRINT 0 — FUNDAÇÃO E CREDIBILIDADE (14-15/07, 2 dias)

### S0.1 — Merge e deploy do que está pronto
- Merge `claude/inteligencia-superior` → `main`. Resolver colisão de numeração: renomear as migrations 045/046 da branch `fase-3-map-clustering` para 900-prefixo temporário OU renumerar na hora do merge dela (registrar decisão em DIVISAO_AGENTES).
- Deploy Vercel (`npx vercel --prod`) — leva a aba Inteligência Superior ao ar.
- **DoD:** radareleitoral.ia.br com aba IS funcionando logado; main verde.

### S0.2 — Feature flags (ocultar rotas-casca) ∥
- **Migration 047:** `feature_flags (rota text pk, ativa boolean, plano_minimo text null, atualizado_em)` — seed: desativar `/simulador, /performance, /audiencia, /narrativas, /biblioteca, /memoria, /match, /execucao, /copilot, /diretor-midia`.
- Hook `useFeatureFlags()` (1 fetch, cache em contexto) + filtro na sidebar e no Product Tour. Console Mestre ganha toggle (update simples, platform_admin only).
- **DoD:** sidebar mostra só rotas reais; toggle no /master liga/desliga sem deploy.

### S0.3 — Badge de cobertura de dados ∥
- **Migration 048:** `cobertura_uf (sg_uf, dimensao, cobertura_pct, detalhe text, atualizado_em, pk(sg_uf,dimensao))`.
- Edge function `atualizar-cobertura` (pg_cron diário 05h): calcula por UF — coordenadas (% locais com latitude), ibge (% municípios com indicadores), poi (contagem), noticias (últimos 7d), pesquisas (0 por ora), tse (anos disponíveis).
- Componente `<CoberturaBadge>` no topo de /mapa, /warroom, /analise/candidato: chips verde/vermelho por dimensão + tooltip com data.
- Aviso pré-venda: ao criar campanha em UF com coordenadas < 50% → modal honesto "Cobertura parcial nesta UF: X. Disponível: Y."
- Rótulo de metodologia: subtítulo fixo em todo score exibido — "Estimativa por proxy histórico TSE 2022/2024 — não é pesquisa de intenção de voto".
- **DoD:** SQL `select * from cobertura_uf` confere com a realidade (RJ coord 100%, SP 0%); badge visível; modal dispara ao criar campanha SP.

---

## SPRINT 1 — PLANEJADOR DE META (16-18/07, 3 dias) — o coração

### S1.1 — Schema e motor de decomposição
- **Migration 049:**
```sql
metas_campanha (
  id uuid pk, campanha_id uuid fk, cenario text check in ('conservador','provavel','otimista'),
  votos_meta int not null, viabilidade text, -- 'viavel'|'apertada'|'irreal' (calculada)
  teto_historico int, quociente_estimado int, criado_em, unique(campanha_id, cenario)
)
metas_territorio (
  id uuid pk, campanha_id uuid fk, cd_municipio text, nr_zona int null,
  votos_meta int, origem text check in ('automatica','manual'),
  votos_proxy_atual int, atualizado_em, unique(campanha_id, cd_municipio, coalesce(nr_zona,-1))
)
```
- **RPC `fn_viabilidade_meta(campanha_id, votos)`**: retorna teto (máx. votos de eleito do mesmo cargo/UF nas 2 últimas eleições), piso (último eleito), quociente estimado, e classificação: votos ≤ piso×1,1 = viável; ≤ teto = apertada; > teto×1,3 = irreal. Tudo por SQL sobre `tse_votacao_secao`/`tse_candidatos` — nenhum número da IA.
- **RPC `fn_decompor_meta(campanha_id, votos_total)`**: distribui proporcional a `(ioc/100) × eleitorado_municipio`, normalizado; retorna tabela editável (não grava até o usuário confirmar). Grava com origem='automatica'; edição manual sobrescreve com origem='manual' (nunca re-sobrescrita por recálculo automático).
- **DoD:** para o Beny (RJ, Federal): viabilidade calculada com teto/piso reais de 2022; decomposição soma exatamente a meta; municípios com score alto recebem mais.

### S1.2 — Wizard e tela /meta [AG se disponível]
- Passo 1: "Sua meta" — input + semáforo de viabilidade em tempo real (chama fn_viabilidade) com a frase honesta: "O último eleito para {cargo} no {UF} teve {X} votos".
- Passo 2: "De onde vêm" — tabela top-30 + mapa mini com decomposição, células editáveis, total recalculado ao vivo.
- Passo 3: "Cenários" — grava conservador (80%), provável (100%), otimista (120%).
- Tela `/meta` (rota nova, flag ativa): waterfall dos votos por território, barra de progresso (proxy atual vs meta), gap total.
- Integrações: /ranking ganha colunas meta/% atingido/faltam; /mapa ganha camada "meta vs proxy" (choropleth divergente).
- **DoD:** wizard completo com campanha real; ranking e mapa refletindo metas; alerta vermelho ao digitar meta irreal.

### S1.3 — Meta no dossiê da IS
- `fn_dossie_candidato` ganha bloco `meta`: cenários, gap, top territórios com maior gap, viabilidade. `lacunas` remove 'meta' quando existir.
- **DoD:** golden question nova GQ-M1 "Quantos votos faltam e de onde devem vir?" respondida com números idênticos ao SQL.

---

## SPRINT 2 — OPERAÇÃO TERRITORIAL (19-21/07, 3 dias) — fechar o loop

### S2.1 — Schema
- **Migration 050:**
```sql
liderancas (id uuid pk, campanha_id fk, nome text, cd_municipio text, nr_zona int null,
  alcance_estimado int, telefone text null, status text check in ('ativa','inativa','potencial'),
  responsavel text, consentimento_registrado boolean default false, criado_em, atualizado_em)
  -- LGPD: sem religião/raça/saúde; RLS por campanha; telefone opcional e mascarado na UI p/ roles não-admin
agendas (id uuid pk, campanha_id fk, tipo text check in ('evento','visita','reuniao','carreata','outro'),
  titulo text, cd_municipio text, data_hora timestamptz, custo_estimado numeric null,
  status text check in ('planejada','realizada','cancelada'), resultado_percebido int null check 1..5,
  publico_estimado int null, criado_em)
tarefas (id uuid pk, campanha_id fk, titulo text, descricao text,
  origem text check in ('manual','ia_recomendacao','situacao_diaria'), origem_ref uuid null,
  dossie_hash text null, dono text, prazo date, status text check in ('aberta','em_andamento','concluida','cancelada'),
  prioridade text check in ('alta','media','baixa'), criado_em, concluido_em null)
```
- **Views de inteligência (na mesma migration):**
  - `vw_territorio_abandonado`: score_prioridade ≥ 70 AND sem agenda planejada/realizada em 21 dias → lista com "dias sem presença".
  - `vw_eficiencia_agenda`: % de agendas (últimos 30d) em municípios com score ≥ 60; custo total em territórios score < 40 (desperdício).
  - `vw_cobertura_lideranca`: municípios prioritários sem liderança ativa.
- **DoD:** CRUD via SQL; views retornam corretamente com dados de teste.

### S2.2 — UI: /operacao (rota nova) [AG se disponível]
- 3 abas: **Tarefas** (kanban aberta/andamento/concluída, filtro por dono), **Agendas** (calendário mensal; cor do dia = prioridade do território; ao criar agenda em município score < 40 → aviso "território de baixa prioridade — custo estimado sem retorno esperado"), **Lideranças** (tabela + mapa de cobertura).
- Card fixo no topo: territórios abandonados (vw) com CTA "criar agenda".
- Na IS: botão **"→ virar tarefa"** em cada item de `proximos_passos` da resposta (grava origem='ia_recomendacao' + dossie_hash — nasce a trilha de auditoria decisória).
- **DoD:** criar liderança/agenda/tarefa pela UI; detector de abandono acusa município real; recomendação da IS vira tarefa com hash.

### S2.3 — Execução no dossiê
- Bloco `execucao` no dossiê: tarefas abertas/atrasadas, agendas próximas 7d, territórios abandonados, eficiência de agenda. `lacunas` ganha lógica: sem NENHUMA agenda/liderança → lacuna 'operacao_territorial' declarada.
- **DoD:** GQ-M2 "Onde estamos ausentes apesar da prioridade?" respondida com a vw_territorio_abandonado.

---

## SPRINT 3 — SALA DE SITUAÇÃO DIÁRIA (22-24/07, 3 dias) — o comando

### S3.1 — Motor do dia
- **Migration 051:** `situacao_diaria (id uuid pk, campanha_id fk, data date, status_geral text check in ('verde','ambar','vermelho'), mudancas jsonb, riscos jsonb, oportunidades jsonb, acoes_recomendadas jsonb, dossie_hash text, gerado_em, unique(campanha_id, data))`.
- Edge function `situacao-diaria` (pg_cron 06h, por campanha ativa):
  1. Monta o **delta determinístico** (código, não IA): novos itens de notícia, tarefas que atrasaram, agendas de hoje/amanhã, gap de meta que aumentou/diminuiu (comparando `metas_territorio.votos_proxy_atual` com snapshot anterior), territórios recém-abandonados.
  2. Chama a IS (modo interno `situacao`) com dossiê + delta → gera diagnóstico, 3 riscos, 3 oportunidades, até 5 ações (cada ação com território, motivo e dado-fonte).
  3. `status_geral` é REGRA, não IA: vermelho se (tarefas atrasadas > 30% OU crise ativa OU gap subiu 2 dias seguidos); âmbar se qualquer alerta; verde caso contrário.
  4. Persiste. NUNCA regenera dia passado (memória histórica imutável).
- **DoD:** 3 dias consecutivos gerados automaticamente para o Beny; JSON completo; status_geral obedece à regra por SQL.

### S3.2 — War Room reformulado
- `/warroom` vira a Sala: topo = farol do dia + dias até eleição + % meta; colunas Mudanças / Riscos+Oportunidades / Ações recomendadas (aceitar → tarefa; rejeitar → registra motivo em `situacao_diaria.acoes_recomendadas[i].rejeitada_por`). Histórico navegável por data (seta ← →).
- **DoD:** aceitar ação cria tarefa vinculada; rejeição exige motivo; histórico de ontem intacto.

### S3.3 — Encerramento do ciclo
- Golden questions completas da Central (GQ-M1..M4, incluindo "o que mudou desde ontem?") — gate final.
- CHECKPOINT_33 + atualização de STATUS_PROJETO.md e DIVISAO_AGENTES.md.
- Deploy final + smoke test em produção com a campanha do Beny.
- **DoD do PLANO INTEIRO:** um usuário logado consegue, em uma sessão: definir meta viável → ver de onde vêm os votos → registrar 2 lideranças e 1 agenda → receber o farol do dia → aceitar uma ação da IA que vira tarefa com dono. Isso é uma Central de Comando.

---

## 25/07 — BUFFER + DEMO
Dia reservado para: bugs do smoke test, gravação de demo comercial (roteiro: a jornada do DoD acima), e decisão de abertura de vendas RJ.

---

## RISCOS DO PLANO E MITIGAÇÕES

| Risco | Prob. | Mitigação |
|---|---|---|
| Claude sozinho nas 3 frentes (Codex fora) | Alta | UIs S1.2/S2.2 são delegáveis ao Antigravity [AG] com contrato de schema fechado nas migrations — mesmo modelo do PEDIDO 05 que funcionou |
| fn_dossie_candidato ficar lento com 3 blocos novos | Média | Blocos novos são agregados pequenos (metas/tarefas por campanha, não TSE); medir com EXPLAIN a cada sprint; teto 25s |
| pg_cron indisponível/limitado no plano Supabase | Baixa | Fallback: tarefa agendada Windows (schtasks) chamando a edge function — padrão já usado nas notícias |
| Scope creep (pesquisas, Ad Library, SP) | Alta | FORA deste plano. Pesquisas = F2. SP segue em pausa. Token Meta: Theo inicia em paralelo, não bloqueia nada |
| Custo Gemini com situação diária × N campanhas | Baixa | 1 chamada/dia/campanha (~20k tokens ≈ centavos); teto por conta via account_usage já existente |

## PENDÊNCIAS HUMANAS (Theo) — nada bloqueia o início, tudo bloqueia o fim
1. **T3 Token Meta Ad Library** — iniciar HOJE (verificação leva dias; necessário só na F2, mas o relógio é externo).
2. **Cadastro Ricardinho** — segunda campanha real para validar multi-campanha na situação diária.
3. **Aprovar este plano** — a partir da aprovação, S0 começa imediatamente.
