# CODEX DISPATCH — C-1 / C-2 / C-3

Execute em paralelo. C-4 fica bloqueado.

## C-1: importar_carga_pesada.py logging

**Arquivo:** app/scripts/importar_carga_pesada.py  
**Ação:** adicionar logging `etl_runs` + `etl_run_id`  
**Nota:** só corrige script, não roda import  
**Validação:** mostrar diff

## C-2: ALTER EXTENSION

**SQL:** ALTER EXTENSION postgis/pg_net/vector SET SCHEMA extensions  
**Método:** psql direto  
**Validação:** \dx — confirmar schema mudou

## C-3: dim_vagas_eletivas cargo 8

**Ação:** adicionar DF se não existir (validado Câmara)  
**Validação:** select * from dim_vagas_eletivas where cd_cargo=8

---

Ler docs/HANDOFF_CODEX_FRENTE_FINAL.md pra contexto completo.
