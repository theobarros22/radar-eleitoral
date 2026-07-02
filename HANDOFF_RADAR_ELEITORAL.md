# HANDOFF — Radar Eleitoral: Estado Atual do Projeto

> **Instrucoes para qualquer IA/plataforma:** Este documento contem TODO o contexto necessario para continuar o desenvolvimento do Radar Eleitoral. Leia integralmente antes de agir. O dev (Theo Barros) e iniciante em programacao mas expert em estrategia/marketing.
> **Gerado:** 10/06/2026 | **Confidencial**

---

## 1. O QUE E O PROJETO

**Sinal Verde** (sinalverde.ia.br) = plataforma SaaS de inteligencia eleitoral para eleicoes 2026.

Modulos:
1. **Auditoria** (Compliance IA) — PRONTO e em producao
2. **Radar Eleitoral** (Geointeligencia) — EM DESENVOLVIMENTO (este projeto)
3. **Meta Inteligente** (Coeficiente Eleitoral) — PLANEJADO
4. **Assistente IA** (Chat estrategico) — PLANEJADO

**Tese:** "O mercado nao precisa de mais dashboards. Precisa saber o que fazer com os dados."

**Fundador:** Theo Barros (Mestre Theo) — empreendedor, fotografo, estrategista. Marica/RJ.

---

## 2. O QUE O RADAR FAZ

Dado um ponto no mapa + raio (1-5 km), o Radar:
1. Identifica secoes eleitorais no raio
2. Cruza com votacao historica do TSE (partido/espectro)
3. Analisa perfil demografico (idade, genero, escolaridade)
4. Calcula meta de votos (coeficiente eleitoral)
5. Classifica zonas: Alto Potencial | Fidelizado | Hostil
6. Gera relatorio PDF + parametros de trafego pago

---

## 3. O QUE JA FOI FEITO (sessao 10/06/2026)

### 3.1 Download dos dados TSE — CONCLUIDO

7 datasets baixados e extraidos em `D:\PROJETO RADAR ELEITORAL\dados_tse\`:

| Dataset | Conteudo | Tamanho ZIP |
|---|---|---|
| votacao_2024 | Votos por candidato/municipio/zona (municipais 2024) | 49MB |
| votacao_2022 | Votos por candidato/municipio/zona (gerais 2022) | 552MB |
| cand_2024 | Candidatos municipais 2024 | 60MB |
| cand_2022 | Candidatos gerais 2022 | 4MB |
| perfil_2024 | Perfil eleitorado 2024 | 178MB |
| perfil_2022 | Perfil eleitorado 2022 | 42MB |
| locais_2024 | Locais de votacao 2024 (eleitorado por local) | 43MB |

**Fonte:** https://cdn.tse.jus.br/estatistica/sead/odsele/
**Formato CSV:** separador `;`, encoding `latin-1`
**URL locais (corrigida):** `eleitorado_locais_votacao/eleitorado_local_votacao_2024.zip`

### 3.2 Banco SQLite — CONCLUIDO

**Arquivo:** `D:\PROJETO RADAR ELEITORAL\radar_eleitoral.db` (980MB)
**Filtro aplicado:** apenas dados de RJ e SP

| Tabela | Registros | Descricao |
|---|---|---|
| candidatos | 102.382 | Candidatos RJ+SP (2022 gerais + 2024 municipais) |
| votacao_secao | 6.727.878 | Votos por candidato/zona/secao |
| locais_votacao | 187.895 | Locais de votacao com endereco (SEM geocodificacao ainda) |
| perfil_eleitorado | 2.672.207 | Perfil demografico por secao |

**View criada:** `vw_espectro_zona` — classifica votos por espectro ideologico:
- DIREITA: PL, PP, REPUBLICANOS, UNIAO, PSD, NOVO
- CENTRO: MDB, PSDB, CIDADANIA, PODEMOS, SOLIDARIEDADE
- ESQUERDA: PT, PSOL, PCdoB, PDT, PSB, PV, REDE
- OUTRO: demais partidos

### 3.3 Dados de espectro ja disponiveis

**RJ 2024 (municipais):**
- DIREITA: 19.320.524 votos (55%)
- OUTRO: 5.870.858 (17%)
- ESQUERDA: 4.944.222 (14%)
- CENTRO: 4.887.634 (14%)

**SP 2024 (municipais):**
- DIREITA: 40.083.076 votos (37%)
- CENTRO: 23.687.024 (22%)
- ESQUERDA: 22.410.288 (21%)
- OUTRO: 22.262.352 (20%)

**Municipios no banco:** RJ: 92 | SP: 645

---

## 4. SCHEMA DO BANCO

```sql
CREATE TABLE candidatos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ano_eleicao INT, sg_uf VARCHAR(2), cd_municipio INT,
    nm_municipio VARCHAR(100), sq_candidato BIGINT,
    nr_candidato INT, nm_urna_candidato VARCHAR(100),
    nm_candidato VARCHAR(200), nr_partido INT, sg_partido VARCHAR(20),
    ds_cargo VARCHAR(50), ds_sit_tot_turno VARCHAR(50), qt_votos_nominais INT
);

CREATE TABLE votacao_secao (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ano_eleicao INT, sg_uf VARCHAR(2), cd_municipio INT,
    nm_municipio VARCHAR(100), nr_zona INT, nr_secao INT,
    nr_local_votacao INT, sq_candidato BIGINT, nr_votavel INT,
    nm_votavel VARCHAR(100), nr_partido INT, sg_partido VARCHAR(20),
    qt_votos INT, ds_cargo VARCHAR(50)
);

CREATE TABLE locais_votacao (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sg_uf VARCHAR(2), cd_municipio INT, nm_municipio VARCHAR(100),
    nr_zona INT, nr_local_votacao INT, nm_local_votacao VARCHAR(200),
    ds_endereco VARCHAR(300), nm_bairro VARCHAR(100), nr_cep VARCHAR(10),
    latitude FLOAT, longitude FLOAT, geocodificado BOOLEAN DEFAULT 0
);

CREATE TABLE perfil_eleitorado (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ano_eleicao INT, sg_uf VARCHAR(2), cd_municipio INT,
    nr_zona INT, nr_secao INT, ds_faixa_etaria VARCHAR(50),
    ds_grau_escolaridade VARCHAR(100), ds_genero VARCHAR(20), qt_eleitores INT
);

-- Indices
CREATE INDEX idx_votacao_zona ON votacao_secao(nr_zona, nr_secao);
CREATE INDEX idx_votacao_partido ON votacao_secao(sg_partido);
CREATE INDEX idx_votacao_municipio ON votacao_secao(cd_municipio);
CREATE INDEX idx_cand_sq ON candidatos(sq_candidato);
CREATE INDEX idx_locais_zona ON locais_votacao(nr_zona, nr_local_votacao);
CREATE INDEX idx_perfil_zona ON perfil_eleitorado(nr_zona, nr_secao);

-- View espectro ideologico
CREATE VIEW vw_espectro_zona AS
SELECT ano_eleicao, sg_uf, cd_municipio, nr_zona,
  CASE
    WHEN sg_partido IN ('PL','PP','REPUBLICANOS','UNIAO','PSD','NOVO') THEN 'DIREITA'
    WHEN sg_partido IN ('MDB','PSDB','CIDADANIA','PODEMOS','SOLIDARIEDADE') THEN 'CENTRO'
    WHEN sg_partido IN ('PT','PSOL','PCdoB','PDT','PSB','PV','REDE') THEN 'ESQUERDA'
    ELSE 'OUTRO'
  END as espectro,
  SUM(qt_votos) as total_votos
FROM votacao_secao GROUP BY 1, 2, 3, 4, 5;
```

---

## 5. SCRIPTS EXISTENTES

| Script | Local | O que faz |
|---|---|---|
| `radar_download_e_importar.py` | `C:\Users\Theo Barros\CREDENCIAIS DO INSTARAM\` | Download TSE + criacao SQLite + importacao (JA EXECUTADO) |

---

## 6. PROXIMOS PASSOS (em ordem de prioridade)

### 6.1 GEOCODIFICACAO (PROXIMO IMEDIATO)
- 187.895 locais de votacao tem endereco mas latitude/longitude = NULL
- Usar Nominatim (gratuito, rate limit 1 req/s) ou Google Maps Geocoding API (pago, rapido)
- Comecar por Marica/RJ (base do cliente piloto Ricardinho)
- Atualizar campos `latitude`, `longitude`, `geocodificado` na tabela `locais_votacao`
- **Funcao haversine** para calculo de distancia (SQLite nao tem PostGIS):

```python
import math
def haversine(lat1, lon1, lat2, lon2):
    R = 6371000
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp, dl = math.radians(lat2-lat1), math.radians(lon2-lon1)
    a = math.sin(dp/2)**2 + math.cos(p1)*math.cos(p2)*math.sin(dl/2)**2
    return 2*R*math.atan2(math.sqrt(a), math.sqrt(1-a))
```

### 6.2 MOTOR DE CONSULTA POR RAIO
- Input: lat, lon, raio (metros), partido, ano
- Encontrar locais de votacao no raio (haversine)
- Agregar votos por partido/espectro nas zonas encontradas
- Classificar: Alto Potencial | Fidelizado | Hostil

### 6.3 COEFICIENTE ELEITORAL
- Calcular QE = total_votos / vagas
- Meta minima = votos do ultimo eleito do partido
- Meta segura = ultimo eleito * 1.3

### 6.4 MAPA + INTERFACE
- Mapa de calor com Folium (MVP) ou Leaflet.js (producao)
- Interface Gradio para MVP local
- Integracao com frontend TanStack Start (producao)

### 6.5 PDF + RELATORIO
- ReportLab para gerar PDF com analise por zona
- Incluir parametros de trafego pago (Meta Ads)

---

## 7. CLIENTES PILOTO

**Ricardinho** — PL, vereador Marica/RJ (6k votos 2024), quer dep. federal RJ 2026.
- Dados ja no banco: votos dele por secao + PL no RJ
- Aliado: Sargento Simoes (1o suplente)
- PENDENTE: nome e numero de urna exatos

**Natthalia Paccola** — Solidariedade #77, dep. federal SP. 3M+ seguidores. Fase 2.

**Dr. Igor Pimentel** — advogado eleitoral, 1o piloto do modulo Auditoria.

---

## 8. STACK TECNICA

### MVP (atual — Python local)
- Python 3.14 + SQLite + Pandas + Geopy + Folium + ReportLab + Gradio
- Banco: `D:\PROJETO RADAR ELEITORAL\radar_eleitoral.db`
- Dados brutos: `D:\PROJETO RADAR ELEITORAL\dados_tse\`

### Producao (futuro)
- TanStack Start v1 + React 19 + TypeScript + Vite 7 + Tailwind v4 + shadcn/ui
- Supabase PostgreSQL + PostGIS (Project ID: fiukmjkixjdiomkcbdat)
- Vercel + Leaflet.js
- Gemini 2.5 Flash (para IA)

### Parceria UPD8 (potencial)
- AWS RDS PostgreSQL + PostGIS + Lambda + S3 + CloudFront + FastAPI
- Reuniao com Fernando Falaschi em 11/06/2026

---

## 9. MODULO AUDITORIA (JA EM PRODUCAO)

- Repo: `C:\Users\Theo Barros\projetos\bright-program-pal` (GitHub: theobarros22/bright-program-pal, privado)
- Dominio: sinalverde.ia.br
- O que faz: analisa pecas de campanha contra legislacao TSE + Meta Ads + LGPD
- Planos: Teste R$147 | Mensal R$297 | Pro R$597

**Bugs P0 pendentes:**
- Webhook Kiwify sem idempotencia (usar product_id)
- auditorias_usadas_mes sem reset (precisa pg_cron)
- Rate limit em memoria (migrar para Upstash)
- Trial OTP depende do Resend (nao configurado)

---

## 10. QUERIES UTEIS PARA COMECAR

```sql
-- Votos do PL em Marica 2024
SELECT nr_zona, SUM(qt_votos) as total
FROM votacao_secao
WHERE sg_uf='RJ' AND nm_municipio LIKE '%MARIC%' AND sg_partido='PL' AND ano_eleicao=2024
GROUP BY nr_zona ORDER BY total DESC;

-- Espectro por zona em Marica
SELECT * FROM vw_espectro_zona
WHERE sg_uf='RJ' AND cd_municipio IN (
    SELECT DISTINCT cd_municipio FROM votacao_secao WHERE nm_municipio LIKE '%MARIC%'
) AND ano_eleicao=2024;

-- Perfil demografico Marica
SELECT ds_faixa_etaria, ds_genero, SUM(qt_eleitores) as total
FROM perfil_eleitorado
WHERE sg_uf='RJ' AND cd_municipio IN (
    SELECT DISTINCT cd_municipio FROM locais_votacao WHERE nm_municipio LIKE '%MARIC%'
) AND ano_eleicao=2024
GROUP BY ds_faixa_etaria, ds_genero ORDER BY total DESC;

-- Locais de votacao em Marica (para geocodificar)
SELECT id, nm_local_votacao, ds_endereco, nm_bairro, nr_cep
FROM locais_votacao
WHERE sg_uf='RJ' AND nm_municipio LIKE '%MARIC%';

-- Top candidatos PL Marica 2024
SELECT nm_votavel, SUM(qt_votos) as total
FROM votacao_secao
WHERE sg_uf='RJ' AND nm_municipio LIKE '%MARIC%' AND sg_partido='PL' AND ano_eleicao=2024
GROUP BY nm_votavel ORDER BY total DESC LIMIT 20;
```

---

## 11. CRONOGRAMA

| Semana | Entrega | Status |
|---|---|---|
| 1-2 (10-20/Jun) | Download TSE + importacao + schema | CONCLUIDO |
| 3 (23-27/Jun) | Geocodificacao RJ | PROXIMO |
| 4 (30/Jun-4/Jul) | Motor consulta + mapa | |
| 5 (7-11/Jul) | Meta votos + PDF | |
| 6 (14-18/Jul) | Interface Gradio MVP | |
| 7 (21-25/Jul) | Integracao frontend Sinal Verde | |
| 8 (28/Jul-1/Ago) | Assistente IA + Gerador | |
| **16/AGO** | **LANCAMENTO** | |

---

## 12. ARQUIVOS DO PROJETO

| Arquivo | Local | Descricao |
|---|---|---|
| `radar_eleitoral.db` | `D:\` | Banco SQLite com todos os dados TSE (980MB) |
| `dados_tse/` | `D:\` | CSVs brutos extraidos dos ZIPs do TSE |
| `radar_download_e_importar.py` | `C:\Users\Theo Barros\CREDENCIAIS DO INSTARAM\` | Script de download + importacao |
| `DOSSIE_RADAR_ELEITORAL_COMPLETO_2026.md` | `C:\Users\Theo Barros\Downloads\` | Dossie master do projeto |
| `HANDOFF_RADAR_ELEITORAL.md` | `C:\Users\Theo Barros\Desktop\` | Este arquivo |

---

## 13. CONCORRENTES (para contexto)

| Concorrente | O que faz | Preco | Falta |
|---|---|---|---|
| Confirma (confirma.site) | Geo, mapa do voto | R$500-1.500/mes | Sem IA, sem compliance |
| ELEJA.ME | "Google Maps da politica" | Nao publico | Sem IA, sem compliance |
| PoliticAI | WhatsApp AI, sentimento | R$3-10k/mes | Sem geo, sem compliance |
| LideraAI | CRM + IA + mapas | R$5-15k/mes | Sem compliance |

**Diferencial Sinal Verde:** unico que une compliance + geointeligencia.

---

*Sinal Verde + Radar Eleitoral - 2026 - Comando Eleitoral - Volare Intelligence*
*Documento gerado automaticamente em 10/06/2026 via Claude Code*
