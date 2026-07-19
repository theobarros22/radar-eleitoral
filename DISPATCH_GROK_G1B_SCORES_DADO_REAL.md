# DISPATCH GROK - G1b: scores com comparecimento REAL do TSE (v2 da 075)

Origem: continuação do G1 do `DISPATCH_GROK_RJ_PRECISAO.md`. A C2 do Codex entregou a infraestrutura do dado real: migration `079_tse_comparecimento_zona_real.sql` (tabela `tse_comparecimento_zona`) e `scripts/import_tse_comparecimento_rj_2022.py` (importador com validação contra agregados oficiais). Inventário completo em `AUDITORIA_SENIOR/C2_INVENTARIO_COMPARECIMENTO.md`.

## PRÉ-REQUISITO (Theo, antes de colar este dispatch no Grok)
1. Aplicar a 079 no SQL Editor (+ `get_advisors`).
2. Rodar o importador: primeiro o dry-run de auditoria, depois `--commit` (comandos no final do C2_INVENTARIO). Sem isso a tabela está vazia e o Grok não tem o que consumir.

## Tarefa única do Grok

**Reescrever a 075 (pode ser como `080_scores_comparecimento_real_v2.sql` que substitui a 075 em quarentena - a 075 NÃO deve mais ser aplicada) para que o pipeline de scores use o dado REAL:**

1. Fonte: `tse_comparecimento_zona` com filtro EXATO indicado pelo Codex: `ano=2022`, `cd_eleicao=546`, `turno=1`, trânsito excluído. **Proibido**: derivar abstenção por subtração (eleitorado - votos), manter qualquer resquício do 80/20, ou somar anos/turnos.
2. Juntar por `(sg_uf, cd_municipio, nr_zona)` com a pré-agregação de eleitores POR ANO (a 075 original já desenhou `tse_eleitores_zona` com `ano_eleicao` - aproveitar essa parte, que está correta).
3. Zona sem linha em `tse_comparecimento_zona` → comparecimento/abstenção NULL e o componente sai da fórmula daquela zona (renormalizar pesos), nunca inventar valor. `explicacao.fonte` fica honesta: `tse_comparecimento` quando real; sem componente = declarar no campo `componentes`.
4. **Fechar a observação do gate na 079**: definir RLS/grants da `tse_comparecimento_zona` explicitamente (dado TSE público agregado - sugerido: RLS habilitada com SELECT para `authenticated`; escrita só service_role). Incluir na mesma migration.
5. Ajustar `calcular-scores/index.ts` no que a troca de fonte exigir (mínimo necessário).
6. Regenerar `AUDITORIA_SENIOR/G1_ANTES_DEPOIS_SCORES.sql` comparando: fórmula ATUAL de produção × v2 com dado real, nos 92 municípios/183 zonas RJ do Beny.

## Regras (as mesmas de sempre)
Nada aplicado no banco; migration é arquivo. Não tocar nos arquivos não commitados do Theo. `npx tsc --noEmit` exit 0. Reportar com evidência arquivo:linha.

## Aceite (quem dá é o Codex-Analista, via PLANO_SUCESSAO_FABLE_PARA_CODEX.md)
- Nenhum número sintético em nenhuma zona; NULL tratado por renormalização declarada.
- Filtros exatos (2022/546/turno 1/sem trânsito) verificáveis no SQL.
- RLS/grants da tabela nova definidos.
- Comparativo antes×depois pronto para o Theo rodar e o analista aprovar ANTES do apply.
