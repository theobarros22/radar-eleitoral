# CHECKPOINT — Migração TSE SQLite → Supabase DEV
**Data:** 2026-06-16
**Status:** MIGRAÇÃO COMPLETA ✓
**Última atualização:** 2026-06-16 20:15

---

## 1. ESTADO ATUAL

### SQLite (radar_eleitoral.db ~1GB)
| Tabela | Registros | UFs |
|--------|-----------|-----|
| candidatos | 102.382 | SP, RJ |
| locais_votacao | 187.895 | SP, RJ |
| perfil_eleitorado | 2.672.207 | SP, RJ |
| votacao_secao | 6.727.878 | SP, RJ |
| **Total** | **~9.7M** | **SP, RJ** |

**Anos disponíveis:** 2022, 2024
**Cargos:** Presidente, Governador, Senador, Dep. Federal, Dep. Estadual, Prefeito, Vereador
**Geocodificação:** 0 locais geocodificados (todos geocodificado=0)

### Supabase DEV (oshiovjmopuyrxzborli)
**URL:** https://oshiovjmopuyrxzborli.supabase.co
**Região:** sa-east-1
**Publishable Key:** sb_publishable_DwBJeZt-yNvsn9yilICuxw_HNjnX98N

Schema: 15 tabelas + 3 materialized views + 2 funções PostGIS + 7 RLS policies
Extensões: PostGIS, pg_net, uuid-ossp

---

## 2. MAPEAMENTO SQLite → Supabase

### BLOCO 1: Tabelas TSE (migração direta do SQLite)

#### candidatos → tse_candidatos
| SQLite | Supabase | Notas |
|--------|----------|-------|
| id (INTEGER) | id (UUID) | Gerar novo UUID |
| ano_eleicao | ano_eleicao (SMALLINT) | Direto |
| sg_uf | sg_uf (CHAR 2) | Direto |
| cd_municipio | cd_municipio (INT) | Direto |
| — | cd_cargo (SMALLINT) | Derivar de ds_cargo |
| ds_cargo (TEXT) | ds_cargo (VARCHAR 50) | Direto |
| nr_candidato | nr_candidato (VARCHAR 10) | Direto |
| nm_candidato | nm_candidato (VARCHAR 200) | Direto |
| nm_urna_candidato | nm_urna (VARCHAR 100) | Renomear |
| sg_partido | sg_partido (VARCHAR 20) | Direto |
| nr_partido | nr_partido (SMALLINT) | Direto |
| — | ds_situacao_candidatura | Não existe no SQLite |
| ds_sit_tot_turno | ds_sit_tot_turno | Direto |
| qt_votos_nominais | qt_votos_nominais (INT) | Direto |

**Transformações:**
- Gerar UUIDs
- Derivar cd_cargo de ds_cargo (mapear string→código)
- ds_situacao_candidatura ficará NULL

#### locais_votacao → tse_locais_votacao
| SQLite | Supabase | Notas |
|--------|----------|-------|
| id | id (UUID) | Gerar novo UUID |
| — | ano_eleicao (SMALLINT) | Fixar 2024 ou derivar |
| sg_uf | sg_uf (CHAR 2) | Direto |
| cd_municipio | cd_municipio (INT) | Direto |
| nm_municipio | nm_municipio (VARCHAR 200) | Direto |
| nr_zona | nr_zona (SMALLINT) | Direto |
| — | nr_secao (SMALLINT) | Não existe em locais, existe em votacao |
| nm_local_votacao | nm_local (VARCHAR 300) | Renomear |
| ds_endereco | ds_endereco (TEXT) | Direto |
| latitude | latitude (DECIMAL 10,7) | NULL (zero geocodificados) |
| longitude | longitude (DECIMAL 10,7) | NULL |
| — | geo (GEOGRAPHY) | Auto-calculado por trigger |
| nr_local_votacao | — | Sem correspondente direto no Supabase |
| nm_bairro | — | Sem correspondente direto |
| nr_cep | — | Sem correspondente direto |

**Transformações:**
- Gerar UUIDs
- Renomear nm_local_votacao → nm_local
- Definir ano_eleicao (usar 2024 como padrão)
- **CRÍTICO: Geocodificar 188K endereços** (latitudes/longitudes zeradas)
- Calcular qtd_secoes por agregação de votacao_secao

#### perfil_eleitorado → tse_perfil_eleitorado
| SQLite | Supabase | Notas |
|--------|----------|-------|
| id | id (UUID) | Gerar novo UUID |
| ano_eleicao | ano_eleicao (SMALLINT) | Direto |
| sg_uf | sg_uf (CHAR 2) | Direto |
| cd_municipio | cd_municipio (INT) | Direto |
| nr_zona | nr_zona (SMALLINT) | Direto |
| nr_secao | nr_secao (SMALLINT) | Direto |
| ds_faixa_etaria | ds_faixa_etaria (VARCHAR 30) | Direto |
| ds_genero | ds_genero (VARCHAR 20) | Direto |
| ds_grau_escolaridade | ds_grau_escolaridade (VARCHAR 50) | Direto |
| qt_eleitores | qt_eleitores (INT) | Direto |

**Transformações:** Apenas gerar UUIDs. Mapeamento 1:1.

#### votacao_secao → tse_votacao_secao (PARTICIONADA)
| SQLite | Supabase | Notas |
|--------|----------|-------|
| id | id (UUID) | Gerar novo UUID |
| ano_eleicao | ano_eleicao (SMALLINT) | Determina partição (2022/2024) |
| — | nr_turno (SMALLINT) | Não existe no SQLite, default 1 |
| sg_uf | sg_uf (CHAR 2) | Direto |
| cd_municipio | cd_municipio (INT) | Direto |
| nr_zona | nr_zona (SMALLINT) | Direto |
| nr_secao | nr_secao (SMALLINT) | Direto |
| nr_votavel | nr_candidato (VARCHAR 10) | Renomear |
| nm_votavel | nm_candidato (VARCHAR 200) | Renomear |
| sg_partido | sg_partido (VARCHAR 20) | Direto |
| qt_votos | qt_votos (INT) | Direto |
| sq_candidato | — | Não existe no Supabase |
| nr_partido | — | Não existe no Supabase |
| ds_cargo | — | Não existe no Supabase |
| nm_municipio | — | Não existe no Supabase |
| nr_local_votacao | — | Não existe no Supabase |

**Transformações:**
- Gerar UUIDs
- Renomear nr_votavel → nr_candidato, nm_votavel → nm_candidato
- nr_turno = 1 (default)
- Dados vão para partições: tse_votacao_2022 e tse_votacao_2024
- **6.7M registros — precisa de batch processing**

### BLOCO 2: Tabelas SEM dados no SQLite (fontes externas)
| Tabela Supabase | Fonte | Prioridade |
|-----------------|-------|-----------|
| tse_prestacao_contas | TSE Open Data | P2 |
| ibge_municipios | IBGE API/CSV | **P1** (dependência de correspondência) |
| municipios_correspondencia | TSE↔IBGE mapping | **P1** |
| ibge_indicadores | IBGE Cidades | P3 |
| datasus_indicadores | DATASUS TabNet | P3 |

### BLOCO 3: Tabelas de aplicação (criadas pelo sistema)
| Tabela | Criada por | Quando |
|--------|-----------|--------|
| campanhas | Usuário no onboarding | Runtime |
| candidato_perfil | IA (Gemini) | Pós-onboarding |
| campanha_territorios | Seleção do usuário | Runtime |
| scores_territoriais | Edge Function calcular-scores | Pós-dados TSE |
| recomendacoes | IA (Gemini) | Pós-scores |
| relatorios | Sistema | Sob demanda |
| inteligencia_territorial | Edge Function varrer-noticias | Contínuo |

### Materialized Views (dependem dos dados TSE)
- **mv_espectro_zona** — espectro ideológico por zona (ESQUERDA/CENTRO/DIREITA/OUTRO)
- **mv_perfil_zona** — perfil demográfico agregado por zona
- **mv_resumo_municipio** — resumo de votos/zonas/seções por município

---

## 3. PROBLEMAS CRÍTICOS

### P1: GEOCODIFICAÇÃO (188K endereços)
- Zero locais geocodificados no SQLite
- Sem lat/lng, o mapa do Radar não funciona
- fn_locais_no_raio depende de `geo IS NOT NULL`
- **Opções:**
  1. API Google Geocoding (~$5/1000 requests = ~$940 para 188K) — caro
  2. API Nominatim/OpenStreetMap (grátis, rate limit 1/seg = ~52h)
  3. IBGE API para coordenadas de municípios (parcial, sem endereço exato)
  4. Dados TSE já geocodificados de fonte alternativa
  5. Geocodificar em batches via CEP (mais rápido, menos preciso)

### P2: DADOS LIMITADOS A SP E RJ
- SQLite tem apenas 2 UFs
- Brasil tem 27 UFs
- Para MVP: SP e RJ cobrem ~42M eleitores, viável para validação
- Para produção: precisa de dados de todos os estados

### P3: VOLUME DE DADOS (6.7M votacao_secao)
- Supabase free tier: limite de linhas/storage
- Inserção via REST API é lenta para milhões
- **Solução:** pg_dump/pg_restore via connection string direto ou CSV COPY

### P4: cd_cargo AUSENTE
- SQLite tem ds_cargo (string) mas não cd_cargo (código numérico)
- Supabase exige cd_cargo NOT NULL
- **Solução:** tabela de mapeamento ds_cargo → cd_cargo

---

## 4. PLANO DE MIGRAÇÃO (Ordem de Execução)

### Fase 1: Preparação (sem dados)
1. Criar tabela de mapeamento cd_cargo ↔ ds_cargo
2. Gerar arquivo ibge_municipios via IBGE API para SP e RJ
3. Gerar municipios_correspondencia TSE↔IBGE

### Fase 2: Migração core (4 tabelas TSE)
1. **tse_candidatos** — 102K registros (pequeno, primeiro)
2. **tse_locais_votacao** — 188K registros (sem geocodificação por ora)
3. **tse_perfil_eleitorado** — 2.7M registros (batch)
4. **tse_votacao_secao** — 6.7M registros (batch, particionado)

### Fase 3: Pós-migração
1. REFRESH MATERIALIZED VIEW mv_espectro_zona
2. REFRESH MATERIALIZED VIEW mv_perfil_zona
3. REFRESH MATERIALIZED VIEW mv_resumo_municipio
4. Validar contagens

### Fase 4: Geocodificação (paralela)
1. Geocodificar locais por CEP via API gratuita
2. Atualizar lat/lng na tse_locais_votacao
3. Trigger auto-preenche coluna `geo`

---

## 5. MÉTODO DE MIGRAÇÃO

### Opção A: Script Python com Supabase REST API
- Lento para milhões de registros
- Fácil de implementar
- Rate limiting do Supabase

### Opção B: CSV → psql COPY (RECOMENDADA)
- Exportar SQLite → CSV
- Conectar direto ao PostgreSQL via connection string
- COPY FROM CSV (bulk insert nativo, ordens de magnitude mais rápido)
- Precisa da connection string do Supabase (Settings > Database)

### Opção C: pg_dump format
- Gerar SQL INSERTs e executar via psql
- Moderadamente rápido

**MÉTODO USADO:** Opção B — CSV → psql COPY via psycopg2 direto.

---

## 6. RESULTADO DA MIGRAÇÃO (2026-06-16)

### Validação Final
| Tabela/View | Registros | Status |
|-------------|-----------|--------|
| tse_candidatos | 102.382 | ✅ OK |
| tse_locais_votacao | 187.895 | ✅ OK |
| tse_perfil_eleitorado | 2.672.207 | ✅ OK |
| tse_votacao_secao | 6.727.878 | ✅ OK |
| mv_espectro_zona | 7.190 | ✅ OK |
| mv_perfil_zona | 90.663 | ✅ OK |
| mv_resumo_municipio | 1.474 | ✅ OK (tabela regular) |
| **TOTAL** | **~9.79M** | **✅ MIGRAÇÃO COMPLETA** |

### Decisões Técnicas
- **mv_resumo_municipio** foi convertida de MATERIALIZED VIEW para tabela regular (COUNT(DISTINCT) em 6.7M rows excedia timeout do Micro tier)
- **mv_perfil_zona** unique index corrigido para incluir cd_municipio (múltiplos municípios compartilham mesma zona)
- **nr_secao** alterada para nullable (votos de legenda não têm seção específica)
- **Conexão direta** (db.oshiovjmopuyrxzborli.supabase.co:5432) usada em vez do pooler

### Problemas Resolvidos
- ✅ P3 (Volume): COPY via psycopg2 funcionou para 9.7M registros
- ✅ P4 (cd_cargo): Mapeamento ds_cargo→cd_cargo aplicado nos CSVs

### Problemas Pendentes
- ✅ P1 (Geocodificação): 187.895 locais geocodificados (100%) via centróides IBGE
- ⚠️ P2 (UFs): Apenas SP e RJ — suficiente para MVP

---

## 8. GEOCODIFICAÇÃO (2026-06-16)

### Método
- Fonte: centróides municipais do IBGE (dataset kelvins/municipios-brasileiros)
- Correspondência: TSE cd_municipio → IBGE codigo_ibge (betafcc/Municipios-Brasileiros-TSE)
- Precisão: nível municipal (todos os locais do mesmo município compartilham o centróide)
- Trigger `trg_locais_geo` auto-calculou coluna `geo GEOGRAPHY(POINT, 4326)` a partir de lat/lng

### Resultado
| Métrica | Valor |
|---------|-------|
| Total locais | 187.895 |
| Com lat/lng | 187.895 (100%) |
| Com geo (PostGIS) | 187.895 (100%) |
| Municípios cobertos | 737/737 (100%) |
| SP | 148.063 locais, 645 municípios |
| RJ | 39.832 locais, 92 municípios |
| ST_DWithin 50km SP centro | 85.093 locais |

### Limitação conhecida
- Precisão municipal (não endereço exato). Para MVP é suficiente.
- Melhoria futura: geocodificar por CEP (11.091 CEPs distintos) para precisão de bairro/rua.

---

## 7. CONEXÕES ENTRE PROJETOS

### Sinal Verde (bright-program-pal) — PROD
- **Supabase:** fyhkwasvxvbmxajvhivf
- **Deploy:** sinalverde.ia.br (Vercel)
- **Status:** Commitado e deployado ✅

### Radar Eleitoral — DEV
- **Supabase:** oshiovjmopuyrxzborli
- **Deploy:** radareleitoral.ia.br (Vercel)
- **Status:** Dados TSE migrados, geocodificação pendente

---

## 7. PRÓXIMAS AÇÕES IMEDIATAS

- [ ] Definir método de migração (REST API vs COPY vs psql)
- [ ] Criar script de mapeamento ds_cargo → cd_cargo
- [ ] Migrar tse_candidatos (102K — teste do pipeline)
- [ ] Migrar tse_locais_votacao (188K — sem lat/lng por ora)
- [ ] Migrar tse_perfil_eleitorado (2.7M — batch)
- [ ] Migrar tse_votacao_secao (6.7M — batch)
- [ ] Refresh materialized views
- [ ] Validar dados migrados
- [ ] Decidir estratégia de geocodificação
- [ ] Carregar ibge_municipios + correspondência
