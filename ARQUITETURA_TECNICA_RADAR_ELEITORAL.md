# ARQUITETURA TECNICA — RADAR ELEITORAL IA
## Documento Definitivo de Arquitetura

> **Para qualquer IA/dev:** Este e o documento tecnico de referencia. Todas decisoes aqui sao definitivas salvo revisao explicita do Theo.
> **Data:** 11/06/2026 | **Versao:** 1.0 | **Confidencial**

---

# 1. VISAO GERAL DA ARQUITETURA

```
                    ┌─────────────────────────────────────┐
                    │           FRONTEND (Vercel)          │
                    │  TanStack Start + React 19 + TS     │
                    │  Leaflet + shadcn/ui + Tailwind v4  │
                    └──────────────┬──────────────────────┘
                                   │ HTTPS
                    ┌──────────────▼──────────────────────┐
                    │         API LAYER (Supabase)         │
                    │  Edge Functions (Deno) + PostgREST   │
                    │  Auth (JWT) + RLS + Realtime         │
                    └──────────────┬──────────────────────┘
                                   │
          ┌────────────────────────┼────────────────────────┐
          │                        │                        │
┌─────────▼──────────┐  ┌─────────▼──────────┐  ┌─────────▼──────────┐
│   PostgreSQL 15    │  │   Edge Functions   │  │   Supabase Storage │
│   + PostGIS 3.4    │  │   (Workers)        │  │   (PDFs, exports)  │
│   Dados eleitorais │  │   Motor IA (Gemini)│  │                    │
│   Scores           │  │   Jobs de coleta   │  │                    │
│   Recomendacoes    │  │   Calculo scores   │  │                    │
└────────────────────┘  └────────────────────┘  └────────────────────┘
```

**Stack definitiva:**

| Camada | Tecnologia | Justificativa |
|---|---|---|
| Frontend | TanStack Start v1 + React 19 + TypeScript + Vite 7 | Ja usado no modulo Auditoria |
| UI | Tailwind v4 + shadcn/ui | Consistencia com Auditoria |
| Mapas | Leaflet + OpenStreetMap + Leaflet.heat | Gratuito, sem API key, PostGIS nativo |
| Backend | Supabase (PostgREST + Edge Functions + Auth + RLS) | Ja configurado (Project: fiukmjkixjdiomkcbdat) |
| Banco | PostgreSQL 15 + PostGIS 3.4 (Supabase) | Queries espaciais nativas, escala |
| IA | Gemini 2.5 Flash | Custo baixo, contexto grande, portugues |
| Storage | Supabase Storage | PDFs, exports |
| Hosting | Vercel | Ja configurado para Auditoria |
| Cron | Supabase pg_cron + Edge Functions scheduled | Sem infra extra |

---

# 2. BANCO DE DADOS — PostgreSQL + PostGIS

## 2.1 Decisoes de Design

1. **Migrar SQLite → PostgreSQL Supabase.** O SQLite atual (980MB, 9.6M registros) serve para prototipagem. PostgreSQL com PostGIS e obrigatorio para queries espaciais em producao.
2. **Particionar votacao_secao por ano_eleicao.** Tabela maior (6.7M registros), cresce a cada eleicao.
3. **Materialized views para scores.** IOC/IAT/CVP sao calculados sob demanda e cacheados.
4. **Multi-tenant via campaign_id + RLS.** Cada usuario ve apenas dados da sua campanha. Dados TSE/IBGE sao compartilhados (publicos).
5. **Geografia como GEOGRAPHY(POINT, 4326).** Permite ST_DWithin em metros direto.

## 2.2 Schema Completo

### Extensoes

```sql
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pg_trgm;  -- busca fuzzy de municipios
CREATE EXTENSION IF NOT EXISTS pg_cron;  -- jobs agendados
```

### Bloco 1 — Dados Eleitorais (TSE) [PUBLICOS, COMPARTILHADOS]

```sql
-- Candidatos historicos (todas eleicoes importadas)
CREATE TABLE tse_candidatos (
    id BIGSERIAL PRIMARY KEY,
    ano_eleicao SMALLINT NOT NULL,
    sg_uf CHAR(2) NOT NULL,
    cd_municipio INT,
    nm_municipio VARCHAR(100),
    sq_candidato BIGINT NOT NULL,
    nr_candidato SMALLINT,
    nm_urna_candidato VARCHAR(100),
    nm_candidato VARCHAR(200),
    nr_partido SMALLINT,
    sg_partido VARCHAR(20),
    ds_cargo VARCHAR(50),
    ds_sit_tot_turno VARCHAR(50),
    qt_votos_nominais INT DEFAULT 0,
    UNIQUE(ano_eleicao, sq_candidato)
);
CREATE INDEX idx_tse_cand_uf_ano ON tse_candidatos(sg_uf, ano_eleicao);
CREATE INDEX idx_tse_cand_partido ON tse_candidatos(sg_partido, ano_eleicao);
CREATE INDEX idx_tse_cand_municipio ON tse_candidatos(cd_municipio, ano_eleicao);

-- Votacao por secao (particionada por ano)
CREATE TABLE tse_votacao_secao (
    id BIGSERIAL,
    ano_eleicao SMALLINT NOT NULL,
    sg_uf CHAR(2) NOT NULL,
    cd_municipio INT NOT NULL,
    nm_municipio VARCHAR(100),
    nr_zona SMALLINT NOT NULL,
    nr_secao SMALLINT NOT NULL,
    nr_local_votacao INT,
    sq_candidato BIGINT,
    nr_votavel INT,
    nm_votavel VARCHAR(100),
    nr_partido SMALLINT,
    sg_partido VARCHAR(20),
    qt_votos INT NOT NULL DEFAULT 0,
    ds_cargo VARCHAR(50),
    PRIMARY KEY (id, ano_eleicao)
) PARTITION BY LIST (ano_eleicao);

CREATE TABLE tse_votacao_secao_2022 PARTITION OF tse_votacao_secao FOR VALUES IN (2022);
CREATE TABLE tse_votacao_secao_2024 PARTITION OF tse_votacao_secao FOR VALUES IN (2024);
CREATE TABLE tse_votacao_secao_2018 PARTITION OF tse_votacao_secao FOR VALUES IN (2018);
CREATE TABLE tse_votacao_secao_2020 PARTITION OF tse_votacao_secao FOR VALUES IN (2020);

CREATE INDEX idx_votacao_zona_secao ON tse_votacao_secao(nr_zona, nr_secao);
CREATE INDEX idx_votacao_partido ON tse_votacao_secao(sg_partido);
CREATE INDEX idx_votacao_municipio ON tse_votacao_secao(cd_municipio, ano_eleicao);
CREATE INDEX idx_votacao_cargo ON tse_votacao_secao(ds_cargo, ano_eleicao);

-- Locais de votacao (com geografia)
CREATE TABLE tse_locais_votacao (
    id BIGSERIAL PRIMARY KEY,
    sg_uf CHAR(2) NOT NULL,
    cd_municipio INT NOT NULL,
    nm_municipio VARCHAR(100),
    nr_zona SMALLINT NOT NULL,
    nr_local_votacao INT NOT NULL,
    nm_local_votacao VARCHAR(200),
    ds_endereco VARCHAR(300),
    nm_bairro VARCHAR(100),
    nr_cep VARCHAR(10),
    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    coordenadas GEOGRAPHY(POINT, 4326),
    geocodificado BOOLEAN DEFAULT FALSE,
    qt_eleitores INT DEFAULT 0,  -- total eleitores neste local
    UNIQUE(sg_uf, nr_zona, nr_local_votacao)
);
CREATE INDEX idx_locais_geo ON tse_locais_votacao USING GIST(coordenadas);
CREATE INDEX idx_locais_municipio ON tse_locais_votacao(cd_municipio);
CREATE INDEX idx_locais_zona ON tse_locais_votacao(nr_zona);
CREATE INDEX idx_locais_bairro ON tse_locais_votacao(nm_bairro);

-- Perfil do eleitorado por secao
CREATE TABLE tse_perfil_eleitorado (
    id BIGSERIAL PRIMARY KEY,
    ano_eleicao SMALLINT NOT NULL,
    sg_uf CHAR(2) NOT NULL,
    cd_municipio INT NOT NULL,
    nr_zona SMALLINT NOT NULL,
    nr_secao SMALLINT NOT NULL,
    ds_faixa_etaria VARCHAR(50),
    ds_grau_escolaridade VARCHAR(100),
    ds_genero VARCHAR(20),
    qt_eleitores INT NOT NULL DEFAULT 0
);
CREATE INDEX idx_perfil_zona ON tse_perfil_eleitorado(nr_zona, nr_secao);
CREATE INDEX idx_perfil_municipio ON tse_perfil_eleitorado(cd_municipio, ano_eleicao);

-- Prestacao de contas
CREATE TABLE tse_prestacao_contas (
    id BIGSERIAL PRIMARY KEY,
    ano_eleicao SMALLINT NOT NULL,
    sg_uf CHAR(2) NOT NULL,
    sq_candidato BIGINT,
    nm_candidato VARCHAR(200),
    sg_partido VARCHAR(20),
    ds_cargo VARCHAR(50),
    vr_receita DECIMAL(15,2) DEFAULT 0,
    vr_despesa DECIMAL(15,2) DEFAULT 0
);
```

### Bloco 2 — Dados Territoriais (IBGE) [PUBLICOS, COMPARTILHADOS]

```sql
-- Municipios com indicadores IBGE
CREATE TABLE ibge_municipios (
    cd_municipio INT PRIMARY KEY,       -- codigo IBGE (7 digitos)
    cd_municipio_tse INT,               -- codigo TSE (5 digitos) — FK de ligacao
    nm_municipio VARCHAR(100) NOT NULL,
    sg_uf CHAR(2) NOT NULL,
    populacao INT,
    populacao_ano SMALLINT,
    area_km2 DECIMAL(12,3),
    densidade_demografica DECIMAL(10,2),
    idh DECIMAL(5,4),
    idh_ano SMALLINT,
    pib_per_capita DECIMAL(12,2),
    renda_media DECIMAL(10,2),
    taxa_urbanizacao DECIMAL(5,2),
    taxa_alfabetizacao DECIMAL(5,2),
    coordenadas GEOGRAPHY(POINT, 4326), -- centroide do municipio
    geometria GEOGRAPHY(MULTIPOLYGON, 4326), -- contorno (opcional, pesado)
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_ibge_mun_tse ON ibge_municipios(cd_municipio_tse);
CREATE INDEX idx_ibge_mun_uf ON ibge_municipios(sg_uf);
CREATE INDEX idx_ibge_mun_geo ON ibge_municipios USING GIST(coordenadas);

-- Indicadores sociais por municipio (multiplos anos)
CREATE TABLE ibge_indicadores (
    id BIGSERIAL PRIMARY KEY,
    cd_municipio INT NOT NULL REFERENCES ibge_municipios(cd_municipio),
    ano SMALLINT NOT NULL,
    indicador VARCHAR(50) NOT NULL,     -- 'idh', 'renda_media', 'gini', 'escolaridade_media'
    valor DECIMAL(15,4),
    fonte VARCHAR(50),                  -- 'censo_2022', 'pnad_2024', etc
    UNIQUE(cd_municipio, ano, indicador)
);
```

### Bloco 3 — Ambiente Publico [POR CAMPANHA]

```sql
-- Noticias locais coletadas
CREATE TABLE noticias_locais (
    id BIGSERIAL PRIMARY KEY,
    cd_municipio INT,
    sg_uf CHAR(2),
    titulo VARCHAR(500) NOT NULL,
    resumo TEXT,
    url VARCHAR(1000),
    fonte VARCHAR(100),                 -- 'g1', 'portal_local', 'google_news'
    tema VARCHAR(100),                  -- classificado por IA: 'seguranca', 'saude', 'educacao'
    sentimento VARCHAR(20),             -- 'positivo', 'negativo', 'neutro'
    relevancia_score DECIMAL(3,2),      -- 0.00 a 1.00
    data_publicacao DATE,
    coletado_em TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_noticias_mun ON noticias_locais(cd_municipio);
CREATE INDEX idx_noticias_tema ON noticias_locais(tema);
CREATE INDEX idx_noticias_data ON noticias_locais(data_publicacao DESC);

-- Google Trends por regiao
CREATE TABLE google_trends (
    id BIGSERIAL PRIMARY KEY,
    termo VARCHAR(200) NOT NULL,
    sg_uf CHAR(2),
    cd_municipio INT,                   -- NULL = nivel estadual
    interesse_relativo SMALLINT,        -- 0-100
    periodo_inicio DATE,
    periodo_fim DATE,
    categoria VARCHAR(100),
    coletado_em TIMESTAMPTZ DEFAULT NOW()
);

-- Anuncios politicos observados (Meta Ad Library)
CREATE TABLE meta_anuncios_politicos (
    id BIGSERIAL PRIMARY KEY,
    ad_id VARCHAR(50),
    pagina_nome VARCHAR(200),
    pagina_id VARCHAR(50),
    conteudo_resumo TEXT,
    gasto_min DECIMAL(10,2),
    gasto_max DECIMAL(10,2),
    impressoes_min INT,
    impressoes_max INT,
    data_inicio DATE,
    data_fim DATE,
    sg_uf CHAR(2),
    cd_municipio INT,                   -- inferido pelo target
    plataforma VARCHAR(50),             -- 'facebook', 'instagram'
    tema_classificado VARCHAR(100),     -- classificado por IA
    coletado_em TIMESTAMPTZ DEFAULT NOW()
);
```

### Bloco 4 — Campanhas e Candidatos [MULTI-TENANT]

```sql
-- Campanhas (cada cliente = 1+ campanhas)
CREATE TABLE campanhas (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id),
    nome VARCHAR(200) NOT NULL,
    status VARCHAR(20) DEFAULT 'ativa',  -- 'ativa', 'pausada', 'encerrada'
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_campanhas_user ON campanhas(user_id);

-- Perfil do candidato (DNA)
CREATE TABLE candidato_perfil (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campanha_id UUID NOT NULL REFERENCES campanhas(id) ON DELETE CASCADE,
    nm_candidato VARCHAR(200) NOT NULL,
    nm_urna VARCHAR(100),
    nr_candidato SMALLINT,
    sg_partido VARCHAR(20),
    ds_cargo VARCHAR(50),               -- 'DEPUTADO FEDERAL', 'SENADOR', 'PREFEITO', etc
    sg_uf CHAR(2),
    cd_municipio_base INT,              -- municipio-base da campanha
    orcamento DECIMAL(15,2),
    periodo_inicio DATE,
    periodo_fim DATE,
    -- DNA gerado por IA
    arquetipo VARCHAR(100),             -- 'lider forte', 'tecnico', 'popular', etc
    temas_principais JSONB,             -- ['seguranca', 'economia', 'saude']
    temas_secundarios JSONB,
    tom_comunicacao VARCHAR(100),       -- 'firme', 'empatico', 'tecnico'
    forca_narrativa DECIMAL(3,2),       -- 0-1
    riscos_imagem JSONB,                -- ['falta de experiencia', 'distante do povo']
    oportunidades_tematicas JSONB,
    links_redes JSONB,                  -- {instagram: '', twitter: '', tiktok: '', site: ''}
    biografia TEXT,
    propostas TEXT,
    analise_ia TEXT,                     -- analise completa gerada pelo Gemini
    analise_gerada_em TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(campanha_id)
);

-- Territorios-alvo da campanha
CREATE TABLE campanha_territorios (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campanha_id UUID NOT NULL REFERENCES campanhas(id) ON DELETE CASCADE,
    sg_uf CHAR(2) NOT NULL,
    cd_municipio INT,                   -- NULL = estado inteiro
    prioridade VARCHAR(20),             -- 'alta', 'media', 'baixa', 'excluido'
    created_at TIMESTAMPTZ DEFAULT NOW()
);
```

### Bloco 5 — Motor de Inteligencia (Scores e Recomendacoes)

```sql
-- Scores territoriais calculados
CREATE TABLE scores_territoriais (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campanha_id UUID NOT NULL REFERENCES campanhas(id) ON DELETE CASCADE,
    cd_municipio INT NOT NULL,
    sg_uf CHAR(2) NOT NULL,
    nr_zona SMALLINT,                   -- NULL = score do municipio inteiro

    -- IOC — Indice de Oportunidade de Comunicacao
    ioc_score DECIMAL(5,2),             -- 0-100
    ioc_detalhes JSONB,                 -- {densidade: X, historico: Y, digital: Z, ...}

    -- IAT — Indice de Afinidade Territorial
    iat_score DECIMAL(5,2),             -- 0-100
    iat_detalhes JSONB,

    -- CVP — Custo por Voto Potencial
    cvp_valor DECIMAL(10,2),            -- em reais
    cvp_detalhes JSONB,

    -- Score de Risco
    risco_score DECIMAL(5,2),           -- 0-100
    risco_detalhes JSONB,

    -- Score de Concorrencia
    concorrencia_score DECIMAL(5,2),    -- 0-100
    concorrencia_detalhes JSONB,

    -- Score final
    score_prioridade DECIMAL(5,2),      -- 0-100
    classificacao VARCHAR(30),          -- 'ALTA', 'MEDIA', 'OBSERVAR', 'BAIXA'

    -- Metricas base usadas no calculo
    total_eleitores INT,
    votos_favoraveis INT,               -- historico partido/espectro
    votos_contra INT,
    taxa_abstencao DECIMAL(5,2),
    compatibilidade_candidato DECIMAL(5,2), -- 0-100

    calculado_em TIMESTAMPTZ DEFAULT NOW(),
    versao_calculo SMALLINT DEFAULT 1   -- para versionamento do algoritmo
);
CREATE INDEX idx_scores_campanha ON scores_territoriais(campanha_id);
CREATE INDEX idx_scores_prioridade ON scores_territoriais(campanha_id, score_prioridade DESC);
CREATE INDEX idx_scores_municipio ON scores_territoriais(cd_municipio);

-- Recomendacoes geradas por IA
CREATE TABLE recomendacoes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campanha_id UUID NOT NULL REFERENCES campanhas(id) ON DELETE CASCADE,
    cd_municipio INT NOT NULL,
    sg_uf CHAR(2) NOT NULL,
    tipo VARCHAR(50) NOT NULL,          -- 'trafego', 'rua', 'criativo', 'coordenador', 'geral'

    -- Conteudo da recomendacao
    tema_recomendado VARCHAR(200),
    mensagem_central TEXT,
    canal_recomendado VARCHAR(100),     -- 'trafego_pago', 'presenca_territorial', 'ambos'
    orcamento_sugerido DECIMAL(10,2),
    risco TEXT,
    acao_sugerida TEXT,
    briefing_completo JSONB,            -- JSON estruturado com todo o briefing

    gerado_em TIMESTAMPTZ DEFAULT NOW(),
    modelo_ia VARCHAR(50) DEFAULT 'gemini-2.5-flash'
);
CREATE INDEX idx_recomendacoes_campanha ON recomendacoes(campanha_id);
CREATE INDEX idx_recomendacoes_tipo ON recomendacoes(campanha_id, tipo);

-- Relatorios gerados (PDFs)
CREATE TABLE relatorios (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campanha_id UUID NOT NULL REFERENCES campanhas(id) ON DELETE CASCADE,
    tipo VARCHAR(50),                   -- 'territorial', 'trafego', 'coordenador', 'rua'
    titulo VARCHAR(200),
    arquivo_path VARCHAR(500),          -- path no Supabase Storage
    parametros JSONB,                   -- filtros usados na geracao
    gerado_em TIMESTAMPTZ DEFAULT NOW()
);

-- Historico de consultas (auditoria de uso)
CREATE TABLE consultas_radar (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campanha_id UUID NOT NULL REFERENCES campanhas(id),
    user_id UUID NOT NULL,
    tipo VARCHAR(50),                   -- 'raio', 'municipio', 'zona', 'estado'
    parametros JSONB,                   -- {lat, lon, raio, filtros...}
    resultado_resumo JSONB,             -- {total_locais, total_eleitores, score...}
    created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_consultas_campanha ON consultas_radar(campanha_id, created_at DESC);
```

### Bloco 6 — SaaS (Auth, Planos, Sessoes)

```sql
-- Planos e limites (usa auth.users do Supabase)
CREATE TABLE planos_usuario (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id),
    plano VARCHAR(30) NOT NULL,         -- 'teste', 'pro', 'agencia', 'campanha'
    status VARCHAR(20) DEFAULT 'ativo', -- 'ativo', 'cancelado', 'expirado'
    consultas_mes INT DEFAULT 0,
    consultas_limite INT DEFAULT 3,     -- depende do plano
    relatorios_mes INT DEFAULT 0,
    relatorios_limite INT DEFAULT 1,
    municipios_permitidos INT DEFAULT 1,
    data_inicio DATE DEFAULT CURRENT_DATE,
    data_fim DATE,
    kiwify_subscription_id VARCHAR(100),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_planos_user ON planos_usuario(user_id);

-- Sessoes ativas (modelo Netflix — 1 sessao por vez)
CREATE TABLE active_sessions (
    id SERIAL PRIMARY KEY,
    user_id UUID UNIQUE REFERENCES auth.users(id),
    session_id VARCHAR(100),
    last_seen TIMESTAMPTZ DEFAULT NOW()
);
```

### Views Materializadas

```sql
-- Espectro ideologico por zona (refresh diario via pg_cron)
CREATE MATERIALIZED VIEW mv_espectro_zona AS
SELECT
    ano_eleicao, sg_uf, cd_municipio, nr_zona,
    CASE
        WHEN sg_partido IN ('PL','PP','REPUBLICANOS','UNIAO','PSD','NOVO') THEN 'DIREITA'
        WHEN sg_partido IN ('MDB','PSDB','CIDADANIA','PODEMOS','SOLIDARIEDADE') THEN 'CENTRO'
        WHEN sg_partido IN ('PT','PSOL','PCdoB','PDT','PSB','PV','REDE') THEN 'ESQUERDA'
        ELSE 'OUTRO'
    END AS espectro,
    SUM(qt_votos) AS total_votos,
    COUNT(DISTINCT nr_secao) AS total_secoes
FROM tse_votacao_secao
GROUP BY 1, 2, 3, 4, 5;

CREATE UNIQUE INDEX idx_mv_espectro ON mv_espectro_zona(ano_eleicao, sg_uf, cd_municipio, nr_zona, espectro);

-- Perfil agregado por zona
CREATE MATERIALIZED VIEW mv_perfil_zona AS
SELECT
    ano_eleicao, sg_uf, cd_municipio, nr_zona,
    ds_faixa_etaria, ds_genero, ds_grau_escolaridade,
    SUM(qt_eleitores) AS total_eleitores
FROM tse_perfil_eleitorado
GROUP BY 1, 2, 3, 4, 5, 6, 7;

CREATE INDEX idx_mv_perfil ON mv_perfil_zona(cd_municipio, nr_zona, ano_eleicao);

-- Resumo por municipio (para dashboard)
CREATE MATERIALIZED VIEW mv_resumo_municipio AS
SELECT
    v.ano_eleicao, v.sg_uf, v.cd_municipio, v.nm_municipio,
    COUNT(DISTINCT v.nr_zona) AS total_zonas,
    SUM(v.qt_votos) AS total_votos,
    COUNT(DISTINCT l.id) AS total_locais,
    SUM(CASE WHEN v.sg_partido IN ('PL','PP','REPUBLICANOS','UNIAO','PSD','NOVO') THEN v.qt_votos ELSE 0 END) AS votos_direita,
    SUM(CASE WHEN v.sg_partido IN ('PT','PSOL','PCdoB','PDT','PSB','PV','REDE') THEN v.qt_votos ELSE 0 END) AS votos_esquerda,
    SUM(CASE WHEN v.sg_partido IN ('MDB','PSDB','CIDADANIA','PODEMOS','SOLIDARIEDADE') THEN v.qt_votos ELSE 0 END) AS votos_centro
FROM tse_votacao_secao v
LEFT JOIN tse_locais_votacao l ON l.nr_zona = v.nr_zona AND l.cd_municipio = v.cd_municipio
GROUP BY 1, 2, 3, 4;

CREATE UNIQUE INDEX idx_mv_resumo_mun ON mv_resumo_municipio(ano_eleicao, cd_municipio);
```

### Row Level Security (RLS)

```sql
-- Dados TSE/IBGE: leitura para todos autenticados
ALTER TABLE tse_candidatos ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tse_read" ON tse_candidatos FOR SELECT TO authenticated USING (true);
-- Repetir para todas tabelas tse_* e ibge_*

-- Dados de campanha: apenas o dono
ALTER TABLE campanhas ENABLE ROW LEVEL SECURITY;
CREATE POLICY "campanha_owner" ON campanhas FOR ALL TO authenticated
    USING (user_id = auth.uid())
    WITH CHECK (user_id = auth.uid());

-- Repetir padrao para candidato_perfil, scores_territoriais, recomendacoes, etc
-- usando: campanha_id IN (SELECT id FROM campanhas WHERE user_id = auth.uid())
```

## 2.3 Mapeamento de Codigos TSE ↔ IBGE

**Problema:** TSE usa `cd_municipio` com 5 digitos. IBGE usa 7 digitos. Nao sao diretamente compativeis.

**Solucao:** Tabela de correspondencia `ibge_municipios.cd_municipio_tse`. O TSE disponibiliza tabela de correspondencia. Importar na primeira carga.

```sql
-- Tabela de ligacao
CREATE TABLE municipios_correspondencia (
    cd_municipio_tse INT PRIMARY KEY,
    cd_municipio_ibge INT NOT NULL,
    nm_municipio VARCHAR(100),
    sg_uf CHAR(2)
);
```

---

# 3. PIPELINE DE COLETA DE DADOS

## 3.1 Visao Geral

```
┌─────────────┐    ┌─────────────┐    ┌─────────────┐    ┌─────────────┐
│     TSE      │    │    IBGE     │    │   Google    │    │  Meta Ad    │
│  (CSV bulk)  │    │  (API/CSV)  │    │   News +    │    │  Library    │
│              │    │             │    │   Trends    │    │  (API)      │
└──────┬───────┘    └──────┬──────┘    └──────┬──────┘    └──────┬──────┘
       │                   │                  │                  │
       ▼                   ▼                  ▼                  ▼
┌──────────────────────────────────────────────────────────────────────┐
│                    EDGE FUNCTIONS (Workers)                          │
│  import_tse()  import_ibge()  collect_news()  collect_meta_ads()    │
└──────────────────────────────┬───────────────────────────────────────┘
                               │
                               ▼
                    ┌──────────────────┐
                    │   PostgreSQL     │
                    │   (staging →     │
                    │    producao)     │
                    └──────────────────┘
```

## 3.2 TSE — Importacao Bulk (1x por ciclo eleitoral)

**Frequencia:** 1x quando novos dados sao publicados (pos-eleicao)
**Fonte:** https://cdn.tse.jus.br/estatistica/sead/odsele/
**Formato:** CSV, separador `;`, encoding `latin-1`
**Volume:** ~980MB para RJ+SP, ~5GB para Brasil completo

**Pipeline:**
1. Download ZIP via Edge Function ou script local
2. Parse CSV com `csv-parse` (Node) ou `pandas` (Python)
3. Filtrar UFs desejadas
4. Upsert no PostgreSQL via COPY (bulk insert)
5. Refresh materialized views
6. Log de importacao

**Datasets:**

| Dataset | URL Path | Tabela destino | Colunas mapeadas |
|---|---|---|---|
| votacao_candidato_munzona | votacao_candidato_munzona/{ano}.zip | tse_votacao_secao | ANO_ELEICAO, SG_UF, CD_MUNICIPIO, NR_ZONA, NR_SECAO, NR_VOTAVEL, NM_VOTAVEL, NR_PARTIDO, SG_PARTIDO, QT_VOTOS, DS_CARGO |
| consulta_cand | consulta_cand/{ano}.zip | tse_candidatos | ANO_ELEICAO, SG_UF, CD_MUNICIPIO, SQ_CANDIDATO, NR_CANDIDATO, NM_URNA_CANDIDATO, NR_PARTIDO, SG_PARTIDO, DS_CARGO, DS_SIT_TOT_TURNO |
| perfil_eleitorado | perfil_eleitorado/{ano}.zip | tse_perfil_eleitorado | ANO_ELEICAO, SG_UF, CD_MUNICIPIO, NR_ZONA_ELEITORAL, NR_SECAO, DS_FAIXA_ETARIA, DS_GRAU_ESCOLARIDADE, DS_GENERO, QT_ELEITORES_PERFIL |
| eleitorado_local_votacao | eleitorado_locais_votacao/eleitorado_local_votacao_{ano}.zip | tse_locais_votacao | SG_UF, CD_MUNICIPIO, NR_ZONA, NR_LOCAL_VOTACAO, NM_LOCAL_VOTACAO, DS_ENDERECO, NM_BAIRRO, NR_CEP |

**Geocodificacao dos locais:**
- **Fase 1 (MVP):** Nominatim (gratuito, 1 req/s). Priorizar Marica/RJ. ~200 locais = ~3 min.
- **Fase 2:** Google Maps Geocoding API ($5/1000 reqs). 187k locais = ~$935. Negociar com UPD8.
- **Trigger PostGIS:** Auto-calcular campo `coordenadas` quando lat/lon sao preenchidos:

```sql
CREATE OR REPLACE FUNCTION update_coordenadas()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.latitude IS NOT NULL AND NEW.longitude IS NOT NULL THEN
        NEW.coordenadas = ST_SetSRID(ST_MakePoint(NEW.longitude, NEW.latitude), 4326)::geography;
        NEW.geocodificado = TRUE;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_locais_coordenadas
    BEFORE INSERT OR UPDATE OF latitude, longitude
    ON tse_locais_votacao
    FOR EACH ROW EXECUTE FUNCTION update_coordenadas();
```

## 3.3 IBGE — API + CSV (1x por atualizacao)

**Frequencia:** Quando novos dados sao publicados (Censo, PNAD)
**Fonte:** https://servicodados.ibge.gov.br/api/v3/ (API REST)
**Dados:**

| Dado | Endpoint/Fonte | Frequencia |
|---|---|---|
| Populacao | /localidades/municipios | Pos-censo |
| IDH | Tabela SIDRA 6691 | Pos-censo |
| Renda media | PNAD Continua | Anual |
| PIB per capita | Tabela SIDRA 5938 | Anual |
| Escolaridade | Censo | Pos-censo |
| Urbanizacao | Censo | Pos-censo |

**Pipeline:**
1. Chamar API IBGE por municipio
2. Mapear cd_municipio IBGE → cd_municipio_tse
3. Upsert em ibge_municipios e ibge_indicadores
4. Log

## 3.3b DataSUS — CSV Bulk (1x por atualizacao)

**Frequencia:** Quando novos dados sao publicados
**Fonte:** https://datasus.saude.gov.br/ (TabNet / FTP)
**Dados:**

| Dado | Fonte TabNet | Uso no Radar |
|---|---|---|
| Mortalidade por causas externas | SIM/DATASUS | Score de seguranca por municipio |
| Cobertura ESF (Saude da Familia) | e-Gestor AB | Indicador de atencao basica |
| Internacoes por municipio | SIH/SUS | Pressao sobre saude publica |
| Nascidos vivos / mortalidade infantil | SINASC/SIM | Indicador social |
| Cobertura vacinal | SI-PNI | Indicador de gestao publica |

**Pipeline:**
1. Download CSV do TabNet (manual ou scraping)
2. Filtrar por UF/municipio
3. Normalizar cd_municipio IBGE → cd_municipio_tse
4. Upsert em tabela `datasus_indicadores`

**Tabela adicional:**

```sql
CREATE TABLE datasus_indicadores (
    id BIGSERIAL PRIMARY KEY,
    cd_municipio INT NOT NULL,
    ano SMALLINT NOT NULL,
    indicador VARCHAR(80) NOT NULL,     -- 'mortalidade_externa', 'cobertura_esf', etc
    valor DECIMAL(15,4),
    fonte VARCHAR(80),
    UNIQUE(cd_municipio, ano, indicador)
);
CREATE INDEX idx_datasus_mun ON datasus_indicadores(cd_municipio, ano);
```

**Prioridade:** MVP V2. Dados sao estaticos (atualizacao anual), import manual e aceitavel.

## 3.4 Noticias Locais (diario)

**Frequencia:** 1x/dia via pg_cron
**Fontes:** Google News RSS por municipio, portais regionais
**Pipeline:**
1. Para cada municipio-alvo de campanhas ativas:
   - Buscar RSS: `https://news.google.com/rss/search?q={municipio}+{uf}&hl=pt-BR`
   - Parse XML
   - Classificar tema via Gemini (batch, 1 prompt pra N noticias)
   - Upsert em noticias_locais
2. **Custo estimado:** ~$0.01/municipio/dia (Gemini Flash). 100 municipios = $1/dia = $30/mes.

## 3.5 Google Trends (semanal)

**Frequencia:** 1x/semana
**Fonte:** pytrends (biblioteca Python) ou SerpAPI ($50/mes)
**Pipeline:**
1. Termos fixos: ['seguranca publica', 'saude', 'educacao', 'emprego', 'corrupcao', 'moradia']
2. Termos do candidato: temas_principais do candidato_perfil
3. Coletar interesse relativo por UF
4. Upsert em google_trends

**Limitacao:** Google Trends nao tem granularidade municipal para a maioria dos termos. Usar nivel estadual como proxy.

## 3.6 Meta Ad Library (semanal)

**Frequencia:** 1x/semana
**Fonte:** Meta Ad Library API (https://www.facebook.com/ads/library/api)
**Requisito:** App Meta com acesso ao Ad Library
**Pipeline:**
1. Buscar anuncios com `ad_type=POLITICAL_AND_ISSUE_ADS`
2. Filtrar por regiao (UF/municipio)
3. Classificar tema via Gemini
4. Upsert em meta_anuncios_politicos

**Limitacao:** API tem rate limits. Coletar por UF, nao por municipio.

---

# 4. MOTOR DE INTELIGENCIA

## 4.1 Camada 1 — Query Espacial (Consulta por Raio)

A funcao core do Radar. Dado um ponto e raio, retorna tudo que existe naquela area.

```sql
-- Funcao principal: locais de votacao no raio
CREATE OR REPLACE FUNCTION fn_locais_no_raio(
    p_lat DOUBLE PRECISION,
    p_lon DOUBLE PRECISION,
    p_raio_metros INT DEFAULT 3000
)
RETURNS TABLE(
    local_id BIGINT,
    nr_zona SMALLINT,
    nr_local_votacao INT,
    nm_local_votacao VARCHAR,
    nm_bairro VARCHAR,
    distancia_metros DOUBLE PRECISION,
    qt_eleitores INT
) AS $$
BEGIN
    RETURN QUERY
    SELECT
        l.id, l.nr_zona, l.nr_local_votacao, l.nm_local_votacao,
        l.nm_bairro,
        ST_Distance(l.coordenadas, ST_SetSRID(ST_MakePoint(p_lon, p_lat), 4326)::geography) AS distancia,
        l.qt_eleitores
    FROM tse_locais_votacao l
    WHERE l.geocodificado = TRUE
        AND ST_DWithin(
            l.coordenadas,
            ST_SetSRID(ST_MakePoint(p_lon, p_lat), 4326)::geography,
            p_raio_metros
        )
    ORDER BY distancia;
END;
$$ LANGUAGE plpgsql;
```

## 4.2 Camada 2 — Agregacao e Cruzamento

```sql
-- Funcao: perfil eleitoral de uma area (conjunto de zonas)
CREATE OR REPLACE FUNCTION fn_perfil_area(
    p_zonas SMALLINT[],
    p_ano SMALLINT DEFAULT 2024
)
RETURNS TABLE(
    espectro VARCHAR,
    total_votos BIGINT,
    percentual DECIMAL,
    faixa_etaria_dominante VARCHAR,
    genero_dominante VARCHAR,
    escolaridade_dominante VARCHAR,
    total_eleitores BIGINT
) AS $$
BEGIN
    RETURN QUERY
    WITH votos AS (
        SELECT espectro, SUM(total_votos) AS total
        FROM mv_espectro_zona
        WHERE nr_zona = ANY(p_zonas) AND ano_eleicao = p_ano
        GROUP BY espectro
    ),
    total AS (
        SELECT SUM(total) AS grand_total FROM votos
    ),
    perfil AS (
        SELECT
            ds_faixa_etaria,
            ds_genero,
            ds_grau_escolaridade,
            SUM(qt_eleitores) AS total_eleitores
        FROM tse_perfil_eleitorado
        WHERE nr_zona = ANY(p_zonas) AND ano_eleicao = p_ano
        GROUP BY ds_faixa_etaria, ds_genero, ds_grau_escolaridade
    )
    SELECT
        v.espectro,
        v.total,
        ROUND((v.total::decimal / t.grand_total * 100), 2),
        (SELECT ds_faixa_etaria FROM perfil ORDER BY total_eleitores DESC LIMIT 1),
        (SELECT ds_genero FROM perfil GROUP BY ds_genero ORDER BY SUM(total_eleitores) DESC LIMIT 1),
        (SELECT ds_grau_escolaridade FROM perfil GROUP BY ds_grau_escolaridade ORDER BY SUM(total_eleitores) DESC LIMIT 1),
        (SELECT SUM(total_eleitores) FROM perfil)
    FROM votos v, total t
    ORDER BY v.total DESC;
END;
$$ LANGUAGE plpgsql;
```

## 4.3 Camada 3 — Calculo dos Indices

### IOC — Indice de Oportunidade de Comunicacao (0-100)

Mede: **onde vale a pena comunicar.**

```
IOC = (
    densidade_eleitoral    * 0.20 +   -- eleitores/km2 normalizado
    potencial_historico    * 0.25 +   -- % votos favoraveis ao espectro do candidato
    perfil_demografico     * 0.15 +   -- match com publico ideal
    temas_locais           * 0.15 +   -- relevancia de temas do candidato na regiao
    presenca_digital       * 0.10 +   -- interesse em temas no Google Trends
    baixa_concorrencia     * 0.15      -- poucos anuncios concorrentes na regiao
) * 100
```

**Cada componente normalizado de 0 a 1:**
- `densidade_eleitoral`: qt_eleitores_zona / max(qt_eleitores_zona_no_estado)
- `potencial_historico`: votos_espectro_candidato / total_votos_zona
- `perfil_demografico`: score de match baseado em faixa etaria, genero, escolaridade vs publico-alvo
- `temas_locais`: proporcao de noticias recentes que batem com temas do candidato
- `presenca_digital`: interesse relativo no Google Trends / 100
- `baixa_concorrencia`: 1 - (anuncios_concorrentes_regiao / max_anuncios_regiao)

### IAT — Indice de Afinidade Territorial (0-100)

Mede: **o quanto o territorio combina com o candidato.**

```
IAT = (
    match_ideologico       * 0.30 +   -- espectro do candidato vs espectro dominante
    match_tematico         * 0.25 +   -- temas do candidato vs problemas locais
    match_socioeconomico   * 0.20 +   -- perfil do candidato vs perfil do territorio
    historico_partido      * 0.25      -- desempenho do partido na regiao
) * 100
```

### CVP — Custo por Voto Potencial (em reais)

Mede: **onde o dinheiro rende mais.**

```
CVP = orcamento_alocado_regiao / votos_potenciais_regiao

votos_potenciais = total_eleitores * taxa_comparecimento_historica * probabilidade_voto_candidato
probabilidade_voto = (IAT/100) * fator_campanha
fator_campanha = 0.3 (sem presenca) a 1.0 (presenca forte)

orcamento_alocado_regiao = orcamento_total * peso_regiao / soma_pesos
peso_regiao = IOC * IAT  -- regioes com mais oportunidade e afinidade recebem mais
```

**Interpretacao:** CVP menor = voto mais barato naquela regiao. CVP > R$50 = provavelmente nao vale.

### Score de Risco (0-100)

Mede: **onde existem ameacas a campanha.**

```
Risco = (
    rejeicao_ideologica    * 0.30 +   -- % votos do espectro oposto
    volatilidade_eleitoral * 0.20 +   -- variacao de votos entre eleicoes
    concorrencia_ativa     * 0.25 +   -- densidade de anuncios concorrentes
    temas_negativos        * 0.15 +   -- noticias negativas sobre temas do candidato
    baixo_comparecimento   * 0.10      -- historico de abstencao alta
) * 100
```

**Interpretacao:** Risco > 70 = territorio hostil. Risco 40-70 = cautela. Risco < 40 = baixo risco.

### Score de Concorrencia (0-100)

Mede: **o nivel de disputa pelo territorio.**

```
Concorrencia = (
    anuncios_politicos_ativos  * 0.35 +   -- quantidade de ads na regiao (Meta Ad Library)
    candidatos_mesma_faixa     * 0.25 +   -- candidatos do mesmo cargo/espectro
    gasto_medio_regiao         * 0.20 +   -- volume de $ investido por concorrentes
    presenca_digital_adversarios * 0.20    -- frequencia de comunicacao observavel
) * 100
```

**Interpretacao:** Concorrencia > 80 = territorio saturado. < 40 = territorio livre.

### Score de Prioridade Final (0-100)

```
Score = IOC * 0.30 + IAT * 0.25 + (100 - CVP_normalizado) * 0.15 + (100 - Risco) * 0.15 + (100 - Concorrencia) * 0.15

Classificacao:
  80-100 → PRIORIDADE ALTA
  60-79  → PRIORIDADE MEDIA
  40-59  → OBSERVAR
  0-39   → BAIXA PRIORIDADE
```

## 4.4 Camada 4 — Implementacao do Calculo

```sql
-- Funcao que calcula scores para um municipio de uma campanha
CREATE OR REPLACE FUNCTION fn_calcular_scores(
    p_campanha_id UUID,
    p_cd_municipio INT
)
RETURNS UUID AS $$
DECLARE
    v_candidato candidato_perfil%ROWTYPE;
    v_ioc DECIMAL;
    v_iat DECIMAL;
    v_cvp DECIMAL;
    v_score DECIMAL;
    v_class VARCHAR;
    v_score_id UUID;
BEGIN
    -- Buscar perfil do candidato
    SELECT * INTO v_candidato
    FROM candidato_perfil WHERE campanha_id = p_campanha_id;

    -- IOC (simplificado — versao completa em Edge Function com IA)
    SELECT
        (COUNT(DISTINCT l.id)::decimal / NULLIF(MAX(counts.max_locais), 0)) * 0.20 * 100 +
        (SUM(CASE WHEN e.espectro = 'DIREITA' THEN e.total_votos ELSE 0 END)::decimal /
         NULLIF(SUM(e.total_votos), 0)) * 0.25 * 100 +
        50 * 0.40  -- placeholder para componentes que precisam de IA
    INTO v_ioc
    FROM tse_locais_votacao l
    JOIN mv_espectro_zona e ON e.cd_municipio = l.cd_municipio AND e.nr_zona = l.nr_zona
    CROSS JOIN (SELECT MAX(c) AS max_locais FROM (SELECT COUNT(*) AS c FROM tse_locais_votacao GROUP BY cd_municipio) sub) counts
    WHERE l.cd_municipio = p_cd_municipio
        AND e.ano_eleicao = 2024;

    v_ioc = COALESCE(v_ioc, 50);

    -- IAT (simplificado)
    -- TODO: versao completa com match tematico via Gemini
    v_iat = 50; -- placeholder

    -- CVP
    v_cvp = COALESCE(v_candidato.orcamento, 100000) / NULLIF(v_ioc * 100, 0);
    v_cvp = LEAST(v_cvp, 100); -- cap em 100

    -- Score final
    v_score = v_ioc * 0.40 + v_iat * 0.35 + (100 - v_cvp) * 0.25;

    -- Classificacao
    v_class = CASE
        WHEN v_score >= 80 THEN 'ALTA'
        WHEN v_score >= 60 THEN 'MEDIA'
        WHEN v_score >= 40 THEN 'OBSERVAR'
        ELSE 'BAIXA'
    END;

    -- Upsert
    INSERT INTO scores_territoriais (
        campanha_id, cd_municipio, sg_uf,
        ioc_score, iat_score, cvp_valor,
        score_prioridade, classificacao
    ) VALUES (
        p_campanha_id, p_cd_municipio, v_candidato.sg_uf,
        v_ioc, v_iat, v_cvp,
        v_score, v_class
    )
    ON CONFLICT (campanha_id, cd_municipio) DO UPDATE SET
        ioc_score = EXCLUDED.ioc_score,
        iat_score = EXCLUDED.iat_score,
        cvp_valor = EXCLUDED.cvp_valor,
        score_prioridade = EXCLUDED.score_prioridade,
        classificacao = EXCLUDED.classificacao,
        calculado_em = NOW()
    RETURNING id INTO v_score_id;

    RETURN v_score_id;
END;
$$ LANGUAGE plpgsql;
```

**NOTA:** A funcao SQL acima calcula IOC/IAT parcialmente. Os componentes que dependem de noticias, trends, e match tematico serao calculados em Edge Functions que chamam Gemini, e depois fazem UPDATE nos scores.

---

# 5. ARQUITETURA BACKEND

## 5.1 Edge Functions (Supabase)

| Funcao | Tipo | Trigger | O que faz |
|---|---|---|---|
| `api/radar/consulta` | HTTP | Frontend (on demand) | Recebe lat/lon/raio, executa fn_locais_no_raio, retorna dados |
| `api/radar/scores` | HTTP | Frontend (on demand) | Retorna scores de um municipio, recalcula se stale (>24h) |
| `api/radar/heatmap` | HTTP | Frontend (on demand) | Retorna pontos para mapa de calor (locais + votos) |
| `api/campanha/perfil` | HTTP | Frontend | CRUD do perfil do candidato |
| `api/campanha/analise-ia` | HTTP | Frontend | Dispara analise do candidato via Gemini |
| `api/relatorio/gerar` | HTTP | Frontend | Gera PDF e salva no Storage |
| `api/briefing/gerar` | HTTP | Frontend | Gera briefing (criativo/coordenador/rua) via Gemini |
| `api/temas/central` | HTTP | Frontend | Retorna temas dominantes/emergentes/queda por territorio |
| `api/simulador/orcamento` | HTTP | Frontend | Distribui orcamento entre territorios |
| `api/concorrencia/feed` | HTTP | Frontend | Timeline de atividades de concorrentes |
| `api/radar/mapa-camadas` | HTTP | Frontend | GeoJSON com scores por camada (IOC/IAT/Risco/etc) |
| `api/execucao/ordens` | HTTP | Frontend | CRUD ordens de producao |
| `api/execucao/ordens/gerar` | HTTP | Frontend | Gera ordens a partir de recomendacoes via Gemini |
| `api/execucao/tarefas` | HTTP | Frontend | CRUD tarefas kanban |
| `api/execucao/decisoes` | HTTP | Frontend | Registra decisoes do coordenador |
| `api/execucao/dashboard` | HTTP | Frontend | KPIs operacionais |
| `jobs/import-tse` | Scheduled | Manual / 1x por ciclo | Importa dados TSE |
| `jobs/import-ibge` | Scheduled | Manual / 1x por ano | Importa dados IBGE |
| `jobs/collect-news` | Scheduled | pg_cron diario | Coleta noticias para municipios ativos |
| `jobs/collect-trends` | Scheduled | pg_cron semanal | Coleta Google Trends |
| `jobs/refresh-scores` | Scheduled | pg_cron diario | Recalcula scores de campanhas ativas |
| `jobs/refresh-views` | Scheduled | pg_cron diario | REFRESH MATERIALIZED VIEW CONCURRENTLY |

## 5.2 Estrutura da API

```
supabase/functions/
├── api/
│   ├── radar/
│   │   ├── consulta/index.ts       -- POST {lat, lon, raio, filtros}
│   │   ├── scores/index.ts         -- GET ?campanha_id=X&municipio=Y
│   │   └── heatmap/index.ts        -- GET ?campanha_id=X&uf=RJ
│   ├── campanha/
│   │   ├── criar/index.ts          -- POST
│   │   ├── perfil/index.ts         -- GET/PUT
│   │   └── analise-ia/index.ts     -- POST (dispara Gemini)
│   ├── relatorio/
│   │   └── gerar/index.ts          -- POST {campanha_id, tipo, filtros}
│   ├── briefing/
│   │   └── gerar/index.ts          -- POST {campanha_id, municipio, tipo}
│   ├── temas/
│   │   └── central/index.ts        -- GET ?campanha_id=X&uf=RJ&periodo=30d
│   ├── simulador/
│   │   └── orcamento/index.ts      -- POST {campanha_id, orcamento, periodo, estrategia}
│   └── concorrencia/
│       └── feed/index.ts           -- GET ?campanha_id=X&uf=RJ&limit=50
├── jobs/
│   ├── collect-news/index.ts
│   ├── collect-trends/index.ts
│   ├── refresh-scores/index.ts
│   └── refresh-views/index.ts
└── _shared/
    ├── supabase.ts                 -- client
    ├── gemini.ts                   -- Gemini API wrapper
    ├── auth.ts                     -- validacao JWT + plano
    └── limites.ts                  -- verificacao de limites do plano
```

## 5.3 Rate Limits e Protecao

| Endpoint | Limite | Metodo |
|---|---|---|
| /api/radar/* | 30 req/min por user | Upstash Redis |
| /api/campanha/analise-ia | 5 req/hora por campanha | DB check |
| /api/relatorio/gerar | De acordo com plano | DB check |
| /api/briefing/gerar | De acordo com plano | DB check |
| Jobs de coleta | 1 execucao por vez | pg_advisory_lock |

## 5.4 Cron Jobs (pg_cron)

```sql
-- Refresh materialized views (2am diario)
SELECT cron.schedule('refresh-views', '0 2 * * *', $$
    REFRESH MATERIALIZED VIEW CONCURRENTLY mv_espectro_zona;
    REFRESH MATERIALIZED VIEW CONCURRENTLY mv_perfil_zona;
    REFRESH MATERIALIZED VIEW CONCURRENTLY mv_resumo_municipio;
$$);

-- Coleta noticias (6am diario)
SELECT cron.schedule('collect-news', '0 6 * * *', $$
    SELECT net.http_post(
        'https://fiukmjkixjdiomkcbdat.supabase.co/functions/v1/jobs/collect-news',
        '{}', 'application/json',
        ARRAY[http_header('Authorization', 'Bearer ' || current_setting('app.service_key'))]
    );
$$);

-- Refresh scores (4am diario)
SELECT cron.schedule('refresh-scores', '0 4 * * *', $$
    SELECT net.http_post(
        'https://fiukmjkixjdiomkcbdat.supabase.co/functions/v1/jobs/refresh-scores',
        '{}', 'application/json',
        ARRAY[http_header('Authorization', 'Bearer ' || current_setting('app.service_key'))]
    );
$$);

-- Coleta Google Trends (domingos 3am)
SELECT cron.schedule('collect-trends', '0 3 * * 0', $$
    SELECT net.http_post(
        'https://fiukmjkixjdiomkcbdat.supabase.co/functions/v1/jobs/collect-trends',
        '{}', 'application/json',
        ARRAY[http_header('Authorization', 'Bearer ' || current_setting('app.service_key'))]
    );
$$);

-- Limpar sessoes expiradas (a cada 5 min)
SELECT cron.schedule('cleanup-sessions', '*/5 * * * *', $$
    DELETE FROM active_sessions WHERE last_seen < NOW() - INTERVAL '5 minutes';
$$);

-- Reset contadores mensais (dia 1, 0h)
SELECT cron.schedule('reset-contadores', '0 0 1 * *', $$
    UPDATE planos_usuario SET consultas_mes = 0, relatorios_mes = 0 WHERE status = 'ativo';
$$);
```

---

# 6. CAMADA DE IA (Gemini)

## 6.1 Modelo e Custos

| Modelo | Uso | Custo estimado |
|---|---|---|
| Gemini 2.5 Flash | Classificacao de noticias, match tematico, briefings curtos | ~$0.01/1000 tokens |
| Gemini 2.5 Pro | Analise completa do candidato, recomendacoes estrategicas | ~$0.05/1000 tokens |

**Custo mensal estimado por cliente:** $2-5 (Flash) + $1-3 (Pro) = **$3-8/cliente/mes** (~R$20-50)

## 6.2 Prompts Estruturados

### Analise do Candidato (1x ao cadastrar)

```
PROMPT: analise_candidato

INPUT: {nome, partido, cargo, uf, biografia, propostas, links_redes}

INSTRUCAO:
Voce e um analista de inteligencia eleitoral. Analise o perfil do candidato e retorne JSON:

{
  "arquetipo": "string — ex: lider forte, tecnico, popular, outsider",
  "temas_principais": ["string", "string", "string"],
  "temas_secundarios": ["string", "string"],
  "tom_comunicacao": "string — ex: firme, empatico, tecnico, agressivo",
  "forca_narrativa": 0.0-1.0,
  "riscos_imagem": ["string"],
  "oportunidades_tematicas": ["string"],
  "publico_ideal": {
    "faixa_etaria": "string",
    "genero": "string",
    "escolaridade": "string",
    "classe_social": "string"
  },
  "resumo_executivo": "string — max 200 palavras"
}

Seja direto. Sem elogios. Sem suavizar riscos.
```

### Classificacao de Noticias (batch diario)

```
PROMPT: classificar_noticias

INPUT: [{titulo, resumo}] — array de ate 20 noticias

INSTRUCAO:
Classifique cada noticia. Retorne JSON array:
[{
  "index": 0,
  "tema": "seguranca|saude|educacao|economia|infraestrutura|meio_ambiente|politica|corrupcao|outro",
  "sentimento": "positivo|negativo|neutro",
  "relevancia": 0.0-1.0
}]
```

### Recomendacao Territorial (sob demanda)

```
PROMPT: recomendacao_territorial

INPUT: {
  candidato: {nome, partido, temas, tom, arquetipo},
  territorio: {municipio, uf, ioc, iat, cvp, espectro, perfil_demografico, noticias_recentes, trends},
  tipo: "trafego|rua|criativo|coordenador|geral"
}

INSTRUCAO:
Gere uma recomendacao estrategica para o candidato neste territorio.
Formato depende do tipo:

Se tipo = "trafego":
{
  "tema_campanha": "string",
  "mensagem_central": "string — max 140 chars",
  "publico_alvo": "string",
  "formato_criativo": "video|carrossel|imagem|stories",
  "orcamento_sugerido_diario": numerico,
  "duracao_dias": numerico,
  "objetivo_meta_ads": "alcance|engajamento|conversao|trafego",
  "cidades_target": ["string"],
  "faixa_etaria_target": "string",
  "interesses_target": ["string"],
  "risco": "string"
}

Se tipo = "rua":
{
  "locais_prioritarios": ["string"],
  "pauta_dominante": "string",
  "abordagem": "string",
  "argumento_campanha": "string",
  "risco_local": "string",
  "oportunidade_local": "string"
}

Se tipo = "criativo":
{
  "tema": "string",
  "promessa_central": "string",
  "dor_local": "string",
  "tom": "string",
  "angulo_narrativo": "string",
  "formato": "string",
  "exemplos_chamada": ["string", "string", "string"]
}

Se tipo = "coordenador":
{
  "onde_priorizar": "string",
  "por_que": "string",
  "quanto_investir": "string",
  "mensagem": "string",
  "onde_evitar": "string",
  "onde_testar": "string"
}

Sem introducao. Sem conclusao. JSON puro.
```

## 6.3 Fluxo de Chamadas IA

```
Cadastro campanha
    └── analise_candidato (Gemini Pro, 1x)
         └── Salva em candidato_perfil

Coleta diaria
    └── classificar_noticias (Gemini Flash, batch)
         └── Salva em noticias_locais.tema/sentimento/relevancia

Calculo de scores
    └── match_tematico (Gemini Flash)
         └── Compara temas do candidato vs temas das noticias
         └── Atualiza componentes IOC/IAT

Consulta do usuario
    └── recomendacao_territorial (Gemini Pro)
         └── Salva em recomendacoes
         └── Usado no PDF/briefing
```

---

# 6B. CAMADA 7 — GOVERNANCA, AUDITORIA, TELEMETRIA E CENTRAL DE EXECUCAO

## 6B.1 Principios

1. Toda recomendacao deve ser explicavel.
2. Toda analise deve ser auditavel.
3. Toda acao deve ser rastreavel.
4. Todo relatorio deve conter fontes, metodologia e limitacoes.

## 6B.2 Telemetria — Schema

```sql
-- Log de todos os eventos do sistema
CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL,
    campanha_id UUID,
    acao VARCHAR(80) NOT NULL,          -- 'login', 'campanha.criar', 'relatorio.gerar', etc
    entidade_tipo VARCHAR(50),          -- 'campanha', 'candidato', 'relatorio', 'briefing'
    entidade_id UUID,
    detalhes JSONB,                     -- payload livre (parametros, valores anteriores, etc)
    ip VARCHAR(45),
    user_agent VARCHAR(500),
    created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_audit_user ON audit_logs(user_id, created_at DESC);
CREATE INDEX idx_audit_campanha ON audit_logs(campanha_id, created_at DESC);
CREATE INDEX idx_audit_acao ON audit_logs(acao, created_at DESC);

-- Acoes padronizadas:
-- login | logout | campanha.criar | campanha.editar | candidato.criar | candidato.editar
-- orcamento.alterar | relatorio.gerar | relatorio.exportar_pdf | briefing.gerar
-- criativo.aprovar | briefing.aprovar | consulta.radar | consulta.simulador
-- recomendacao.gerar | ordem_producao.criar | tarefa.criar | tarefa.concluir
```

## 6B.3 Auditoria de IA — Schema

```sql
-- Log de toda execucao de IA
CREATE TABLE ia_execution_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campanha_id UUID,
    user_id UUID NOT NULL,
    tipo VARCHAR(50) NOT NULL,          -- 'analise_candidato', 'classificar_noticias', 'recomendacao', 'briefing'
    modelo VARCHAR(50) NOT NULL,        -- 'gemini-2.5-flash', 'gemini-2.5-pro'
    modelo_versao VARCHAR(50),          -- versao especifica do modelo
    prompt_hash VARCHAR(64),            -- SHA256 do prompt (para versionamento sem armazenar prompt inteiro)
    input_resumo JSONB,                 -- resumo dos dados de entrada (sem dados sensíveis)
    output_resumo JSONB,                -- resumo da saida
    tokens_input INT,
    tokens_output INT,
    custo_estimado DECIMAL(8,6),        -- em USD
    latencia_ms INT,
    status VARCHAR(20),                 -- 'sucesso', 'erro', 'timeout'
    erro_mensagem TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_ia_logs_campanha ON ia_execution_logs(campanha_id, created_at DESC);
CREATE INDEX idx_ia_logs_tipo ON ia_execution_logs(tipo, created_at DESC);

-- Versionamento do algoritmo de scores
CREATE TABLE model_versions (
    id SERIAL PRIMARY KEY,
    nome VARCHAR(50) NOT NULL,          -- 'ioc_v1', 'iat_v2', 'cvp_v1', 'score_prioridade_v1'
    versao SMALLINT NOT NULL,
    descricao TEXT,
    pesos JSONB NOT NULL,               -- {componente1: peso, componente2: peso, ...}
    ativo BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(nome, versao)
);

-- Fontes de dados usadas em cada calculo
CREATE TABLE data_source_log (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    referencia_tipo VARCHAR(50) NOT NULL,  -- 'score', 'relatorio', 'recomendacao'
    referencia_id UUID NOT NULL,
    fonte VARCHAR(80) NOT NULL,            -- 'tse_votacao_2024', 'ibge_censo_2022', 'noticias_2026-06'
    registros_usados INT,
    periodo_dados VARCHAR(50),             -- '2024', '2022-2024', '2026-06-01 a 2026-06-10'
    created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_source_ref ON data_source_log(referencia_tipo, referencia_id);
```

## 6B.4 Relatorios Auditaveis

Todo PDF/relatorio gerado pelo sistema DEVE conter no rodape ou pagina final:

```json
{
  "metadata_relatorio": {
    "id": "uuid",
    "gerado_em": "2026-06-11T14:30:00Z",
    "gerado_por": "user_id",
    "versao_sistema": "1.2.0",
    "versao_algoritmo": "ioc_v1, iat_v1, cvp_v1",
    "modelo_ia": "gemini-2.5-flash",
    "fontes": [
      {"nome": "TSE Votacao 2024", "registros": 483582, "periodo": "2024"},
      {"nome": "TSE Perfil Eleitorado 2024", "registros": 2672207},
      {"nome": "IBGE Censo 2022", "registros": 92},
      {"nome": "Noticias Locais", "registros": 47, "periodo": "2026-05-11 a 2026-06-11"}
    ],
    "periodo_analisado": "2022-2024",
    "municipios_cobertos": ["MARICA", "NITEROI", "SAO GONCALO"],
    "metodologia_resumo": "IOC (6 componentes) + IAT (4 componentes) + CVP. Pesos: IOC 30%, IAT 25%, CVP 15%, Risco 15%, Concorrencia 15%.",
    "limitacoes": [
      "Secao eleitoral nao equivale a bairro de residencia",
      "Geocodificacao via Nominatim pode ter imprecisao de 100-500m",
      "Google Trends nao tem granularidade municipal para todos os termos"
    ]
  }
}
```

**Implementacao:** A Edge Function `api/relatorio/gerar` coleta automaticamente essas informacoes e injeta no PDF. O frontend mostra um botao "Ver metodologia" no viewer do relatorio.

## 6B.5 Explicabilidade da IA

Toda recomendacao na tabela `recomendacoes` ja possui `briefing_completo JSONB`. Adicionar campo de explicabilidade:

```sql
ALTER TABLE recomendacoes ADD COLUMN explicacao JSONB;
-- Estrutura:
-- {
--   "por_que": "Marica apresenta alta densidade eleitoral com baixa concorrencia...",
--   "dados_influenciadores": [
--     {"dado": "IOC", "valor": 87, "peso": "30%", "componentes": {...}},
--     {"dado": "IAT", "valor": 82, "peso": "25%", "componentes": {...}},
--     {"dado": "Concorrencia", "valor": 22, "interpretacao": "Baixa concorrencia observavel"},
--     {"dado": "Noticias", "temas_match": ["seguranca", "emprego"], "match_rate": 0.65}
--   ],
--   "metodologia": "Score = IOC*0.30 + IAT*0.25 + (100-CVP)*0.15 + (100-Risco)*0.15 + (100-Conc)*0.15",
--   "versao_algoritmo": "score_prioridade_v1",
--   "confianca": 0.78
-- }

ALTER TABLE scores_territoriais ADD COLUMN explicacao JSONB;
-- Mesma estrutura: detalha cada componente do score para o usuario entender
```

**Frontend:** Cada card de recomendacao tem icone "?" que abre drawer com a explicacao completa. Linguagem simplificada para nao-tecnicos.

## 6B.6 Central de Execucao

### Conceito

Transforma recomendacoes do Radar em tarefas executaveis para a equipe de campanha.

```
Radar gera recomendacao
    ↓
Coordenador aprova/ajusta
    ↓
Sistema cria Ordens de Producao
    ↓
Equipe executa (marketing, trafego, rua)
    ↓
Compliance valida (modulo Auditoria existente)
    ↓
Monitoramento (resultados voltam pro Radar)
```

### Schema

```sql
-- Ordens de producao geradas automaticamente a partir de recomendacoes
CREATE TABLE ordens_producao (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campanha_id UUID NOT NULL REFERENCES campanhas(id) ON DELETE CASCADE,
    recomendacao_id UUID REFERENCES recomendacoes(id),
    tipo VARCHAR(50) NOT NULL,          -- 'criativo', 'trafego', 'rua', 'evento'
    status VARCHAR(30) DEFAULT 'pendente', -- 'pendente', 'aprovada', 'em_producao', 'concluida', 'cancelada'
    prioridade VARCHAR(20),             -- 'urgente', 'alta', 'media', 'baixa'
    prazo DATE,

    -- Conteudo da ordem
    titulo VARCHAR(200),
    territorio VARCHAR(200),            -- municipio/bairro alvo
    tema VARCHAR(100),
    narrativa TEXT,
    legenda_sugerida TEXT,
    cta VARCHAR(200),
    formato VARCHAR(50),                -- 'video_15s', 'carrossel', 'imagem', 'stories', 'panfleto'
    observacoes TEXT,

    -- Rastreabilidade
    criado_por UUID,                    -- user_id que gerou/aprovou
    aprovado_por UUID,
    aprovado_em TIMESTAMPTZ,
    concluido_por UUID,
    concluido_em TIMESTAMPTZ,

    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_ordens_campanha ON ordens_producao(campanha_id, status);
CREATE INDEX idx_ordens_prioridade ON ordens_producao(campanha_id, prioridade, prazo);

-- Tarefas da campanha (kanban operacional)
CREATE TABLE tarefas_campanha (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campanha_id UUID NOT NULL REFERENCES campanhas(id) ON DELETE CASCADE,
    ordem_producao_id UUID REFERENCES ordens_producao(id),
    titulo VARCHAR(200) NOT NULL,
    descricao TEXT,
    tipo VARCHAR(50),                   -- 'marketing', 'trafego', 'compliance', 'rua', 'logistica'
    status VARCHAR(30) DEFAULT 'todo',  -- 'todo', 'doing', 'review', 'done'
    prioridade VARCHAR(20),
    prazo DATE,
    responsavel VARCHAR(200),           -- nome ou email (multi-user fase 2)
    responsavel_user_id UUID,
    notas TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_tarefas_campanha ON tarefas_campanha(campanha_id, status);

-- Decisoes de campanha registradas (audit trail de decisoes humanas)
CREATE TABLE campaign_decisions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campanha_id UUID NOT NULL REFERENCES campanhas(id) ON DELETE CASCADE,
    user_id UUID NOT NULL,
    tipo VARCHAR(50),                   -- 'aprovacao_briefing', 'mudanca_orcamento', 'mudanca_territorio', 'mudanca_tema'
    descricao TEXT NOT NULL,
    recomendacao_original_id UUID,      -- se a decisao foi baseada em uma recomendacao
    divergiu_da_recomendacao BOOLEAN DEFAULT FALSE,
    justificativa_divergencia TEXT,     -- por que o coordenador discordou da IA
    created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_decisions_campanha ON campaign_decisions(campanha_id, created_at DESC);
```

### Edge Functions da Central de Execucao

| Funcao | Tipo | O que faz |
|---|---|---|
| `api/execucao/ordens` | HTTP | CRUD ordens de producao |
| `api/execucao/ordens/gerar` | HTTP | Gera ordens automaticamente a partir de recomendacoes aprovadas |
| `api/execucao/tarefas` | HTTP | CRUD tarefas (kanban) |
| `api/execucao/decisoes` | HTTP | Registra decisoes do coordenador |
| `api/execucao/dashboard` | HTTP | Resumo operacional (pendentes, em andamento, concluidas) |

### Frontend — Central de Execucao

```
src/routes/
├── execucao/
│   ├── index.tsx               -- Dashboard operacional (KPIs + kanban resumido)
│   ├── ordens.tsx              -- Lista de ordens de producao + filtros
│   ├── ordem.$id.tsx           -- Detalhe da ordem + aprovar/rejeitar
│   ├── tarefas.tsx             -- Kanban (todo/doing/review/done)
│   └── decisoes.tsx            -- Historico de decisoes da campanha
```

### Fluxo de Geracao Automatica de Ordens

1. Coordenador acessa tela de Recomendacoes
2. Seleciona recomendacoes para executar
3. Clica "Gerar Ordens de Producao"
4. Sistema chama Gemini para transformar cada recomendacao em ordem estruturada:
   - Titulo sugerido
   - Tema + narrativa
   - Legenda inicial
   - CTA
   - Formato recomendado
   - Prioridade + prazo
5. Coordenador revisa, ajusta e aprova
6. Sistema cria tarefas no kanban
7. Equipe executa
8. Compliance valida (modulo Auditoria)

### Prompt para Gerar Ordem de Producao

```
PROMPT: gerar_ordem_producao

INPUT: {recomendacao, candidato, territorio}

INSTRUCAO:
Transforme esta recomendacao estrategica em uma ordem de producao executavel.
Retorne JSON:
{
  "titulo": "string — titulo do criativo/acao",
  "tema": "string",
  "narrativa": "string — max 100 palavras, angulo narrativo",
  "legenda_sugerida": "string — para redes sociais, max 280 chars",
  "cta": "string — chamada para acao",
  "formato": "video_15s|video_30s|carrossel|imagem|stories|panfleto|banner",
  "prioridade": "urgente|alta|media|baixa",
  "prazo_sugerido_dias": numerico,
  "observacoes": "string — notas para equipe de producao"
}

Tom: direto, operacional. Nao e estrategia, e briefing de producao.
```

---

# 7. ARQUITETURA FRONTEND

## 7.1 Estrutura de Pastas

```
src/
├── routes/
│   ├── __root.tsx              -- layout global (sidebar + header)
│   ├── index.tsx               -- redirect para /dashboard
│   ├── login.tsx
│   ├── cadastro.tsx            -- onboarding 3 steps
│   ├── dashboard/
│   │   └── index.tsx           -- KPIs + mapa miniatura + ranking
│   ├── radar/
│   │   └── index.tsx           -- mapa interativo fullscreen + sidebar
│   ├── analise/
│   │   ├── territorial.tsx     -- espectro + perfil + comparativo
│   │   └── candidato.tsx       -- DNA do candidato
│   ├── meta-votos/
│   │   └── index.tsx           -- coeficiente + simulador + ranking
│   ├── temas/
│   │   └── index.tsx           -- Central de Temas (dominantes/emergentes/queda)
│   ├── simulador/
│   │   └── index.tsx           -- Simulador de Orcamento
│   ├── concorrencia/
│   │   └── index.tsx           -- Radar de Concorrencia (timeline + alertas)
│   ├── relatorios/
│   │   └── index.tsx           -- gerar + historico
│   ├── briefings/
│   │   └── index.tsx           -- criativo + coordenador + rua
│   ├── execucao/
│   │   ├── index.tsx           -- Dashboard operacional
│   │   ├── ordens.tsx          -- Ordens de producao
│   │   ├── tarefas.tsx         -- Kanban (todo/doing/review/done)
│   │   └── decisoes.tsx        -- Historico de decisoes
│   └── config/
│       ├── perfil.tsx          -- perfil candidato
│       ├── plano.tsx           -- assinatura
│       └── equipe.tsx          -- multi-usuario (fase 2)
├── components/
│   ├── map/
│   │   ├── RadarMap.tsx        -- componente Leaflet principal
│   │   ├── HeatmapLayer.tsx    -- camada de calor
│   │   ├── MarkerCluster.tsx   -- agrupamento de pins
│   │   └── ZoneDrawer.tsx      -- drawer com detalhes da zona
│   ├── charts/
│   │   ├── EspectroChart.tsx   -- donut chart espectro ideologico
│   │   ├── DemografiaChart.tsx -- barras faixa etaria/genero
│   │   └── ScoreGauge.tsx      -- gauge para IOC/IAT/CVP
│   ├── dashboard/
│   │   ├── KPICards.tsx
│   │   ├── RankingTable.tsx
│   │   └── MiniMap.tsx
│   ├── briefing/
│   │   ├── BriefingCard.tsx
│   │   └── BriefingViewer.tsx
│   └── ui/                     -- shadcn/ui components
├── lib/
│   ├── supabase.ts             -- client
│   ├── api.ts                  -- wrappers das Edge Functions
│   ├── map-utils.ts            -- helpers Leaflet
│   └── format.ts               -- formatacao numeros BR
└── hooks/
    ├── useRadar.ts             -- query + cache da consulta por raio
    ├── useCampanha.ts          -- dados da campanha ativa
    ├── useScores.ts            -- scores territoriais
    └── useAuth.ts              -- sessao + plano
```

## 7.2 Features Adicionais Obrigatorias

### Central de Temas

**O que faz:** Identifica temas dominantes, emergentes e em queda por territorio.

**Fontes:** noticias_locais + google_trends + meta_anuncios_politicos

**Tabela:**

```sql
CREATE TABLE central_temas (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campanha_id UUID NOT NULL REFERENCES campanhas(id) ON DELETE CASCADE,
    cd_municipio INT,
    sg_uf CHAR(2) NOT NULL,
    tema VARCHAR(100) NOT NULL,
    status VARCHAR(20) NOT NULL,        -- 'dominante', 'emergente', 'queda', 'estavel'
    score_relevancia DECIMAL(5,2),      -- 0-100
    mencoes_noticias INT DEFAULT 0,
    interesse_trends INT,               -- 0-100
    mencoes_ads INT DEFAULT 0,
    periodo_referencia VARCHAR(20),     -- '7d', '30d', '90d'
    calculado_em TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_central_temas_camp ON central_temas(campanha_id, sg_uf);
```

**Logica de classificacao:**
- **Dominante:** score > 70 e estavel ou crescendo
- **Emergente:** score cresceu >30% nos ultimos 7 dias
- **Queda:** score caiu >30% nos ultimos 7 dias
- **Estavel:** variacao < 10%

**Frontend:** Tela com cards por tema, sparkline de evolucao, filtro por UF/municipio. Tag "match com candidato" quando tema esta nos temas_principais do DNA.

### Simulador de Orcamento

**O que faz:** Recebe orcamento total e distribui entre territorios baseado nos scores.

**Endpoint:** `POST /api/simulador/orcamento`

**Input:**
```json
{
  "campanha_id": "uuid",
  "orcamento_total": 100000,
  "periodo_dias": 45,
  "estrategia": "agressiva|equilibrada|conservadora"
}
```

**Output:**
```json
{
  "distribuicao": [
    {
      "municipio": "MARICA",
      "orcamento_alocado": 15000,
      "percentual": 15,
      "ioc": 85,
      "iat": 78,
      "cvp_estimado": 8.50,
      "votos_potenciais": 1765,
      "justificativa": "Alta afinidade + baixa concorrencia"
    }
  ],
  "resumo": {
    "total_alocado": 100000,
    "votos_potenciais_total": 11800,
    "cvp_medio": 8.47,
    "territorios_cobertos": 12
  }
}
```

**Logica:**
```
peso_territorio = IOC * IAT * (100 - Concorrencia) / 10000
orcamento_territorio = orcamento_total * peso_territorio / soma_pesos

Se estrategia = 'agressiva': concentrar 60% nos top 3
Se estrategia = 'equilibrada': distribuir proporcional aos scores
Se estrategia = 'conservadora': distribuir uniforme com teto de 15% por territorio
```

**Frontend:** Slider de orcamento + tabela de distribuicao + grafico de pizza + mapa com tamanho do circulo proporcional ao investimento. Botao "Gerar Briefing de Trafego" que alimenta o gerador de briefing.

### Radar de Concorrencia

**O que faz:** Monitora presenca digital observavel de concorrentes na regiao.

**Fontes:** meta_anuncios_politicos (Ad Library) + noticias_locais

**Tabela:**

```sql
CREATE TABLE radar_concorrencia (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campanha_id UUID NOT NULL REFERENCES campanhas(id) ON DELETE CASCADE,
    cd_municipio INT,
    sg_uf CHAR(2) NOT NULL,
    concorrente_nome VARCHAR(200),
    concorrente_partido VARCHAR(20),
    tipo_observacao VARCHAR(50),        -- 'anuncio_meta', 'noticia', 'evento'
    descricao TEXT,
    tema_classificado VARCHAR(100),
    gasto_estimado DECIMAL(10,2),
    data_observacao DATE,
    fonte VARCHAR(100),
    coletado_em TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_concorrencia_camp ON radar_concorrencia(campanha_id, sg_uf);
CREATE INDEX idx_concorrencia_data ON radar_concorrencia(data_observacao DESC);
```

**Frontend:** Timeline de atividades observadas + filtro por territorio + alertas quando concorrente investe pesado em zona do candidato.

### Mapa de Oportunidades (Camadas Multiplas)

**O que faz:** Mapa com toggle de camadas. Cada camada colore os territorios por um indice diferente.

**Camadas disponiveis:**

| Camada | Fonte | Cor |
|---|---|---|
| Oportunidade (IOC) | scores_territoriais.ioc_score | Verde (alto) → Vermelho (baixo) |
| Afinidade (IAT) | scores_territoriais.iat_score | Azul (alto) → Cinza (baixo) |
| Concorrencia | scores_territoriais.concorrencia_score | Vermelho (saturado) → Verde (livre) |
| Risco | scores_territoriais.risco_score | Vermelho (alto) → Verde (baixo) |
| Abstencao | tse_votacao_secao (calculado) | Laranja (alta) → Verde (baixa) |
| Comparecimento | tse_votacao_secao (calculado) | Verde (alto) → Vermelho (baixo) |

**Frontend:** Leaflet com LayerControl. Cada camada e um heatmap ou choropleth separado. O usuario liga/desliga camadas. Legenda dinamica muda conforme camada ativa.

**Endpoint:** `GET /api/radar/mapa-camadas?campanha_id=X&camada=ioc&uf=RJ`

Retorna GeoJSON com features coloridas pelo score da camada selecionada.

## 7.3 Tela Principal — Radar (Mapa Interativo)

**Layout:**
```
┌─────────────────────────────────────────────────────────┐
│ Header: Logo + Candidato + Campanha + Notificacoes      │
├───────────┬─────────────────────────────────────────────┤
│ Sidebar   │                                             │
│ (300px)   │           MAPA LEAFLET                      │
│           │           (fullscreen)                       │
│ - Busca   │                                             │
│ - Filtros │     [pins de locais de votacao]              │
│ - Raio    │     [camada de calor]                        │
│ - Espectro│     [zonas coloridas]                        │
│ - Perfil  │                                             │
│ - Score   │                                             │
│           │                                             │
│ [Gerar    │                                             │
│  Relatorio│                                             │
│  PDF]     │                                             │
├───────────┼─────────────────────────────────────────────┤
│           │ Drawer (bottom): detalhes zona selecionada  │
└───────────┴─────────────────────────────────────────────┘
```

**Interacoes:**
1. Click no mapa → define ponto central
2. Slider de raio (1-5km) → atualiza circulo + consulta
3. Filtros na sidebar → refina resultados
4. Click em pin → abre drawer com detalhes
5. Botao "Gerar Relatorio" → POST /api/relatorio/gerar

## 7.3 Bibliotecas Frontend

| Lib | Versao | Uso |
|---|---|---|
| react-leaflet | 4.x | Wrapper React para Leaflet |
| leaflet.heat | 0.2.0 | Plugin de mapa de calor |
| leaflet.markercluster | 1.5.3 | Agrupamento de markers |
| recharts | 2.x | Graficos (barras, donuts, gauges) |
| @tanstack/react-query | 5.x | Cache e fetch de dados |
| react-hook-form | 7.x | Formularios |
| zod | 3.x | Validacao |
| jspdf | 2.x | Geracao PDF client-side (alternativa leve) |

---

# 8. PLANO DE ESCALABILIDADE

## 8.1 Cenarios

### 1 Cliente (MVP — Ricardinho)

| Recurso | Config | Custo |
|---|---|---|
| Supabase | Free tier | $0 |
| Vercel | Hobby | $0 |
| Gemini | Pay as you go | ~$5/mes |
| Geocodificacao | Nominatim | $0 |
| **Total** | | **~$5/mes** |

Dados: apenas RJ. ~1.1M registros votacao. SQLite funciona para prototipagem, PostgreSQL para producao.

### 10 Clientes

| Recurso | Config | Custo |
|---|---|---|
| Supabase | Pro ($25/mes) | $25 |
| Vercel | Pro ($20/mes) | $20 |
| Gemini | ~$50/mes | $50 |
| Noticias | RSS gratuito | $0 |
| **Total** | | **~$95/mes (~R$570)** |

Dados: RJ + SP. ~6.7M registros. PostgreSQL obrigatorio. Materialized views aguentam.

### 100 Clientes

| Recurso | Config | Custo |
|---|---|---|
| Supabase | Pro + addons ($100-200) | $150 |
| Vercel | Pro | $20 |
| Gemini | ~$500/mes | $500 |
| Google Maps Geocoding | Batch | ~$50/mes |
| Upstash Redis | Pro | $10 |
| **Total** | | **~$730/mes (~R$4.380)** |

Dados: Brasil completo (~26 UFs). ~50M registros votacao. Particionamento por ano obrigatorio. Connection pooling (Supavisor). Cache agressivo de scores.

**Acoes necessarias para escalar de 10 → 100:**
1. Importar dados de todos os estados
2. Geocodificar locais via Google Maps API (batch)
3. Implementar cache Redis para consultas frequentes
4. Adicionar connection pooling
5. Implementar queue para geracao de relatorios (evitar timeout)

### 1000 Clientes

| Recurso | Config | Custo |
|---|---|---|
| Supabase | Enterprise ou AWS RDS | $500-1000 |
| Vercel | Enterprise | $200 |
| Gemini | ~$5000/mes | $5000 |
| Redis | Cluster | $50 |
| CDN/Storage | Cloudflare R2 | $20 |
| **Total** | | **~$5.770/mes (~R$34.620)** |

**Acoes necessarias para escalar de 100 → 1000:**
1. Migrar para AWS RDS + PostGIS (ou Supabase Enterprise)
2. Separar read replicas (leitura) de write primary
3. Implementar CDN para tiles de mapa e assets estaticos
4. Queue distribuida para jobs de IA (BullMQ/Inngest)
5. Monitoramento (Sentry + Grafana)
6. Multi-region (se necessario)

## 8.2 Gargalos Previstos

| Gargalo | Quando | Solucao |
|---|---|---|
| Geocodificacao | 187k locais x $5/1000 = $935 | Batch offline, cache permanente |
| Gemini rate limit | >100 clientes gerando briefings simultaneos | Queue + retry com backoff |
| PostGIS queries | >50M registros + muitas consultas simultaneas | Materialized views + cache Redis |
| PDF generation | >10 simultaneos | Queue async + webhook de conclusao |
| Supabase connections | >200 concorrentes | Supavisor pooling + read replicas |

---

# 9. SEGURANCA

| Medida | Implementacao |
|---|---|
| Autenticacao | Supabase Auth (JWT) |
| Autorizacao | RLS por user_id/campanha_id |
| Sessao unica | Tabela active_sessions (modelo Netflix) |
| Rate limiting | Upstash Redis |
| HTTPS | Vercel (automatico) |
| Secrets | Supabase Vault (env vars) |
| Webhook Kiwify | Idempotencia via product_id |
| CSP Headers | Vercel config |
| Input validation | Zod em todas as Edge Functions |

---

# 10. DECISOES ARQUITETURAIS

| # | Decisao | Alternativa descartada | Justificativa |
|---|---|---|---|
| 1 | PostgreSQL + PostGIS no Supabase | SQLite + haversine Python | Queries espaciais nativas, escala, RLS, multi-tenant |
| 2 | Edge Functions (Deno) | FastAPI separado | Menos infra, deploy integrado, auth gratis |
| 3 | Leaflet + OSM | Google Maps | Gratuito, sem API key, customizavel |
| 4 | Materialized views | Cache em Redis | Mais simples, sem infra extra, refresh via pg_cron |
| 5 | Gemini Flash para batch | GPT-4 mini | Mais barato, contexto maior, bom em PT-BR |
| 6 | Particionamento por ano | Tabela unica | Votacao cresce a cada eleicao, queries filtram por ano |
| 7 | JSONB para detalhes de score | Colunas individuais | Flexibilidade para mudar formula sem migration |
| 8 | Supabase Storage para PDFs | S3 direto | Integrado, RLS, sem config extra |
| 9 | Upstash Redis para rate limit | Rate limit em memoria | Persiste entre deploys, distribuido |
| 10 | pg_cron para jobs | Vercel Cron | Mais confiavel, acesso direto ao banco |

---

# 11. MAPEAMENTO SQLite → PostgreSQL (Migracao)

O banco atual em SQLite (980MB) precisa ser migrado. Mapeamento:

| SQLite atual | PostgreSQL novo | Observacao |
|---|---|---|
| candidatos | tse_candidatos | Adicionar UNIQUE(ano_eleicao, sq_candidato) |
| votacao_secao | tse_votacao_secao | Particionar por ano_eleicao |
| locais_votacao | tse_locais_votacao | Adicionar campo coordenadas GEOGRAPHY + trigger |
| perfil_eleitorado | tse_perfil_eleitorado | Sem mudanca estrutural |
| vw_espectro_zona (view) | mv_espectro_zona (materialized) | Trocar por materialized view |
| — | ibge_municipios | NOVO |
| — | campanhas | NOVO |
| — | candidato_perfil | NOVO |
| — | scores_territoriais | NOVO |
| — | recomendacoes | NOVO |
| — | noticias_locais | NOVO |
| — | google_trends | NOVO |
| — | meta_anuncios_politicos | NOVO |
| — | planos_usuario | NOVO |

**Script de migracao:** Exportar SQLite como CSV → COPY para PostgreSQL via psql ou script Node.

---

# 12. PROXIMOS PASSOS

Apos aprovacao desta arquitetura:

1. **Priorizar e Fatiar MVP** — definir o que entra em cada fase
2. **Salvar como documento oficial** — este documento
3. **Comecar a codar** — na sequencia definida pelo MVP

---

*Radar Eleitoral © 2026 · Sinal Verde · Volare Intelligence*
