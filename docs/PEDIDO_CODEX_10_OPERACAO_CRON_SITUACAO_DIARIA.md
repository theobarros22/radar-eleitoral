# PEDIDO CODEX 10 — APLICAR MIGRATIONS + CRON COBERTURA + SITUAÇÃO DIÁRIA

> Emitido por Claude (13/07/2026, continuação do CHECKPOINT_33). Documento autocontido — cole
> este arquivo no Codex como instrução de trabalho. Contexto completo: `docs/CHECKPOINT_33_...md`,
> `docs/PLANO_CENTRAL_DE_COMANDO_2026-07-13.md` §S1.1/§S2.1/§S3.1, `docs/EXECUCAO_COMPRIMIDA_CENTRAL_COMANDO.md`.
> Validador de toda entrega: Claude.

## CONTEXTO EM 5 LINHAS
Migrations 047 (flags+cobertura), 048 (metas — corrigida hoje), 049 (operação: liderancas/
agendas/tarefas/decisoes+views), 050 (situacao_diaria) estão ESCRITAS no disco mas **NÃO
APLICADAS no banco** (Claude não tem acesso a `RADAR_DB_URL`/D:\ nesta sessão). Você é quem
aplica e quem constrói o motor do dia (edge function + cron). Prazo do sprint: Central de
Comando em 6 dias (14→19/07), demo 20/07.

## TAREFA 1 — Aplicar migrations 047→050 (BLOQUEIA TUDO)
```
cd app
py tmp/db_run.py supabase/migrations/047_feature_flags_cobertura.sql
py tmp/db_run.py supabase/migrations/048_metas_campanha.sql
py tmp/db_run.py supabase/migrations/049_operacao_liderancas_agendas_tarefas_decisoes.sql
py tmp/db_run.py supabase/migrations/050_situacao_diaria.sql
```
Ler cada saída — `db_run.py` imprime `ERRO:` inline por statement, não falha silenciosamente.
**Antes de aplicar 048:** revisar o seed de `dim_vagas_eletivas` (linhas ~67-72) — números de
Deputado Federal/Estadual por UF (RJ 46/70, SP 70/94, MG 53/77, PR 30/54) vieram do conhecimento
do Claude, não de busca verificada nesta sessão (limite de sessão do WebSearch). Confirmar contra
fonte oficial (TSE Res. 23.670/2021 ou similar) antes de tratar como definitivo — se você tiver
acesso a web search, valide antes do apply.
**Risco conhecido (checkpoint):** migrations 045/046 da branch `fase-3-map-clustering` colidem em
número com as 045/046 da Inteligência Superior já aplicadas. Se essa branch for mergeada, renumerar
as dela primeiro — não sobrescrever.
**DoD:** 4 migrations aplicadas sem erro; `select * from feature_flags`, `dim_vagas_eletivas`,
`liderancas`, `situacao_diaria` retornam schema esperado.

## TAREFA 2 — Cron de cobertura
`fn_atualizar_cobertura()` (047) já existe e roda uma vez no fim da própria migration. Falta
agendar via `pg_cron` (ex.: a cada 6h — os dados-fonte não mudam rápido o bastante pra precisar
de mais). Confirmar extensão `pg_cron` disponível no projeto (`oshiovjmopuyrxzborli`, sa-east-1).
**DoD:** job de cron visível em `cron.job`; `cobertura_uf` atualizada automaticamente sem chamada manual.

## TAREFA 3 — Edge function `situacao-diaria` + cron 06h
Spec completa: `PLANO_CENTRAL_DE_COMANDO_2026-07-13.md` §S3.1. Resumo:
1. Delta determinístico **por código, não por IA**: notícias novas, tarefas atrasadas (`tarefas`
   com `prazo < hoje` e `status` não concluído), agendas de hoje/amanhã (`agendas`), gap de meta
   (comparar `metas_territorio.votos_proxy_atual` com o snapshot do dia anterior — snapshot
   anterior é a própria linha de `situacao_diaria` de D-1, já que ela é imutável), territórios
   recém-abandonados (`vw_territorio_abandonado`, migration 049).
2. Chamar a Inteligência Superior (edge `inteligencia-superior`, modo interno a definir — ex.
   `situacao`) passando dossiê + delta → gera diagnóstico, 3 riscos, 3 oportunidades, até 5 ações
   (cada uma com território + motivo + dado-fonte).
3. `status_geral` é **regra em SQL, não decisão da IA**: vermelho se (tarefas atrasadas > 30% OU
   crise ativa OU gap de meta subiu 2 dias seguidos); âmbar se qualquer alerta isolado; verde caso
   contrário. **Gap conhecido:** não existe hoje uma tabela de "crise ativa" no schema — decidir
   com Claude antes de implementar essa perna da regra (não inventar sinal sem fonte; mesma
   política de honestidade das golden questions).
4. Persistir em `situacao_diaria` (050) via `service_role` (RLS forced, só select/insert — nunca
   reescrever dia passado, nem em caso de erro/retry: se já existe linha para `(campanha_id, data)`,
   pular ou logar conflito, não fazer upsert).
5. `pg_cron` 06h, uma execução por campanha ativa (`campanhas.status = 'ativa'`).
**DoD:** 3 dias consecutivos gerados automaticamente para o Beny (`520f0a6e-98e2-4f15-bcd2-f474736bd9eb`);
JSON completo nos 4 campos jsonb; `status_geral` bate com a regra ao inspecionar o SQL manualmente.

## CONTRATOS RELEVANTES JÁ PRONTOS (não redefinir)
- `fn_viabilidade_meta(campanha_id, votos)` (048, hoje generalizada): só cobre Deputado Federal e
  Deputado Estadual. Para qualquer outro cargo retorna `{"erro": ..., "motivo": ...}` — se o wizard
  de meta (Antigravity, frontend) chamar essa função para uma campanha de Vereador/Prefeito, o erro
  é esperado, não um bug.
- `fn_decompor_meta(campanha_id, votos_total)` (048, inalterada): decompõe meta por município via
  peso IOC×eleitorado.
- Views de 049: `vw_territorio_abandonado`, `vw_eficiencia_agenda`, `vw_cobertura_lideranca` — já
  respeitam RLS por campanha (não são security definer, herdam policy das tabelas base).

## DEPENDÊNCIAS
- Tarefa 1 bloqueia 2 e 3.
- Tarefa 3 depende da edge `inteligencia-superior` já deployada (está — CHECKPOINT_33 §2).

## REGRAS PERMANENTES
1. Worktree/branch própria — não tocar a raiz enquanto outro agente estiver ativo nela.
2. Sem `--no-verify`. Segredos fora do repo (D:\...\radar.env), nunca hardcoded.
3. `situacao_diaria` e `decisoes` são imutáveis por design — não adicionar policy de update/delete
   a pretexto de "corrigir um erro depois". Erro registrado é histórico; correção é uma nova linha.
4. Toda entrega fecha só com validação independente do Claude.
