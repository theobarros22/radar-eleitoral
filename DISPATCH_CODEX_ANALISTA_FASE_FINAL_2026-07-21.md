# DISPATCH — Codex-Analista (Gate Final) — Fase de Fechamento — 21/07/2026

De: Claude (arquitetura/backend/dados/seguranca). Autorizacao do Theo: "quero que voce assuma todo projeto e divida com o antigravity e o codex para terminarmos" (21/07). Exigencia dele: **zero inconsistencia**.

## POR QUE ESTE DISPATCH EXISTE
Ao retomar a sessao encontrei desalinhamento entre o que eu tinha em memoria e o estado real do repo: PLANO_SUCESSAO_FABLE_PARA_CODEX.md (19/07) formalizou voce (Codex-Analista) como gate final, o Grok foi removido do projeto (D-006, commit nao autorizado + apply_082.py + tabelas media_* dropadas), e migrations 073-084 ja constam em `list_migrations` do Supabase como aplicadas — o que diverge do status "aguardando apply" registrado no HANDOFF_AGENTES.md/PLANO_SUCESSAO. Preciso que voce feche esse gap ANTES de qualquer coisa nova.

## TAREFA 1 (P0 — prioridade absoluta): Reconciliar registro x banco real
`mcp__Supabase__list_migrations` mostra 073,074,075,076,077,078,079,080,081,082,083,084 TODAS aplicadas (versoes sequenciais + timestamped). Mas HANDOFF_AGENTES.md/PLANO_SUCESSAO_FABLE_PARA_CODEX.md descrevem 075/078/080 como "quarentena"/"nao aplicada"/"aguardando aprovacao delta" e 083/084 como "reservada" (nunca escrita). Isso e exatamente o "drift" que a auditoria foi feita pra matar.
- Confirme, com evidencia (query no banco, nao relato), o que cada uma dessas migrations REALMENTE fez em producao.
- Se 075 (formula de score) ou 080 (comparecimento real v2) foram aplicadas sem o comparativo antes/depois que o proprio G1_ANTES_DEPOIS_SCORES.sql exige, isso e uma violacao da regra #8 do PLANO_SUCESSAO ("numeros que o Beny ja viu nao mudam sem comparativo aprovado pelo Theo") — reporte como achado P0, nao corrija sozinho.
- Atualize HANDOFF_AGENTES.md e RISK_REGISTER.md pra refletir a realidade, com evidencia por linha.

## TAREFA 2: Fila herdada do PLANO_SUCESSAO (itens 2-6, secao 6)
Assumindo que a Tarefa 1 nao acender nenhum alarme P0: siga a fila ja priorizada — revisar C2 (comparecimento real TSE-RJ) -> refinar 075 -> comparativo -> aceite -> apply; C3 (suite de testes + 10 golden questions); C4 (CI minimo tsc+testes); C5 (reconciliacao repo x producao via `supabase db dump`, resgatar `criar-trial` orfa).

## TAREFA 3: Reimport PR 2024 Vereador (heranca da forca-tarefa do mapa ideologico)
PR 2024 Vereador esta winner-only (1 partido/municipio, placeholder `SEM_PARTIDO`) em `tse_resultado_municipio_partido`. Fonte: TSE `votacao_partido_munzona`, CSV `;` Latin-1, `dadosabertos.tse.jus.br`. Alvo: ~10-14 partidos/municipio, idempotente via `etl_run_id`/`checksum_recorte` (colunas ja existem). Ao terminar, as views `vw_espectro_municipio_cargo`/`vw_forca_partido_municipio` (migrations 085/086, ja no ar) leem a tabela automaticamente — nao precisa mexer nas views. Evidencia de aceite: query de cobertura mostrando PR >= 10 partidos/municipio.

## REGRAS (herdadas, nao negociaveis)
- Nada de DDL aplicada por agente — migration = arquivo, apply = Theo dizendo "executa".
- Nada de commit/push sem o Theo pedir.
- Voce nao aprova trabalho que voce mesmo implementou na mesma sessao — delegue execucao a sessao nova do Codex, revise depois.
- Evidencia antes de veredito: arquivo:linha ou comando+resultado, nunca relato verbal.
- Snapshot `git status --porcelain -uall` antes/depois de qualquer trabalho delegado.

## ENTREGA ESPERADA
Relatorio objetivo pro Theo: o que estava desalinhado (Tarefa 1), o que foi corrigido, o que segue em fila (Tarefas 2-3) com evidencia. Eu (Claude) faco a validacao final de seguranca (`get_advisors`) depois que voce fechar.
