# CHECKPOINT 18/07 — MADRUGADA

**Estado:** Claude finalizado. P0-1 + P1 destravadas. Delegação total ao Codex.

**Commit:** 78c995b (42 arquivos, migrations M-058 a M-063 aplicadas)

## FRENTE CLAUDE — CONCLUÍDA

### P0-1: calcular-scores
- **Problema:** timeout silencioso, `fn_zonas_com_votacao` nunca terminava (>25s)
- **Solução:** M-058+061+063 (pré-agregação votos/eleitorado por zona, fix de fanout no JOIN)
- **Resultado:** 183 zonas calculadas pro Beny, `territorial_v0`, tempo 0,4s
- **Status:** ✅ PRONTO

### P1: varrer-noticias  
- **Problema:** sempre resolvia "Maricá" em vez do município real
- **Solução:** M-059 (policy) + corrigir select com coluna inexistente + M-062 (index único)
- **Resultado:** "NITERÓI" resolvido, 10 notícias salvas, sem duplicação
- **Status:** ✅ PRONTO

### Edge Functions redeployadas
- `calcular-scores`: +`checkError` na RPC, +`modelo_versao` no upsert
- `varrer-noticias`: correção de resolução de município, +`checkError`, upsert em vez de insert
- Status: ✅ DEPLOYED

## RISCO NÃO RESOLVIDO

**Distribuição de scores:** 100% "bronze", sem prata/ouro/observar — variação de zonas sumiu. Causa provável: `fn_zonas_com_votacao` nunca filtrou por `cd_cargo`, denominador diluído. **Precisa "executa" Theo** se quiser escopear por cargo (mudança de lógica).

**Decisão:** marcado como P1 em CLAUDE.md — Theo decide.

## FRENTE CODEX — DELEGADA

Handoff criado: `docs/HANDOFF_CODEX_FRENTE_FINAL.md`

### Tarefas (C-1, C-2, C-3 em paralelo; C-4 bloqueado)

**C-1:** `importar_carga_pesada.py` — add logging etl_runs (script only, no import)  
**C-2:** `ALTER EXTENSION postgis/pg_net/vector SET SCHEMA extensions` (psql direto)  
**C-3:** `dim_vagas_eletivas` cargo 8 DF — add se não existir, validar  
**C-4:** Auth Settings PATCH — **BLOQUEADO**, aguarda Theo confirmar `site_url`

### Como disparar Codex

```bash
cd D:\PROJETO RADAR ELEITORAL
codex exec "Leia docs/HANDOFF_CODEX_FRENTE_FINAL.md e execute C-1, C-2, C-3. C-4 bloqueado. Cada tarefa: descrever, executar, evidencia." -C . --sandbox danger-full-access --json -o codex_output.json
```

## PRÓXIMOS PASSOS

1. **Theo:** confirmar valor de `site_url` pra liberar C-4
2. **Codex:** executar C-1/C-2/C-3
3. **Antigravity:** A-1 (LiveClock), A-2 (useSocioeconomico), A-3 (validação visual)
4. **Theo:** decidir se escopa `fn_zonas_com_votacao` por cargo (P1)

## STATUS OVERALL

- Backend: P0-1 ✅, P1 ✅, P2-3 (Codex), P3 (Codex)
- Frontend: P2-2 (Antigravity), P2-1 (Codex/Antigravity), P3 (Codex)
- Config: P1-3 (Theo), P4 (Theo - CAPTCHA, RESEND_API_KEY, Natthalia delete)

**Data de launch alvo:** 16/08/2026 ← em 29 dias
