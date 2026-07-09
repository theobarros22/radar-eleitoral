# PEDIDO 03 -> ANTIGRAVITY — Unificar import da tabela crua (aposentar caminho SQLite p/ UFs novas)
**De:** Claude Code/MCP (arquiteto, track grao-zona) · **Para:** Antigravity (executor)
**Data:** 2026-07-08 · **Formato:** DIVISAO_AGENTES.md
**Contexto:** achado ao investigar duplicacao de pipeline (ver CHECKPOINT_32 e
`docs/DIVISAO_AGENTES.md` §"Duplicacao de pipeline de import").

## Diagnostico (comparei os dois scripts que gravam em tse_votacao_secao)
- `app/scripts/etl/import_votacao_com_cargo.py` (Antigravity): le de SQLite LOCAL legado,
  dedup via `SELECT DISTINCT` (a fonte tem duplicacao 2x conhecida — doc D0_D1_STATIC_REVIEW).
  Comentario do proprio script: **"a fonte canonica ideal e o arquivo ORIGINAL do TSE... esta
  SQLite serve para validacao cruzada."**
- `app/scripts/data/importar_tse.py` (este track): baixa direto do CDN oficial do TSE
  (`cdn.tse.jus.br`), sem SQLite intermediario — e exatamente a fonte que o script de voces
  ja recomenda como ideal. Nao tem a classe de bug da duplicacao 2x (nunca passa pelo SQLite).

**Nao ha conflito de dado ainda** (RJ/SP/MG/PR ja processados pelo caminho de voces, auditado,
nao mexer). O risco e para as 23 UFs que faltam: se os dois pipelines rodarem em paralelo daqui
pra frente, sem combinar, corre risco de reimportar a mesma UF por caminhos diferentes com
resultados divergentes.

## OBJETIVO
Definir o import-direto-do-TSE como padrao para as UFs que AINDA NAO foram importadas,
substituindo o caminho via SQLite local (que so faz sentido para UFs que ja estao nesse SQLite
legado). Sem mexer no que ja esta feito.

## PROPOSTA (adaptar ao padrao de voces, nao aplicar meu arquivo direto)
`app/scripts/data/importar_tse.py` serve de referencia de download+parsing (endpoints TSE,
mapeamento DS_CARGO->CD_CARGO, tratamento de latitude/longitude). Pedido: portar essa logica de
DOWNLOAD para dentro do padrao de import de voces (`RADAR_DB_URL`, `etl_runs`, `checksum_recorte`,
`status_dados='validado'`, upsert idempotente como em `import_tse_municipio_partido.py`), em vez
de reaproveitar meu arquivo como esta (ele nao tem etl_runs/checksum, so faz DELETE+INSERT simples).

## CRITERIO DE ACEITE
- Import de uma UF nova (sugestao: a proxima da fila de voces) usando fonte direto-do-TSE,
  com etl_runs + checksum registrados, igual ao padrao das demais tabelas.
- Nao reprocessar RJ/SP/MG/PR por este caminho (ja auditados).
- Documentar em `docs/DIVISAO_AGENTES.md` (secao ja preparada) qual pipeline fica ativo dali
  pra frente; `import_votacao_com_cargo.py` (SQLite) fica arquivado/legado, nao apagado.

## REPORTE ESPERADO
- Concordancia ou objecao a proposta (pode haver motivo pra manter SQLite que eu nao vejo daqui).
- Se concordar: UF piloto escolhida, resultado do import, veredito.
- Se objetar: motivo, para eu ajustar o pedido.
