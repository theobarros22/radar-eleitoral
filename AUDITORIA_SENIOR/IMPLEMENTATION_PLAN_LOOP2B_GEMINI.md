# IMPLEMENTATION_PLAN Loop 2b - Fallback Gemini (R-P1-6), leva 1

Autorização: Theo autorizou (19/07) o Loop 2 ampliado para o P1 de baixo risco "fallback Gemini". Escopo desta leva: SOMENTE as 3 functions cron/desatendidas (falham em silêncio se o modelo cair). As interativas ficam para uma 2ª leva após revisão.

## Arquivos que PODEM ser alterados (SOMENTE estes 3)
- `app/supabase/functions/varrer-noticias/index.ts`
- `app/supabase/functions/situacao-diaria/index.ts`
- `app/supabase/functions/monitor-reputation/index.ts`

## Arquivos que NÃO podem ser tocados
- `inteligencia-superior/index.ts` (NÃO commitado - trabalho pendente do Theo; fica de fora).
- `_shared/gemini.ts` já está pronto - NÃO alterar, só importar.
- Qualquer outra function, frontend, migration, config. Nada de deploy, banco, rede, MCP, git.

## Objetivo
Trocar a chamada Gemini direta (modelo fixo `gemini-3.5-flash`, sem fallback, lendo só `parts[0]`) por `callGemini` de `_shared/gemini.ts` (fallback de modelos + concatenação de todos os parts). PRESERVAR exatamente o comportamento: mesma config, mesmo parsing downstream, mesmo tratamento de erro/retorno.

## Mapeamento exato (não mudar os números)

### varrer-noticias/index.ts (~linha 128-165)
- Import: `import { callGemini, stripJsonFences } from "../_shared/gemini.ts";`
- Substituir o bloco `fetch(...gemini-3.5-flash...)` + `data.candidates?.[0]...parts?.[0]?.text` por:
  `const text = await callGemini(prompt, GEMINI_KEY, { temperature: 0.2, maxOutputTokens: 8192, responseMimeType: "application/json", label: "varrer-noticias" });`
- Manter a lógica de recuperação de JSON truncado (lastIndexOf "}") sobre `text`. Usar `stripJsonFences(text)` no lugar do replace manual de cercas.
- `callGemini` LANÇA se todos os modelos falharem: manter dentro do try/catch existente que retorna `[]` no erro (preserva o comportamento gracioso atual).

### situacao-diaria/index.ts (~linha 117-132)
- Import idem.
- Substituir o bloco `fetch(${GEMINI_URL}?key=${geminiKey})` + parse por:
  `const rawText = await callGemini(prompt, geminiKey!, { temperature: 0.2, maxOutputTokens: 3072, responseMimeType: "application/json", systemPrompt: SYSTEM_PROMPT, label: "situacao-diaria" });`
- Manter o parse existente (`JSON.parse(rawText)` com fallback regex `/\{[\s\S]*\}/`). Manter o try/catch externo.
- Pode remover a const `GEMINI_URL` se ficar sem uso (só se ninguém mais usar no arquivo - verificar).

### monitor-reputation/index.ts (~linha 117-136)
- Import idem.
- Substituir o bloco `fetch(...gemini-3.5-flash...)` + parse por:
  `const rawText = await callGemini(prompt, GEMINI_KEY, { temperature: 0.1, responseMimeType: "application/json", label: "monitor-reputation" });`
  (o original NÃO setava maxOutputTokens; deixar o default 8192 do helper é aceitável e mais seguro.)
- Usar `stripJsonFences(rawText)` no lugar do replace manual; manter o `JSON.parse` e os defaults de retorno.

## Compatibilidade obrigatória
- Nenhuma mudança de assinatura das functions, de tabelas ou de contrato de resposta.
- Config de cada função preservada (temperatura, maxOutputTokens, responseMimeType, systemInstruction onde havia).
- Comportamento de erro preservado (varrer-noticias retorna [] no catch; as outras mantêm o throw/try existente).

## Verificação (Sol)
- `npx tsc --noEmit` em `app/` deve passar (ou, se o ambiente não deixar, reportar o erro real - não inventar).
- Reportar, para cada arquivo: o diff do bloco trocado e confirmação de que só o bloco Gemini mudou.

## Critérios de aceite (Fable revisa)
- As 3 functions importam `callGemini`; nenhuma mantém URL/modelo Gemini hardcoded.
- Config de cada uma idêntica à original (via opts).
- Parsing/tratamento de erro downstream intactos.
- `inteligencia-superior` e qualquer outro arquivo NÃO tocados (snapshot git).
- tsc passa.
