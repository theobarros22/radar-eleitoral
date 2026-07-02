# HANDOFF RADAR ELEITORAL 2026-06-28

Workspace: `C:\Users\Theo Barros\Claude\Projects\RADAR ELEITORAL`
App: `C:\Users\Theo Barros\Claude\Projects\RADAR ELEITORAL\app`
Projeto Supabase: `oshiovjmopuyrxzborli`
Dominio: `https://radareleitoral.ia.br`

## Objetivo desta rodada

Eliminar respostas genéricas, bloquear fallback falso e deixar o Radar dependente apenas de dados reais e cobertura validada.

## O que foi feito

### 1. Remoção de fallback fake na interface

Arquivos:
- `app/src/hooks/useCampanha.ts`
- `app/src/hooks/useRedesSociais.ts`
- `app/src/routes/concorrencia/index.tsx`
- `app/src/routes/narrativas/index.tsx`
- `app/src/routes/mapa/index.tsx`
- `app/src/routes/monitoramento/index.tsx`
- `app/src/routes/auditoria/index.tsx`
- `app/src/routes/copilot/index.tsx`
- `app/src/routes/warroom/index.tsx`
- `app/src/hooks/useWarRoom.ts`
- `app/src/hooks/useTerritoriosReais.ts`
- `app/src/components/radar/EspectroZona.tsx`

Resumo:
- removidos fallbacks de campanha e redes sociais
- concorrencia, narrativas, mapa, auditoria e war room passaram a depender de dados reais
- mapeamento de territorios deixou de usar coordenadas aleatorias
- o copilot ficou condicionado ao roteador real

### 2. Roteador interno endurecido

Arquivo:
- `app/supabase/functions/radar-command-router/index.ts`

Resumo:
- cobertura passou a exigir base real
- queries de reputacao foram ajustadas para colunas corretas
- filtros territoriais foram aplicados por municipio
- resposta final deixou de depender de reescrita generativa
- casos sem dados suficientes agora retornam insuficiencia honesta

### 3. Base real para consultas eleitorais

Arquivos:
- `app/supabase/migrations/038_real_electoral_municipality_aggregate.sql`
- `app/supabase/migrations/039_real_electoral_director_view.sql`
- `app/scripts/etl/import_tse_municipio_partido.py`
- `app/scripts/apply-sql-migration.py`

Resumo:
- criada tabela agregada compacta por municipio/partido
- criada view do diretor usando agregacao real
- criado importador idempotente a partir do SQLite local
- criado aplicador de migracao via `RADAR_DB_URL`

### 4. Auditoria e guardas

Arquivos:
- `app/scripts/audit-data-reality.mjs`
- `app/scripts/verify-real-data-guards.mjs`
- `app/scripts/audit-db-activity.py`
- `app/package.json`

Resumo:
- auditoria live do Supabase para cobertura e origem dos dados
- guardas estaticos para impedir regressao de fake data nos arquivos criticos
- script de atividade do DB para diagnosticar bloqueios e queries longas
- novos scripts expostos no `package.json`

## Verificacoes concluidas

- `npm run verify:real-data` passou
- `npm run build` passou
- `npx supabase functions deploy radar-command-router --project-ref oshiovjmopuyrxzborli` foi executado com sucesso

## Estado dos dados

### Supabase

Auditado em tempo real:
- campanha Demo Candidato SP ativa sem scores relevantes
- campanha Natthalia Paccola ativa com scores territoriais, intel e sem social/reputation
- `tse_votacao_secao` com 7.632.606 linhas
- `tse_locais_votacao` com 634.959 linhas
- `scores_territoriais` com 1.608 linhas
- `inteligencia_territorial` com 11 linhas

### SQLite local

Banco `radar_eleitoral.db` verificado com dados cargo-aware e agregacoes reais:
- DF 2022: 1.114.620 linhas
- DE 2022: 1.500.720 linhas
- Vereador 2024: 157.848 linhas

## Bloqueio atual

Existe uma query longa ativa no Supabase com `INSERT INTO tse_votacao_secao ... SELECT ...` que estava em andamento durante as migracoes. Isso pode manter locks e impedir a aplicacao imediata da tabela/view agregada.

## Proximo passo para outro agente

1. Monitorar a query longa ate concluir.
2. Aplicar `038_real_electoral_municipality_aggregate.sql`.
3. Rodar os imports agregados do SQLite para a tabela nova.
4. Aplicar `039_real_electoral_director_view.sql`.
5. Reexecutar `npm run audit:data`.
6. Fazer teste funcional no copilot com pergunta territorial real.

## Arquivos mais importantes desta rodada

- `C:\Users\Theo Barros\Claude\Projects\RADAR ELEITORAL\app\supabase\functions\radar-command-router\index.ts`
- `C:\Users\Theo Barros\Claude\Projects\RADAR ELEITORAL\app\src\routes\copilot\index.tsx`
- `C:\Users\Theo Barros\Claude\Projects\RADAR ELEITORAL\app\src\routes\auditoria\index.tsx`
- `C:\Users\Theo Barros\Claude\Projects\RADAR ELEITORAL\app\src\routes\mapa\index.tsx`
- `C:\Users\Theo Barros\Claude\Projects\RADAR ELEITORAL\app\src\routes\narrativas\index.tsx`
- `C:\Users\Theo Barros\Claude\Projects\RADAR ELEITORAL\app\src\hooks\useTerritoriosReais.ts`

