# HANDOFF — ANTIGRAVITY FRENTE FINAL

**Status:** Codex finalizou C-1/C-2/C-3/C-4. Beny 100% operacional (183 zonas, 10 notícias). Delegação total ao Antigravity.

**Commit anterior:** 78c995b (Claude frente concluída)

---

## TAREFAS (A-1, A-2, A-3 sequencial)

### A-1: Refatorar LiveClock

**Arquivo:** `app/src/components/radar/LiveClock.tsx`

**Problema:** Re-renderiza árvore React inteira a cada 100ms-1s via `setInterval` + `setState`

**Solução:** 
- Usar `useRef` pra manter referência ao DOM
- Usar `useEffect` cleanup pra remover listener ao desmontar
- Atualizar `innerText` diretamente (não setState)
- Preservar exata mesma exibição/formato

**Validação:**
1. Compilar sem erros
2. Testar em navegador: relógio atualiza smooth sem re-render visual
3. Verificar DevTools React: componente NÃO re-renderiza a cada segundo

**Evidência esperada:**
- Arquivo modificado com diff mostrando useRef introduzido
- Screenshot DevTools mostrando render count não aumenta

---

### A-2: Investigar useSocioeconomico

**Arquivo:** `app/src/hooks/useSocioeconomico.ts` + componentes que usam

**Erro observado:** Console log "Município IBGE não encontrado"

**Investigação:**
1. De onde vem esse log? Qual componente dispara?
2. Qual é o fluxo de dados pra preencher socioeconômico?
3. O dado está no banco ou é cache frontend?
4. Beny (Niterói/58653) deveria ter dados socioeconômicos — está chegando corretamente?

**Validação:**
1. Rodar Beny em dev
2. Abrir DevTools, filtrar console por "IBGE"
3. Descobrir por que falta dado

**Evidência esperada:**
- Descrição do problema raiz
- Screenshot do console mostrando o erro
- Proposta de fix (ou relatório de "está OK, é cosmético")

---

### A-3: Validação visual pós-scores

**Contexto:** 183 zonas do Beny foram recalculadas ontem (18/07 00:05). Frontend precisa refletir dados novos.

**O que testar:**
1. Abra dashboard do Beny (radareleitoral.ia.br, logado como você)
2. Vá até tela de "Territórios" ou "Mapa de Calor"
3. Verifique se números/cores refletem os 183 scores recalculados

**Checklist visual:**
- [ ] Mapa mostra 92 municípios RJ (ou filtro correto?)
- [ ] Zonas mais prioritárias aparecem em destaque
- [ ] Números de score_prioridade correspondem ao banco (183 zonas, médio 43.84)
- [ ] Sem erros no console
- [ ] Layout responde sem quebra

**Validação:**
1. Screenshot da tela de territórios (mostrando dados refletidos)
2. Query no banco confirmando que frontend leu os scores corretos
3. Relatório: "Tudo OK" ou "Necessário fix de X"

**Nota:** se frontend não está lendo dados novos, pode ser cache ou query desatualizada — investigar.

---

## CONTEXTO GERAL

**Dados Beny (100% reais agora):**
- 183 zonas com scores territoriais (`territorial_v0`, calculado 18/07 00:05)
- 92 municípios RJ cobertos
- 10 notícias de Niterói capturadas
- Distribuição: 100% "bronze" (score médio 43.84) — risco aberto

**Stack:**
- Frontend: TanStack Start + React 19 + TypeScript + Tailwind + Shadcn
- Backend: Supabase postgres + PostGIS (já atualizado com M-058 a M-063)
- Deploy: Vercel (manual)

**Regras:**
- Nenhuma mudança em migrations (Codex já terminou)
- Foco: UI/componentes React
- Validação com evidência (screenshots, console logs, queries)

---

## ORDEM EXECUÇÃO

1. **A-1:** Refatorar LiveClock (1-2 horas)
2. **A-2:** Investigar useSocioeconomico (1-2 horas)
3. **A-3:** Validação visual Beny em produção (30 min)

Depois dessa frente: **Decisão Theo** sobre cd_cargo (vai mudar distribuição de scores).

---

## COMO REPORTAR

**Para cada tarefa:**
1. Descrição do que fez
2. Evidência (código diff, screenshot, query output)
3. Status: ✅ DONE ou ⚠️ ACHADO PROBLEMA

**Final:** Relatório consolidado de A-1/A-2/A-3
