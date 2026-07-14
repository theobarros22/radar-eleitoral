# EXECUÇÃO COMPRIMIDA — CENTRAL DE COMANDO EM 6 DIAS (14→19/07)
**Comprime o PLANO_CENTRAL_DE_COMANDO de 12 → 6 dias usando 3 pistas paralelas.**
**Chave da compressão:** Claude fecha TODOS os contratos (migrations 047-051) no DIA 1. Com schema congelado, Codex e Antigravity trabalham em paralelo sem esperar ninguém. 20/07 = demo e abertura de vendas RJ.

## DIA 1 (14/07) — CONTRATOS CONGELADOS
- **CLAUDE:** merge `claude/inteligencia-superior`→main + deploy Vercel. Escrever e APLICAR migrations 047-051 (flags, cobertura_uf, metas, operação, situacao_diaria — DDL já especificado no plano mestre). Publicar os 5 contratos de API/tabela.
- **CODEX:** ler contratos ao fim do dia. Preparar ambiente.
- **ANTIGRAVITY:** feature flags na UI (sidebar + tour) — não depende de nada novo.
- **THEO:** iniciar token Meta Ad Library (leva dias, relógio externo).

## DIAS 2-3 (15-16/07) — TRÊS PISTAS EM PARALELO
- **CODEX (backend):** RPCs `fn_viabilidade_meta` + `fn_decompor_meta` → edge `atualizar-cobertura` + pg_cron → view `vw_territorio_abandonado` + irmãs. DoD por SQL contra a campanha Beny.
- **ANTIGRAVITY (frontend):** badge de cobertura + rótulo "proxy histórico" nos scores → wizard de meta (3 passos) + tela /meta → contra contrato, com estado vazio honesto enquanto RPC não responde.
- **CLAUDE:** blocos `meta` e `execucao` no `fn_dossie_candidato` + validação diária das duas pistas (queries independentes). Desbloqueio de qualquer conflito de contrato em <2h.

## DIAS 4-5 (17-18/07) — OPERAÇÃO + SALA
- **CODEX:** edge `situacao-diaria` (delta determinístico + chamada IS + farol por REGRA) + pg_cron 06h.
- **ANTIGRAVITY:** /operacao (kanban tarefas, calendário agendas, lideranças) → botão "→ virar tarefa" na IS → /warroom reformulado (farol + 3 colunas + aceitar/rejeitar ação).
- **CLAUDE:** golden questions GQ-M1..M4 + validação de ponta a ponta.

## DIA 6 (19/07) — FECHAMENTO
- Smoke test produção com Beny (jornada completa: meta → operação → farol → ação vira tarefa).
- CHECKPOINT_33, STATUS, DIVISAO_AGENTES atualizados. Buffer de bugs.
- **20/07: demo comercial + decisão de abrir vendas RJ.**

## REGRAS DA COMPRESSÃO
1. Contrato congelado no Dia 1 é INVIOLÁVEL — mudança só via PEDIDO ao Claude (respondido em <2h).
2. Nenhuma pista espera outra: UI nasce contra contrato com estado vazio honesto; backend testa por SQL sem UI.
3. Validação do Claude é diária (fim do dia), não no fim do sprint — erro descoberto em horas, não dias.
4. Fora de escopo (não negociável): pesquisas, Ad Library, SP, segmentação. Vão para F2.
5. Se uma pista atrasar 1 dia, o buffer é o dia 6. Se atrasar 2, corta-se /operacao→lideranças (fica só tarefas+agendas) — nunca se corta meta nem sala de situação.

## AJUSTE 13/07 (ordem do Theo) — ANO-TESTE AUDITÁVEL, VENDA EM 2028
1. **Fora:** modal pré-venda, gates de plano, polish comercial. Theo é o operador em 2026.
2. **P0 novo — TRILHA DE AUDITORIA POR CAMPANHA** (requisito de arquitetura, vale para TODA tabela deste plano):
   - Toda decisão registrada em `decisoes` com dossie_hash, decisor, timestamp e justificativa (aceite E rejeição).
   - `situacao_diaria` e `dossie_snapshots` IMUTÁVEIS (sem update/delete — nem para admin; policy nega).
   - Toda tarefa/agenda/liderança com `criado_por` (auth.uid) + timestamps; lideranças com consentimento LGPD registrado.
   - Agendas com custo_estimado → base para cruzar com prestação de contas (tse_prestacao_contas já existe).
   - Toda resposta de IA já auditável (ia_cache + hash) — manter obrigatório.
   - Export de auditoria por campanha (F2): um relatório com tudo acima, ordenado no tempo.
3. **P0 novo — SNAPSHOT PRÉ-URNA + BACKTEST PÓS-URNA:** véspera da eleição, congelar scores+metas+decisões (snapshot imutável). Outubro: comparar com votação real por zona → relatório "o que o Radar previu" = material de venda 2028. Sem snapshot congelado ANTES, qualquer acerto vira suspeita de ajuste a posteriori.
4. **Disciplina de operação (Theo):** toda decisão de campanha passa pelo sistema (aceitar/rejeitar no Radar, não no WhatsApp). Sem registro, o ano-teste não gera caso — gera anedota.

## HANDOFFS PRONTOS
- Codex: colar este doc + PLANO_CENTRAL_DE_COMANDO §S1.1, §S2.1(views), §S3.1 — só backend.
- Antigravity: colar este doc + §S0.2, §S0.3(UI), §S1.2, §S2.2, §S3.2 — só frontend.
- Ambos: regras de convivência da DIRECAO 12/07 valem integralmente (worktrees, sem --no-verify, segredos fora do repo).
