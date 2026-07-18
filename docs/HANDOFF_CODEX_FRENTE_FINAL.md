# HANDOFF — CODEX FRENTE FINAL

Checkpoint Claude concluído (commit 78c995b, 18/07 madrugada): P0-1 calcular-scores + P1 varrer-noticias ambas destravadas, testadas ao vivo. Delegação total ao Codex a partir daqui.

## TAREFAS RESTANTES (do PEDIDO_CODEX_11)

### C-1: ETL auditoria (`importar_carga_pesada.py`)
**Status:** P2-3 (P2, cosmético)
**Tarefa:** adicionar logging de `etl_runs` + `etl_run_id` no `importar_carga_pesada.py`
**Motivo:** atualmente é impossível datar o reimport pelo banco — `etl_runs` nunca grava
**Ação:** não roda nenhum import, só corrige o script pro futuro (nenhum dado vai mudar)
**Evidência:** verificar `importar_carga_pesada.py` e confirmar que a correção está no arquivo

### C-2: Extensões para schema `extensions`
**Status:** P3-1 (cosmético, advisor reclama)
**Tarefa:** `ALTER EXTENSION postgis/pg_net/vector SET SCHEMA extensions`
**Pré-requisito:** M-058/059/060/061/062/063 já aplicadas (Claude terminou)
**Ação:** pode rodar em paralelo agora
**Evidência:** rodar `\dx` em psql depois da mudança, verificar se extensões mudaram de schema

### C-3: `dim_vagas_eletivas` cargo 8 (DF)
**Status:** P3-2 (cosmético, só importa se houver campanha DF)
**Tarefa:** adicionar cargo 8 em `dim_vagas_eletivas`, validado contra fonte oficial (Câmara+STF)
**Ação:** verificar se já existe linha pra DF, se não, adicionar
**Evidência:** query `select * from dim_vagas_eletivas where cd_cargo=8`

### C-4: Auth Settings PATCH (Theo precisa confirmar antes)
**Status:** P1-3, BLOQUEADO — precisa decisão do Theo
**Tarefa:** PATCH via Management API de `site_url` e `webauthn_rp_id/origins`
**Valores:** site_url = `https://radareleitoral.ia.br` (conforme?)
**Ação:** **ESPERAR aprovação explícita do Theo** antes de executar (mudança de config da conta)
**Flag:** `AGUARDANDO_DECISAO_THEO_C4`

## CONTEXTO PRÉ-REQUISITO

- RJ + PR confirmadas 100% fechadas (verificado ao vivo no banco 17/07)
- Regra permanente #1 (SP pausa) pode ser destravada, decisão é do Theo
- Regra 2 (CLAUDE.md): migrations continuam exigindo "executa" Theo
- Compilação: TanStack Start + Vercel deploy são manuais (não automáticos)

## VALIDAÇÃO ESPERADA

Para cada tarefa:
1. **Antes:** descrever o que vai fazer + como vai validar
2. **Depois:** apresentar evidência (query output, diff de arquivo, etc.)
3. **Bloqueadores:** se C-4, esperar aprovação

## ORDEM

1. C-1, C-2, C-3 em paralelo (nenhuma dependência entre elas)
2. C-4 **bloqueado** até Theo confirmar valor de `site_url`

---

**Claude está **FORA** daqui — tudo é com Codex até eu chamar de volta.**

Próximos escalos: Antigravity (A-1, A-2, A-3) + Theo (T-1, T-2, T-3, T-4).
