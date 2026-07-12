# PEDIDO 02 -> ANTIGRAVITY — Diagnosticar SG_PARTIDO vazio em PR 2024 Vereador
**De:** Claude (arquiteto/revisor) · **Para:** Antigravity (executor) · **Data:** 2026-07-08
**Formato:** DIVISAO_AGENTES.md (Claude especifica -> Antigravity executa -> Claude revisa)
**Depende de:** PEDIDO 01 (concluído — trava de sanidade OK, tabela-fato populada)

## Contexto (revisão do resultado do PEDIDO 01)

Reporte do PEDIDO 01: 399 linhas na tabela-fato (1 por município do PR), soma de votos
6.660.441 batendo com a base crua (sanidade OK), **mas `sg_partido` veio vazio em 100% das
linhas** e caiu no fallback `SEM_PARTIDO` (linha 41/87 do PEDIDO_ANTIGRAVITY_01_PR.md — o
fallback é intencional e está correto; o problema é a taxa de acionamento ser 100%).

**Por que isso bloqueia produção:** o Motor Territorial v1 (migration 046,
`mv_votos_partido_zona_cargo` / `fn_territorio_v1_zonas`) calcula o IOC a partir do **share de
votos do bloco partidário** por zona. Com `sg_partido` = `SEM_PARTIDO` em 100% de PR, o modelo
fica sem sinal nenhum para esse estado — nenhuma zona teria `volume_bloco` calculável.

**Por que suspeito de bug de import, não de dado real:** toda candidatura no Brasil exige
filiação partidária por lei. É estatisticamente impossível 399 municípios × todos os candidatos
a vereador virem sem partido. O PEDIDO 01 (linha 6-8) registra que **PR entrou por um caminho de
importação diferente** do padrão (direto dos originais do TSE, não via SQLite/pipeline usado
para RJ/SP/MG) — candidato natural para um mapeamento de coluna incorreto especificamente nesse
import. Precedente no projeto: bug histórico de usar `detalhe_votacao_secao` (sem votos) no
lugar de `votacao_secao` — mesma classe de erro (arquivo/layout errado do TSE).

## OBJETIVO
1. Confirmar em qual camada `sg_partido` já está vazio: na tabela crua (`tse_votacao_secao`)
   ou só na agregação da fato.
2. Se vazio na crua: identificar o arquivo/coluna de origem usado no import de PR e comparar
   com o layout esperado.
3. Corrigir o mapeamento (se for bug) e reprocessar SÓ o recorte PR/2024/cd_cargo=13.

## PASSO 1 — Isolar a camada do problema (read-only)
```sql
SELECT sg_partido, COUNT(*) AS linhas, SUM(qt_votos) AS votos
FROM tse_votacao_secao
WHERE sg_uf='PR' AND ano_eleicao=2024 AND cd_cargo=13
GROUP BY sg_partido
ORDER BY linhas DESC
LIMIT 20;
```
- Se retornar overwhelmingly `''` ou `NULL` → **o problema está na tabela crua** (import de PR).
  Seguir para o Passo 2.
- Se retornar partidos reais (MDB, PT, PSD etc.) → o problema é só na agregação da fato
  (o COALESCE do PEDIDO 01 estaria disparando por engano); nesse caso, reportar e não seguir
  para o Passo 2 — avisar o Claude para revisar a query de agregação em vez do import.

## PASSO 2 — Identificar a origem do import de PR (só se Passo 1 confirmar vazio na crua)
1. Localizar qual script/processo populou `tse_votacao_secao` para `sg_uf='PR'` (o PEDIDO 01
   diz que foi "direto dos originais do TSE", fora do pipeline `app/scripts/data/importar_tse.py`
   usado para RJ/SP/MG — provavelmente um script ad-hoc de uma sessão anterior).
2. Nesse script/import, confirmar o **nome exato da coluna** usada para mapear `sg_partido` a
   partir do CSV de origem.
3. Imprimir o cabeçalho real do CSV bruto do TSE usado (eleição municipal 2024, Vereador, PR).
   Eleições municipais frequentemente usam layout diferente do federal (ex.: colunas de
   `votacao_candidato_munzona` podem nomear o partido de forma distinta de `votacao_secao`
   usado nas importações RJ/SP/MG) — é a hipótese principal.
4. Comparar: o script esperava `SG_PARTIDO` (ou variante) mas o arquivo real tinha outro nome/
   posição de coluna?

## PASSO 3 — Corrigir e reprocessar (só o recorte PR/2024/cd_cargo=13)
- Corrigir o mapeamento de coluna no script identificado no Passo 2.
- Limpar e reimportar **apenas** `tse_votacao_secao WHERE sg_uf='PR' AND ano_eleicao=2024 AND
  cd_cargo=13` (não mexer nas outras UFs/cargos/anos).
- Repopular a tabela-fato para esse recorte (reexecutar a query do PEDIDO 01, que é idempotente
  via `ON CONFLICT DO NOTHING` — se for para SUBSTITUIR valores já gravados como `SEM_PARTIDO`,
  usar `ON CONFLICT ... DO UPDATE` dessa vez, não `DO NOTHING`, senão o valor errado persiste).

## CRITÉRIO DE ACEITE
- `tse_votacao_secao` para PR/2024/cd_cargo=13: **≥95% das linhas com `sg_partido` não vazio**
  (tolerância mínima para os raros casos legítimos sem partido).
- Trava de sanidade (crua == fato) continua batendo em 6.660.441 após a correção.
- Distribuição de `sg_partido` na tabela-fato reflete partidos reais (MDB, PT, PSD, PL etc.),
  não mais 100% `SEM_PARTIDO`.

## REPORTE ESPERADO (devolver ao Claude)
- Resultado do Passo 1 (distribuição de `sg_partido` na crua).
- Se aplicável: script/import identificado no Passo 2 + nome da coluna incorreta + cabeçalho
  real do CSV.
- Se corrigiu: linhas reprocessadas, nova distribuição de `sg_partido` na fato, nova trava de
  sanidade.
- Veredito: **PARTIDO_OK** | **PARTIDO_DADO_REAL_SEM_PARTIDO** (se o Passo 1 mostrar que não é
  bug, é dado legítimo) | **PARTIDO_BUG_IDENTIFICADO_PENDENTE_CORRECAO**.
