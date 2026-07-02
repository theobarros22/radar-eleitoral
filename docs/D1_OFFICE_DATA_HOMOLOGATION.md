# D1_OFFICE_DATA_HOMOLOGATION — Homologação por cargo

> **CORREÇÃO (D0_D1_STATIC_REVIEW):** a fonte SQLite estava DUPLICADA 2x. Totais reais (deduplicados): SP 2022 Dep. Federal = **22.785.931**; SP 2024 Vereador = **21.417.790** (645 municípios cada). Os valores 45.571.862 / 42.835.580 citados abaixo eram o DOBRO — desconsiderar como referência.

**Data:** 2026-06-26

## VEREDITO

### `D1 BLOQUEADA — CREDENCIAL OU PERMISSÃO`

A execução ao vivo (preflight, migration 035, ETL, paridade, migration 036) **não pôde ser realizada por mim**: não tenho credencial de banco do Supabase nem rota de rede até `db.oshiovjmopuyrxzborli.supabase.co:5432`. O `.env` do projeto expõe apenas a `anon key`; as regras D1 §3 proíbem credencial em chat. **Esta execução é do Antigravity** (ou de quem tiver a conexão configurada localmente).

> Consequentemente, a **Etapa D0 permanece `IMPLEMENTADA — HOMOLOGAÇÃO NO SUPABASE PENDENTE`**. Não a marquei como aprovada: o ETL terminar sem erro não é critério (regra §20).

## O que ESTÁ pronto (Claude, sem necessidade de credencial)
- **ETL idempotente corrigido** (`import_votacao_com_cargo.py`): staging + INSERT WHERE NOT EXISTS por chave natural — reexecução insere 0 (atende §14). Sem TRUNCATE/DELETE. Dry-run por padrão.
- **Script de paridade** (`d1_parity.py`): compara por município, tolerância inteira 0, reprova se houver divergência municipal mesmo com total batendo (§12).
- **Preflight read-only** (`d1_preflight.sql`) e **qualidade** (`d1_quality.sql`).
- **Referência verificada do SQLite** (totais reais, imutáveis):
  - SP 2022 Deputado Federal: **45.571.862 votos / 645 municípios**
  - SP 2024 Vereador: **42.835.580 votos / 645 municípios**

## Ordem de execução (Antigravity)
1. Configurar `RADAR_DB_URL` localmente (fora do Git). Confirmar projeto `oshiovjmopuyrxzborli`.
2. Rodar `d1_preflight.sql` → preencher `docs/D1_PREFLIGHT_REPORT.md` + `artifacts/d1/preflight.json`. Capturar `schema_before`/`counts_before`.
3. Aplicar **035** (transacional). Validar colunas/índices. **Não aplicar 036 ainda.**
4. Dry-run do ETL para cada recorte:
   `python import_votacao_com_cargo.py --sqlite <db> --uf SP --ano 2022 --cargo "Deputado Federal"`
   `... --uf SP --ano 2024 --cargo "Vereador"`
5. Carga real com `--commit` (idempotente). Rodar **duas vezes**; 2ª execução deve inserir 0.
6. Validar recortes (votos/municípios = referência acima, tolerância 0; sem mistura de cargo; sem duplicidade).
7. `d1_parity.py` para os dois recortes → `artifacts/d1/parity_*.csv` + summary. **Exigir `PARIDADE_OK`.**
8. `d1_quality.sql` → preencher relatórios.
9. **Só então** aplicar **036** e validar que só retorna métricas históricas honestas (sem IOC/IAT/CVP/score/recomendação).
10. Testar telas sem IA (estado amigável). Não conectar a view à aplicação.

## Critério para `ETAPA D0 APROVADA`
035 aplicada · cargo presente/rastreável · 2022 e 2024 segregados · paridade por município confirmada · 2ª execução idempotente · 036 aplicada/validada · nenhuma tela com mock · nenhuma análise misturando cargos.

## Vereditos possíveis ao final da execução
`D1 APROVADA — PARIDADE CONFIRMADA` · `D1 APROVADA COM RESSALVAS` · `D1 REPROVADA — DIVERGÊNCIA DE DADOS` · `D1 BLOQUEADA — CREDENCIAL OU PERMISSÃO` · `D1 BLOQUEADA — FONTE INCOMPLETA`.
