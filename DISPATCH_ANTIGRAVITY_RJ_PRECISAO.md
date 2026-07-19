# DISPATCH ANTIGRAVITY - Frontend: precisão e honestidade das respostas na tela

Origem: auditoria sênior de 19/07/2026 (`AUDITORIA_SENIOR/RISK_REGISTER.md`). Orquestração: Claude. Executor: **Antigravity** (frontend). Meta: o que o operador vê no RJ é exatamente o que o backend produziu - **nada de dado sumido, JSON cru na tela, nem resposta truncada exibida como completa**.

## Contexto
- Frontend: TanStack Start + React 19 em `app/src/`. O motor `inteligencia-superior` devolve `{resposta, blocos_estruturados, fontes_usadas, lacunas, dossie_hash}`.
- **ATENÇÃO**: `app/supabase/functions/inteligencia-superior/index.ts` está com mudança NÃO commitada do Theo que altera o contrato: `blocos_estruturados.metas` deixou de ser array e virou OBJETO `{sobrevivencia, provavel, seguranca, pressupostos}`, e nasceu `cenarios: [{tipo, votos_estimados, pressuposto}]`. NÃO edite essa function - seu trabalho é preparar o frontend para o novo contrato.
- Regra do repo: não tocar nos 3 arquivos não commitados do Theo (CLAUDE.md, a function acima, codex_push_e2e_is.txt). Nada de deploy; nada de segredo em código; `npx tsc --noEmit` verde ao final.

## Tarefas

### A1 [CRÍTICO] - Novo contrato `metas`/`cenarios` na Inteligência Superior
Hoje `normalizarBlocos` em `app/src/components/candidato/InteligenciaSuperior.tsx:24-42` filtra `Array.isArray(v)` - com o novo contrato, o objeto `metas` é DESCARTADO em silêncio (a feature "META DE VOTOS" perde a faixa de metas na tela) e `cenarios` renderiza como JSON cru via `stringificarItem` (linhas 44-53, não conhece `tipo`/`votos_estimados`/`pressuposto`).
- Fazer:
  1. Tipar o contrato (criar `app/src/lib/inteligenciaContrato.ts` ou similar): `BlocosEstruturados` com `metas` objeto, `cenarios` array, e os demais arrays. Aceitar TAMBÉM o formato antigo (array) - a function deployada em produção pode ainda responder o shape velho até o Theo redeployar; o componente precisa renderizar os dois.
  2. Renderizar `metas` como bloco próprio: "Sobrevivência: X votos / Provável: Y / Segurança: Z" + lista de pressupostos. Valores `null` = mostrar "sem dado suficiente para faixa numérica" (é o comportamento honesto que o prompt do motor promete).
  3. Renderizar `cenarios` como linhas legíveis: "PROVÁVEL - N votos - pressuposto..." (nada de `JSON.stringify` na tela).
  4. Adicionar `cenarios` ao `TITULOS_BLOCOS`.
- Aceite: fixture com o shape novo E com o antigo renderizam corretamente; nenhum bloco vira JSON cru; metas null renderiza aviso honesto.

### A2 [ALTO] - Nunca exibir resposta truncada/vazia como completa (regra do Theo)
- Em `InteligenciaSuperior.tsx` e nas demais telas que consomem IA (`situação diária`, `crise`, `narrativas`, `diretor-midia`...):
  1. Se `resposta` vier vazia/whitespace → estado de erro claro ("O motor não retornou análise - tente novamente"), nunca card em branco.
  2. Se o backend passar a enviar flag de degradação (`degradado: true` - está sendo adicionado pelo backend no dispatch do Grok), exibir badge visível "ANÁLISE PARCIAL - dado incompleto" no topo do resultado.
  3. `lacunas` já tem painel dedicado (bom) - garantir que ele apareça também nos outros consumidores de IA, não só na aba do candidato.
- Aceite: nenhum caminho renderiza sucesso com conteúdo vazio; degradação é visível sem abrir console.

### A3 [MÉDIO] - Erros reais na tela (não genéricos)
O padrão bom já existe em `InteligenciaSuperior.tsx:108-131` (unwrap do `FunctionsHttpError.context` para mostrar a mensagem real da edge function). Replicar esse unwrap nos demais `supabase.functions.invoke` do app (grep por `functions.invoke` em `app/src/`) - hoje várias telas mostram só "non-2xx status code".
- Aceite: toda chamada de function mostra a mensagem real do backend no estado de erro.

### A4 [BAIXO] - Higiene visível
1. Placeholder "Pergunte ao Estrategista-Chefe..." (`InteligenciaSuperior.tsx:176`) - a persona virou "Analista Sênior de Inteligência Eleitoral"; atualizar o texto.
2. O botão "virar tarefa" (linhas 220-232) usa `alert()` e engole erro no console - trocar por feedback inline (sucesso/erro) no próprio item.
3. Remover `app/src/routes/.fuse_hidden0000001000000001` (artefato Linux dentro da pasta de rotas file-based - risco de rota fantasma) e adicionar `.fuse_hidden*` ao `.gitignore`.

## Como reportar
Arquivos alterados por tarefa, screenshot ou descrição do estado renderizado com fixture dos dois shapes, e `npx tsc --noEmit` com exit 0. Não fazer deploy - o Theo decide quando publicar junto com o redeploy da function.
