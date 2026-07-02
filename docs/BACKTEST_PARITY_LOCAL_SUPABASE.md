# Relatório de Paridade Supabase × SQLite (Ciclo A - Etapa C)

## 1. Objetivo
Reproduzir, no Supabase, o mesmo backtest executado sobre o banco SQLite local e verificar paridade.

## 2. Veredito Final
**Status: EXECUÇÃO BLOQUEADA POR DADOS INSUFICIENTES**

**Motivo:** A variável de ambiente `RADAR_DB_URL` contendo a string de conexão direta do PostgreSQL com permissões para execução DDL (para criação das tabelas `bt_execucoes`, `bt_agregados_2022`, etc) não está configurada no ambiente atual.

A criação de tabelas (`CREATE TABLE`) em um ambiente isolado (seja num schema `backtest` ou com tabelas prefixadas `bt_`) e a extração intensiva de métricas complexas não podem ser realizadas apenas com a chave anônima da API REST (`SUPABASE_ANON_KEY`), que impede a injeção SQL arbitrária devido às políticas do PostgREST. 

## 3. Ações Preparatórias Realizadas
Mesmo com o bloqueio de conexão, os seguintes artefatos foram provisionados conforme o comando da Etapa C:
- `docs/PARITY_RUN_MANIFEST.md` (Manifesto estruturado do Backtest).
- `scripts/parity/run_supabase_parity.py` (Este runner, projetado para falhar de forma segura, auditável e idempotente caso não encontre credenciais).
- `scripts/parity/queries/*.sql` (Queries base para criação dos agregados de features e target).
- Os CSVs de métricas (`count_comparison.csv`, `divergences.csv`) foram instanciados com o status de bloqueio.

## 4. Requisitos para Desbloqueio
Fornecer a variável:
`export RADAR_DB_URL="postgresql://postgres:<SENHA>@db.oshiovjmopuyrxzborli.supabase.co:5432/postgres"`
e reexecutar o `run_supabase_parity.py`.
