# DIRETOR_IA_CURRENT_AUDIT — Auditoria do Chat "Diretor Estratégico IA"

**Data:** 2026-06-26 · **Auditor:** Claude · **Escopo:** entender por que a pergunta territorial recebeu JSON genérico de redes sociais.
**Pergunta do print:** *"Quais as melhores regiões de SP para efetuarmos um trabalho, quais são melhores para trabalho pela internet e quais merecem uma atenção presencial?"*

---

## 1. Causa-raiz (com evidência)

O chat é `app/src/routes/copilot/index.tsx`. Ele monta um prompt e chama `fetchGemini()` em `app/src/lib/aiConfig.ts`.

**`aiConfig.ts:11-28`** — `fetchGemini` só chama IA real se `VITE_AI_BACKEND_URL` estiver definida. Caso contrário (ou se a chamada falhar), cai num bloco de **mocks hardcoded por palavra-chave** (`aiConfig.ts:30-89`).

**`aiConfig.ts:68-77`** — o mock #3:
```js
if (lowerPrompt.includes("mídia") || lowerPrompt.includes("cronograma") || lowerPrompt.includes("redes sociais")) {
  return JSON.stringify({ analise_redes: "Engajamento estável no Instagram (4.2%)...",
                          plano_sugerido: [...], recomendacao: "Escalar publicação de Reels..." });
}
```
Esse é **exatamente** o JSON do print.

**Por que dispara em TODA pergunta** — `copilot/index.tsx:335-337`: o `fullPrompt` concatena o **histórico da conversa**. A mensagem de boas-vindas (`copilot/index.tsx:149-158`) contém a string **"Redes Sociais:"**. Logo `lowerPrompt.includes("redes sociais")` é **sempre verdadeiro**, independente da pergunta. A pergunta territorial nunca é avaliada.

**Por que repete idêntico** — o mock é determinístico: mesma palavra-chave → mesma string fixa. Duas perguntas diferentes retornam o mesmo objeto. Não há consulta, não há aleatoriedade, não há chamada de IA.

> **Conclusão:** a resposta não veio de IA nem de dados. Veio de um mock de demonstração disparado por uma palavra-chave que está sempre presente no histórico.

---

## 2. Fluxo atual

```
copilot/index.tsx (handleSend)
  → monta fullPrompt = histórico (inclui "Redes Sociais:") + pergunta
  → systemContext (dumps de scores v0 + DNA + demografia)
  → fetchGemini(fullPrompt, systemContext, "text/plain")
      → se VITE_AI_BACKEND_URL vazio  → MOCK keyword  → retorna analise_redes/plano_sugerido
      → se definido                   → POST ao gateway → Gemini (texto livre)
```

Arquivos envolvidos: `src/routes/copilot/index.tsx`, `src/lib/aiConfig.ts`, hooks `useScores`, `useInteligencia`, `useRedesSociais`, `useCandidatoPerfil`.

---

## 3. Achados adicionais (graves mesmo com a IA "funcionando")

Mesmo que `VITE_AI_BACKEND_URL` esteja configurada e o Gemini responda, a arquitetura viola as regras de "dado real":

- **A1 — Mock fabricado em produção.** Sem a env var, 100% das respostas são mock. Não há aviso de erro real; o usuário não sabe que é demonstração (`aiConfig.ts:30`).
- **A2 — Geografia hardcoded.** `copilot/index.tsx:182` e `:241` mapeiam `cd_municipio` fixos para "Maricá/RJ" / "Indaiatuba/SP"; default de município "Niterói/RJ" (`:322`). A campanha ativa é SP.
- **A3 — Números fabricados injetados no prompt.** `copilot/index.tsx:241`: `total_eleitores ?? 10000`, `taxaPartido ?? 15` — quando falta dado, injeta constante inventada, que o LLM repassa como fato.
- **A4 — Scores v0 reprovados tratados como verdade.** O prompt despeja `ioc`, `iat`, `score_prioridade` (do modelo v0 — ver `MODEL_AUDIT_V0.md`, anti-correlaciona ρ=−0.195) rotulados como "Aderência/Oportunidade/Prioridade" sem ressalva.
- **A5 — DNA default fixo.** `copilot/index.tsx:258-260`: se não há DNA, usa valores fixos de psicanálise da Natthalia. Outra campanha herdaria o DNA dela.
- **A6 — O LLM gera tudo.** Não há classificação de intenção, plano de dados, consulta determinística nem medição de cobertura/confiança. Municípios, votos e rankings saem do LLM (proibido pela diretriz).
- **A7 — Sem cache auditável e sem registro.** Não há `diretor_ia_queries`/`responses`; impossível reconstruir por que uma resposta foi dada.

---

## 4. Respostas às perguntas do checklist

| Pergunta | Resposta |
|---|---|
| A pergunta chega ao backend? | Não há backend dedicado; vai para `fetchGemini` client-side. |
| Histórico é enviado? | Sim — e é a causa do bug (contém "Redes Sociais"). |
| Endpoint ignora a mensagem? | O mock ignora; só lê palavras-chave. |
| Cache com chave errada? | Não há cache; há **mock determinístico** (efeito equivalente). |
| Candidato/campanha ausente? | Há defaults fabricados (Niterói/RJ, DNA psicanálise). |
| Classificador sempre retorna "redes_sociais"? | Não há classificador; o keyword-match equivale a isso. |
| Resposta de demonstração em produção? | **Sim** — `aiConfig.ts` mock. |
| Fallback silencioso sem erro? | **Sim** — retorna mock sem avisar falha. |

---

## 5. Correção proposta (resumo; detalhe em DIRETOR_IA_TERRITORIAL_ARCHITECTURE.md)

1. **Matar o mock que fabrica.** `fetchGemini` sem backend deve **falhar com erro honesto**, nunca retornar plano de redes. (Entrega imediata desta rodada.)
2. **Separar cálculo de explicação.** Pergunta territorial → classificador de intenção (JSON validado) → consulta determinística na view `vw_diretor_territorial_eleitoral` → narrador LLM recebe só o resultado estruturado.
3. **Cobertura honesta.** Declarar `digital = not_connected` enquanto não houver audiência por município; nunca usar TSE como proxy digital.
4. **Remover defaults fabricados** (geografia, eleitores, DNA, scores v0).
5. **Cache/registro auditável** com chave `campanha+mensagem+intenção+versão_dados+versão_modelo`.

---

## 6. Risco se não corrigir

Cliente pagante pergunta estratégia territorial e recebe plano genérico de Instagram, idêntico a cada pergunta, com municípios de outro estado (Maricá/Niterói). É o tipo de falha que destrói confiança numa única demonstração.
