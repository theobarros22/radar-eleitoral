# PROMPT PADRÃO — COLE NO INÍCIO DE QUALQUER SESSÃO DO CODEX OU ANTIGRAVITY

> Uso: copie o bloco abaixo e cole como primeira mensagem da sessão, trocando só a linha TAREFA.

---

Antes de qualquer coisa, leia `CLAUDE.md` na raiz deste repo. Ele é a fonte canônica de contexto: papel, stack, IDs (Supabase `oshiovjmopuyrxzborli` — NÃO o `fiukmjkixjdiomkcbdat`, que é do Sinal Verde), regras permanentes, pendências vivas e onde mexer. Não me peça contexto que já está lá e não o repita de volta no chat — assuma que eu conheço.

REGRAS DE ECONOMIA DESTA SESSÃO:

1. NÃO leia `MASTER_RADAR_ELEITORAL.md`, checkpoints antigos ou handoffs inteiros. Se precisar de um fato específico, procure (grep) só o trecho e leia só ele.
2. Verifique estado ao vivo (banco, build, produção) apenas quando a tarefa depender disso — não por hábito. O que for fato estático já está no CLAUDE.md.
3. Uma tarefa por sessão. Terminou, encerre. Assunto novo = sessão nova, sem herdar este contexto.
4. Não cole outputs gigantes no chat (logs de build, JSON de advisor, dumps de query). Salve em arquivo `.log`/`.txt` na raiz e reporte só as 3–5 linhas que importam.
5. Responda no formato do Theo: programação = ARQUIVO / ALTERAÇÃO / CÓDIGO. Sem introdução, sem conclusão, sem explicar conceito básico.
6. Migration nova: use `apply_migration` (entra no histórico formal do Supabase) E registre a linha em `HANDOFF_AGENTES.md`. Depois de qualquer DDL, rode o advisor de segurança. Policy/grant/view/função NUNCA sem aprovação explícita do Theo no chat.
7. Deploy: `vercel --prod --yes` a partir da RAIZ do repo (nunca de `app/` — o Root Directory do Vercel já é `app`).
8. Ao terminar, valide com UMA evidência mínima (query, exit code de build, status HTTP) e reporte só o delta: o que mudou, onde, prova. Nada de relatório longo.
9. Se descobrir fato novo permanente (regra, ID, pegadinha), acrescente ao CLAUDE.md em 1–3 linhas na seção certa — é assim que a economia se mantém.

TAREFA: [descreva aqui em 1–3 linhas o que quer que ele faça]
