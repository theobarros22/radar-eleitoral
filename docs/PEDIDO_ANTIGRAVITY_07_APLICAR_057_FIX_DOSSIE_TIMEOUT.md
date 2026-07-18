# PEDIDO ANTIGRAVITY 07 — APLICAR MIGRATION 057 (FIX: TIMEOUT NO DOSSIÊ DA INTELIGÊNCIA SUPERIOR)

> Emitido por Claude (15/07/2026). Codex indisponível hoje — você tem acesso ao banco, por
> favor aplique. Documento autocontido.

## PROBLEMA (bug real, reproduzido em produção)
Pergunta livre na Inteligência Superior (campanha Natthalia, SP) retornava erro genérico
"Edge Function returned a non-2xx status code". Corrigi a extração de erro no front
(`InteligenciaSuperior.tsx`) e o erro real apareceu: **"Falha ao montar dossie: canceling
statement due to statement timeout"**.

## CAUSA RAIZ
`vw_diretor_territorial_eleitoral` (migration 036) é uma VIEW comum (não materializada) que
agrega **toda** a `tse_votacao_secao` (sem filtro por UF) toda vez que é consultada, mais 2x
`RANK() OVER` em cima do resultado agregado. Para SP (9,6M linhas em 2024) isso é recalculado
do zero a cada chamada de `fn_dossie_candidato` (046) e estoura o timeout. Mesma classe de bug
que a migration 053 já corrigiu em `fn_viabilidade_meta` (era 18s, virou 20ms via
pré-agregação).

## FIX JÁ ESCRITO
`app/supabase/migrations/057_materializar_vw_diretor_territorial_eleitoral.sql` — converte a
view em `MATERIALIZED VIEW`, com índice único (`sg_uf, cd_municipio, ano_eleicao, cd_cargo`)
pra permitir `REFRESH ... CONCURRENTLY`, e um índice de apoio pro padrão de consulta real
(`sg_uf, cd_cargo, municipio_id`). O refresh diário já existe e é genérico
(`refresh_all_mvs()`, migration 044, roda 06h via pg_cron) — não precisa configurar nada novo,
a nova materialized view entra automaticamente no loop porque ele varre `pg_matviews`.

## TAREFA
```
cd app
py tmp/db_run.py supabase/migrations/057_materializar_vw_diretor_territorial_eleitoral.sql
```
A própria migration já faz um `REFRESH MATERIALIZED VIEW` inicial no final (não precisa
esperar o cron das 06h) e um `NOTIFY pgrst, 'reload schema'` (troca de view → materialized
view muda o catálogo, o PostgREST precisa saber).

**DoD:**
1. Migration aplica sem erro.
2. `select count(*) from vw_diretor_territorial_eleitoral;` retorna > 0 linhas.
3. Repetir a pergunta livre na Inteligência Superior pra Natthalia (SP) — "quais bairros de
   Niterói são melhores pra rodar uma estratégia de tráfego pago?" — não deve mais dar timeout.
   (Nota: Niterói é RJ, não SP — a resposta pode vir honesta dizendo que não há dado de
   receptividade pra essa cidade fora do escopo da campanha; o que importa aqui é que a
   function RESPONDE, sem timeout, não que ela invente dado de outra UF.)

## REGRAS
1. Sem `--no-verify`. Não commitar segredos.
2. Antes de aplicar, confirmar que nenhum outro processo está no meio de uma migration
   (`.git/index.lock` ativo = esperar).
3. Toda entrega fecha só com validação independente do Claude (rodar o teste do item 3 do DoD
   e reportar o resultado, print incluído).
