# DIVISAO DE AGENTES — Radar Eleitoral
**Atualizado:** 2026-06-27 · Regra de coordenacao para NAO haver trabalho duplicado.

## Principio
1 artefato = 1 dono. Antes de construir, checar a pista. Nunca dois implementando a mesma coisa.
Fluxo unico: **Claude especifica -> Antigravity executa exatamente aquilo -> Claude revisa -> proximo.**

## Por que esta divisao (fatos, nao preferencia)
- Claude NAO alcanca o Supabase (DNS bloqueado no ambiente) e o mount trunca gravacoes grandes -> agente errado para executar/escrever scripts que rodam.
- Antigravity tem conexao ao banco, ambiente estavel e ja roda ETL/migrations -> agente certo para execucao.

## CLAUDE — Arquiteto + Cientista de Dados + Revisor
Dono de:
- Auditoria (codigo, dados, modelo) e revisao do que o Antigravity produz ANTES de prod.
- Metodologia: backtest, estatistica, criterios de aceite.
- Especificacao (o QUE fazer): contrato de migrations/ETL/modelo, sem entregar o arquivo que roda.
- Modelo v1 (spec matematica), documentacao, STATUS.
NAO faz: aplicar SQL, rodar ETL, criar/editar migrations ou scripts de execucao.

## ANTIGRAVITY — Engenheiro Executor
Dono de:
- Todas as migrations (arquivo .sql + aplicacao no Supabase).
- Todo ETL/loaders/download TSE e scripts .py de execucao.
- Execucao no Supabase: preflight, carga, paridade, indices, backtest com dados reais.
Reporta resultado (numeros, logs sanitizados) para Claude revisar.

## Handoff (formato do pedido)
Claude abre um "PEDIDO" com: objetivo, contrato/colunas, criterio de aceite, comando esperado.
Antigravity executa exatamente isso e devolve: o que rodou, numeros, veredito. Claude aprova ou pede ajuste.
Se um script precisa mudar, Claude descreve a mudanca em TEXTO; quem edita o arquivo e o Antigravity.

## Consequencia imediata (limpeza ja feita por Claude)
- Removidos artefatos redundantes de Claude: migration 036 (view duplicada, superada pela 039),
  037_index (indice redundante), 2 loaders de Claude (alvo/tabela errada).
- Canonico = arquitetura do Antigravity: tabela tse_resultado_municipio_partido (038),
  view vw_diretor_territorial_eleitoral (039), loader import_tse_municipio_partido.py.
- d1_parity.py repontado para a tabela canonica e consertado (estava truncado).

## Pendencias que passam a ser do Antigravity (dono da pista)
1. Versionar a 047 (FK) como arquivo de migration com o DDL EXATO aplicado (proximo numero livre).
2. Resolver colisao de numero 031 (model_versioning x tse_perfil_zona): dizer qual foi aplicada e renumerar a outra.
3. Validar d1_parity.py no ambiente dele (Claude ajustou o alvo, mas quem roda e ele).

## Pendencias que continuam com Claude
- Revisar os resultados de preflight/carga/paridade quando o Antigravity devolver.
- Backtest same-office 2018->2022 (spec) e spec do v1 — sem implementar em prod.

## Protocolo de substituicao (handoff quando um agente estiver indisponivel)
Se um agente estiver indisponivel e o outro assumir a tarefa dele:
1. Ao concluir, REPORTAR: qual tarefa era, o que foi feito, arquivos/tabelas tocados, resultado/veredito.
2. TIRAR o agente original da tarefa (marcar como reassumida) ate ele voltar — para nao haver dois no mesmo item.
3. Registrar a troca de dono no item (owner atual + owner original + motivo/hora).
4. Quando o agente original voltar, ele LE o reporte antes de tocar em qualquer coisa; nao refaz o que ja foi feito.
Regra dura: uma tarefa tem UM dono ativo por vez. Substituicao e explicita e documentada, nunca silenciosa.

---

## ATUALIZACAO 2026-07-08 — segundo track Claude (com MCP Supabase) + grao zona

Existe um SEGUNDO ambiente Claude Code neste projeto (branch `fase-3-map-clustering`), DIFERENTE
do "Claude" descrito acima. Diferenca de capacidade: este track TEM MCP do Supabase disponivel
(`apply_migration`, `execute_sql`, `deploy_edge_function` etc.) — a restricao "Claude NAO alcanca
o Supabase (DNS bloqueado)" descrita no topo deste doc vale para o Claude SANDBOXED do
CHECKPOINT_31, nao para este. Ver `CHECKPOINT_32_MOTOR_V1_ZONA_E_PEDIDO_PARTIDO.md` (raiz) para
o relato completo da descoberta e reconciliacao.

### Divisao por GRAO (nao redundante — dois graos diferentes, dois donos)
- **Municipio** (`tse_resultado_municipio_partido` mig 038 + `vw_diretor_territorial_eleitoral`
  mig 039): dono = track Antigravity/Claude-sandboxed (secoes acima). Fonte unica para respostas
  do Diretor Territorial EM GRAO MUNICIPIO. Ninguem mais reagrega isso.
- **Zona** (`mv_base_zona_cargo`, `mv_votos_partido_zona_cargo`, `fn_territorio_v1_zonas` — mig
  046): dono = track Claude Code com MCP (este). Necessario para o mapa tatico (camadas de calor
  por zona) e para a spec do Motor v1 (`MODEL_V1_SPEC.md`), que e sub-municipal. NAO existe
  equivalente canonico em grao zona hoje — nao e duplicacao, e escopo novo.
- Regra: ao construir o Diretor IA territorial (T1.4 do `PLANO_EXECUCAO_AGENTES.md`), respostas
  em grao municipio DEVEM consumir a view 039 (nao reagregar `tse_votacao_secao`); respostas em
  grao zona usam `fn_territorio_v1_zonas` (046).

### Duplicacao de pipeline de import — DECIDIDO (2026-07-08), execucao via PEDIDO 03
Investigado a fundo: `import_tse_municipio_partido.py` (Antigravity) so grava na tabela-fato
(nao duplica nada). Quem duplica com `app/scripts/data/importar_tse.py` (este track) e
`app/scripts/etl/import_votacao_com_cargo.py` (Antigravity) — os dois gravam em
`tse_votacao_secao`, mas por fontes diferentes: o de voces le de SQLite local legado (com bug de
duplicacao 2x conhecido, corrigido via DISTINCT); o meu baixa direto do CDN do TSE, que e a
propria fonte que o script de voces recomenda no comentario como "ideal".

**Decisao:** RJ/SP/MG/PR ja importados por voces ficam como estao (nao reprocessar). Para as
UFs que faltam, propus (PEDIDO 03) portar a logica de download direto-do-TSE para dentro do
padrao de import de voces (etl_runs/checksum/upsert idempotente), substituindo o caminho SQLite
dali pra frente. `app/scripts/data/importar_tse.py` NAO deve ser rodado como pipeline paralelo
— serve so de referencia para o PEDIDO 03. Aguardando resposta do Antigravity.

### PEDIDO 02 em andamento (Antigravity)
`docs/PEDIDO_ANTIGRAVITY_02_PR_PARTIDO.md` — `sg_partido` vazio em 100% de PR/2024/Vereador na
tabela-fato (`tse_resultado_municipio_partido`), suspeita de bug de mapeamento de coluna no
import de PR (que entrou por caminho fora do pipeline padrao). Bloqueia o Motor v1 (zona E
municipio) para PR ate resolver. Ver PEDIDO para diagnostico/criterio de aceite.
