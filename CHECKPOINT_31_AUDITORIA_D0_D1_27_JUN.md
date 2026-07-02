# CHECKPOINT 31 - AUDITORIA REAL D0/D1

**Data:** 2026-06-27
**Projeto Supabase:** `oshiovjmopuyrxzborli`

## Estado confirmado no Supabase

- `tse_votacao_secao`: 7.632.606 registros.
- Migration 035 aplicada com sucesso.
- Colunas `cd_cargo`, `ds_cargo`, `status_cargo` e `sq_candidato`: presentes.
- Registros com `status_cargo=validado`: 0.
- Registros legados `cargo_desconhecido`: 7.632.606.
- `modelos_score`, `score_execucoes` e `backtest_execucoes`: presentes.
- `plan_catalog`: 4 planos trimestrais.
- `payment_orders`: presente, 0 pedidos.
- `tse_perfil_zona`: 963 registros.
- `vw_diretor_territorial_eleitoral`: presente, mas sem linhas validas ate a carga D1.

## D1 dry-run aprovado

### SP 2022 - Deputado Federal

- Linhas deduplicadas: 1.114.620.
- Rejeitadas: 0.
- Soma de votos: 22.785.931.
- Artefato: `artifacts/d1/dry_run_sp_2022_df.json`.

### SP 2024 - Vereador

- Linhas deduplicadas: 157.848.
- Rejeitadas: 0.
- Soma de votos: 21.417.790.
- Artefato: `artifacts/d1/dry_run_sp_2024_vereador.json`.

## Configuracao adicionada

- `app/scripts/audit_project_state.py`: auditoria remota read-only, sem imprimir segredos.
- `app/scripts/apply_sql_migration.py`: executor transacional restrito a migrations locais.
- Driver PostgreSQL `psycopg` instalado no Python local.

## Bloqueio operacional

O processo legado `etl_sp_2022.py` permanece ativo e usa o schema anterior para parte da carga. A carga D1 com `--commit` nao deve rodar em paralelo.

## Proxima sequencia segura

1. Confirmar encerramento do ETL legado.
2. Executar D1 2022 com `--commit`.
3. Reexecutar D1 2022 e exigir 0 novas insercoes.
4. Executar D1 2024 com `--commit`.
5. Reexecutar D1 2024 e exigir 0 novas insercoes.
6. Rodar paridade municipal com tolerancia zero.
7. Rodar consultas de qualidade.
8. Validar a view 036 e somente depois conectar o Diretor IA.

## Regra de produto

O score v0 foi reprovado no backtest e nao deve ser apresentado como previsao real. Ate o modelo v1 ser homologado, a interface deve mostrar dados historicos verificaveis ou estado indisponivel honesto.

