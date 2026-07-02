# DOSSIE COMPLETO — SINAL VERDE + RADAR ELEITORAL
## Documento Master para Desenvolvimento, Estratégia e Handoff

> **Instruções para qualquer IA:** Este é o documento-mãe. Contém TUDO: visão, arquitetura, mercado, concorrentes, pricing, schema, scripts, queries, roadmap, parceiros. Leia integralmente antes de agir. O dev é iniciante em programação mas expert em estratégia/marketing.
> **Atualizado:** 10/06/2026 · **Confidencial.**

---

# 1. VISÃO GERAL

**Sinal Verde** = plataforma SaaS de inteligência eleitoral (sinalverde.ia.br)
- Módulo 1: **Auditoria** (Compliance IA) — ✅ PRONTO
- Módulo 2: **Radar Eleitoral** (Geointeligência) — 🔄 EM DESENVOLVIMENTO
- Módulo 3: **Meta Inteligente** (Coeficiente Eleitoral) — 🔄 PLANEJADO
- Módulo 4: **Assistente IA** (Chat estratégico) — 🔄 PLANEJADO
- Módulo 5: **Gerador de Conteúdo + Compliance** — ⬜ FASE 2
- Módulo 6: **Monitor de Adversários** — ⬜ FASE 2

**Tese:** "O mercado não precisa de mais dashboards. Precisa saber o que fazer com os dados."
**Sinergia:** O Radar diz ONDE ir. A Auditoria garante que está LEGAL. A Meta diz QUANTO precisa. O Assistente diz O QUE fazer.

**Fundador:** Theo Barros (Mestre Theo) — empreendedor, fotógrafo, estrategista. Maricá/RJ. Background: Banco Fator. Solo founder usando IA como parceiro dev.

---

# 2. MÓDULO AUDITORIA (EXISTENTE)

**O que faz:** Analisa peças de campanha contra TSE (Lei 9.504/97, Res. 23.610/23.755/23.760), Meta Ads, Google Ads, LGPD. Output: semáforo, score 0-100, base legal, PDF.

**Stack:** TanStack Start v1 + React 19 + TypeScript + Vite 7 + Tailwind v4 + shadcn/ui + Gemini 2.5 Flash + Supabase PostgreSQL (SP) + Vercel
**Domínio:** sinalverde.ia.br | **GitHub:** theobarros22/bright-program-pal (privado)
**Supabase Project ID:** fiukmjkixjdiomkcbdat
**Local repo:** C:\Users\Theo Barros\projetos\bright-program-pal

**Planos atuais:** Teste R$147 (10 auditorias, 7d) | Mensal R$297 (150/mês) | Pro R$597 (ilimitado) | Anual R$5.970

**Bugs P0 pré-vendas:** webhook Kiwify sem idempotência (usar product_id); auditorias_usadas_mes sem reset (pg_cron); rate limit em memória (→Upstash); trial OTP depende do Resend (não configurado)

---

# 3. RADAR ELEITORAL (EM DESENVOLVIMENTO)

**O que faz:** Dado um ponto no mapa + raio, o Radar:
1. Identifica seções eleitorais no raio (1-5 km)
2. Cruza com votação histórica do TSE (partido/espectro)
3. Analisa perfil demográfico (idade, gênero, escolaridade)
4. Calcula meta de votos (coeficiente eleitoral)
5. Classifica: 🟢 Alto Potencial | 🟡 Fidelizado | ⚪ Hostil
6. Gera relatório PDF + parâmetros de tráfego pago

**Fluxo:** Assessor escolhe ponto → Radar analisa zonas → IA interpreta → Relatório PDF → Assessor configura Meta Ads → Candidato caminha 1 semana depois

---

# 4. MERCADO 2026

| Dado | Valor | Fonte |
|---|---|---|
| Fundo Eleitoral | R$ 4,96 bilhões | LOA dez/2025 |
| Cargos em disputa | 1.653 | TSE |
| Candidatos estimados | ~30.000 | Base 2022 |
| Eleitores | 150M+ | TSE |
| Início propaganda | 16/08/2026 | Calendário eleitoral |
| 1º turno | 04/10/2026 | Calendário eleitoral |

TAM R$15B | SAM R$2.4B | SOM R$450M

---

# 5. CONCORRENTES

## Confirma (confirma.site) — Geo, sem IA
R$ 500-1.500/mês. Mapa do voto, calor, perfil, dados desde 2008. Sem IA, sem compliance. Dashboards estáticos.
Vídeo: https://www.youtube.com/watch?v=pv4A-IZobyU

## ELEJA.ME (elejame.com) — Geo
"Google Maps da política." Preço não público. Sem IA, sem compliance.

## PoliticAI (politicai.ia.br) — IA, sem geo
WhatsApp AI agent, fake news, agenda, sentimento. 50k+ eleitores. ~R$3-10k/mês. Sem geo, sem compliance.

## LideraAI (lideraai.app) — O mais completo
CRM + IA generativa + mapas + previsão + WhatsApp + emendas. Enterprise (~R$5-15k/mês). Sem compliance.

## Consultorias tradicionais
R$ 30-80k/relatório. Inacessível. Sem self-service.

**Tabela comparativa:**

| Feature | Confirma | PoliticAI | LideraAI | **Sinal Verde** |
|---|---|---|---|---|
| Compliance IA | ❌ | ❌ | ❌ | ✅ |
| Geointeligência | ✅ | ❌ | ✅(limitado) | ✅ |
| Meta eleitoral | ❌ | ❌ | ❌ | ✅ |
| Assistente IA | ❌ | ✅(WhatsApp) | ✅ | ✅ |
| Preço <R$500 | ✅(R$500) | ❌ | ❌ | ✅(R$97-497) |

---

# 6. ESTRATÉGIA COMPETITIVA

**Posicionamento:** "A Confirma mostra. O PoliticAI conversa. O LideraAI gerencia. O Sinal Verde DECIDE."
**Diferencial:** Ninguém une compliance + geointeligência. Essa é a tese.
**Entrada:** Pelos multiplicadores (advogados eleitorais → cada um traz 10-50 campanhas).
**NÃO fazer agora:** WhatsApp API, CRM completo, análise de sentimento, análise preditiva.

---

# 7. PRICING (do Investor Deck — valores finais)

| Plano | Preço | Público | Módulos |
|---|---|---|---|
| Start | R$ 97-147/mês | Advogados, autônomos | Auditoria (100/mês) |
| Pro | R$ 297-497/mês | Consultorias, agências pequenas | Auditoria ilim + Radar (1 município) |
| Agência | R$ 997-1.497/mês | Escritórios, agências médias | Tudo + Relatórios + Assistente IA |
| Campanha | R$ 2.500-5.000/mês | Deputados, prefeitos, partidos | Tudo + Monitor adversários + Premium |

Consultoria: R$2-5k/relatório | Gestão tráfego+intel: R$5-15k/mês | Licenciamento institucional: R$10-50k/ciclo

---

# 8. CUSTOS E PROJEÇÕES

**Operacional mensal:** R$ 750-1.500 (Vercel R$110, Supabase R$140, IA R$100-500, Maps R$50-150, Contador R$300, Suporte R$50)
**Investimento lançamento Radar:** R$ 5.200-10.000
**Break-even:** 4 clientes Pro

| Cenário | Clientes | Receita/mês | Lucro/mês | Lucro 3 meses |
|---|---|---|---|---|
| Conservador | 30 | R$ 18.600 | R$ 17.100 | R$ 51.300 |
| Realista | 80 | R$ 47.600 | R$ 45.600 | R$ 136.800 |
| Otimista | 200 | R$ 116.000 | R$ 112.500 | R$ 337.500 |

Margem: 92-97%

---

# 9. ARQUITETURA TÉCNICA

**MVP (local):** Python + SQLite + Gradio + Pandas + Geopy + Folium + ReportLab
**Produção:** TanStack Start + Supabase PostgreSQL + PostGIS + Vercel + Leaflet.js
**Com UPD8:** AWS RDS PostgreSQL + PostGIS + Lambda + S3 + CloudFront + FastAPI

PostGIS no Supabase: `CREATE EXTENSION IF NOT EXISTS postgis;`
Query de raio: `SELECT * FROM locais_votacao WHERE ST_DWithin(coordenadas::geography, ST_SetSRID(ST_MakePoint(lon, lat), 4326)::geography, 3000);`

---

# 10. DADOS DO TSE

**Fonte:** https://dadosabertos.tse.jus.br/ (CSV, separador `;`, encoding `latin-1`)

**Datasets:** votacao_secao, candidatos, perfil_eleitorado, locais_votacao, prestacao_contas
**Eleições:** 2024 municipais RJ + 2022 gerais RJ/SP
**Limitações:** seção ≠ bairro; eleitor ≠ vizinho; partido ≠ candidato; raio é heurística

---

# 11. SCHEMA DO BANCO

```sql
CREATE EXTENSION IF NOT EXISTS postgis;

CREATE TABLE candidatos (
    id SERIAL PRIMARY KEY, ano_eleicao INT, sg_uf VARCHAR(2),
    cd_municipio INT, nm_municipio VARCHAR(100), sq_candidato BIGINT UNIQUE,
    nr_candidato INT, nm_urna_candidato VARCHAR(100), nm_candidato VARCHAR(200),
    nr_partido INT, sg_partido VARCHAR(20), ds_cargo VARCHAR(50),
    ds_sit_tot_turno VARCHAR(50), qt_votos_nominais INT
);

CREATE TABLE votacao_secao (
    id SERIAL PRIMARY KEY, ano_eleicao INT, sg_uf VARCHAR(2),
    cd_municipio INT, nm_municipio VARCHAR(100), nr_zona INT, nr_secao INT,
    nr_local_votacao INT, sq_candidato BIGINT, nr_votavel INT,
    nm_votavel VARCHAR(100), nr_partido INT, sg_partido VARCHAR(20),
    qt_votos INT, ds_cargo VARCHAR(50)
);
CREATE INDEX idx_votacao_zona ON votacao_secao(nr_zona, nr_secao);
CREATE INDEX idx_votacao_partido ON votacao_secao(sg_partido);

CREATE TABLE locais_votacao (
    id SERIAL PRIMARY KEY, sg_uf VARCHAR(2), cd_municipio INT,
    nm_municipio VARCHAR(100), nr_zona INT, nr_local_votacao INT,
    nm_local_votacao VARCHAR(200), ds_endereco VARCHAR(300),
    nm_bairro VARCHAR(100), nr_cep VARCHAR(10),
    latitude FLOAT, longitude FLOAT,
    coordenadas GEOGRAPHY(POINT, 4326), geocodificado BOOLEAN DEFAULT FALSE
);
CREATE INDEX idx_locais_geo ON locais_votacao USING GIST(coordenadas);

CREATE TABLE perfil_eleitorado (
    id SERIAL PRIMARY KEY, ano_eleicao INT, sg_uf VARCHAR(2),
    cd_municipio INT, nr_zona INT, nr_secao INT,
    ds_faixa_etaria VARCHAR(50), ds_grau_escolaridade VARCHAR(100),
    ds_genero VARCHAR(20), qt_eleitores INT
);

CREATE TABLE prestacao_contas (
    id SERIAL PRIMARY KEY, ano_eleicao INT, sg_uf VARCHAR(2),
    sq_candidato BIGINT, nm_candidato VARCHAR(200), sg_partido VARCHAR(20),
    ds_cargo VARCHAR(50), vr_receita DECIMAL(15,2), vr_despesa DECIMAL(15,2)
);

CREATE TABLE active_sessions (
    id SERIAL PRIMARY KEY, user_id UUID UNIQUE,
    session_id VARCHAR(100), last_seen TIMESTAMPTZ DEFAULT NOW()
);
```

**View de espectro ideológico:**
```sql
CREATE VIEW vw_espectro_zona AS
SELECT ano_eleicao, sg_uf, cd_municipio, nr_zona,
  CASE
    WHEN sg_partido IN ('PL','PP','REPUBLICANOS','UNIÃO','PSD','NOVO') THEN 'DIREITA'
    WHEN sg_partido IN ('MDB','PSDB','CIDADANIA','PODEMOS','SOLIDARIEDADE') THEN 'CENTRO'
    WHEN sg_partido IN ('PT','PSOL','PCdoB','PDT','PSB','PV','REDE') THEN 'ESQUERDA'
    ELSE 'OUTRO'
  END as espectro,
  SUM(qt_votos) as total_votos
FROM votacao_secao GROUP BY 1,2,3,4,5;
```

---

# 12. SCRIPTS DE IMPORTAÇÃO

## Download TSE
```python
import os, zipfile, requests
BASE = "https://cdn.tse.jus.br/estatistica/sead/odsele"
DATASETS = {
    "votacao_2024": f"{BASE}/votacao_candidato_munzona/votacao_candidato_munzona_2024.zip",
    "votacao_2022": f"{BASE}/votacao_candidato_munzona/votacao_candidato_munzona_2022.zip",
    "cand_2024": f"{BASE}/consulta_cand/consulta_cand_2024.zip",
    "cand_2022": f"{BASE}/consulta_cand/consulta_cand_2022.zip",
    "perfil_2024": f"{BASE}/perfil_eleitorado/perfil_eleitorado_2024.zip",
    "locais_2024": f"{BASE}/local_votacao/local_votacao_2024.zip",
}
for name, url in DATASETS.items():
    print(f"Baixando {name}...")
    r = requests.get(url, stream=True)
    os.makedirs("dados_tse", exist_ok=True)
    zp = f"dados_tse/{name}.zip"
    with open(zp, 'wb') as f:
        for chunk in r.iter_content(8192): f.write(chunk)
    zipfile.ZipFile(zp).extractall(f"dados_tse/{name}")
    os.remove(zp)
```

## Importação SQLite
```python
import sqlite3, pandas as pd, glob
conn = sqlite3.connect("radar_eleitoral.db")
# ... criar tabelas (ver schema acima) ...
for csv in glob.glob("dados_tse/**/*.csv", recursive=True):
    df = pd.read_csv(csv, sep=';', encoding='latin-1', dtype=str, on_bad_lines='skip')
    uf_col = [c for c in df.columns if 'SG_UF' in c.upper()]
    if uf_col: df = df[df[uf_col[0]].isin(['RJ','SP'])]
    # detectar tabela pelo nome do arquivo e importar
    # ... (lógica completa no código expandido)
```

## Geocodificação
```python
from geopy.geocoders import Nominatim
import time, sqlite3
geo = Nominatim(user_agent="radar_eleitoral", timeout=10)
conn = sqlite3.connect("radar_eleitoral.db")
c = conn.cursor()
c.execute("SELECT id, ds_endereco, nm_bairro, nm_municipio, sg_uf FROM locais_votacao WHERE geocodificado=0 LIMIT 100")
for row in c.fetchall():
    endereco = f"{row[1]}, {row[2]}, {row[3]}, {row[4]}, Brasil"
    try:
        r = geo.geocode(endereco)
        if r:
            c.execute("UPDATE locais_votacao SET latitude=?, longitude=?, geocodificado=1 WHERE id=?",
                      (r.latitude, r.longitude, row[0]))
        time.sleep(1.1)  # rate limit Nominatim
    except: pass
conn.commit()
```

---

# 13. MOTOR DE GEOINTELIGÊNCIA

## Consulta por raio (haversine para SQLite)
```python
import math
def haversine(lat1, lon1, lat2, lon2):
    R = 6371000
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp, dl = math.radians(lat2-lat1), math.radians(lon2-lon1)
    a = math.sin(dp/2)**2 + math.cos(p1)*math.cos(p2)*math.sin(dl/2)**2
    return 2*R*math.atan2(math.sqrt(a), math.sqrt(1-a))

def consultar_radar(lat, lon, raio=3000, partido="PL", ano=2024):
    conn = sqlite3.connect("radar_eleitoral.db")
    # 1. Locais no raio
    locais = conn.execute("SELECT nr_zona, latitude, longitude FROM locais_votacao WHERE geocodificado=1").fetchall()
    zonas_no_raio = [l[0] for l in locais if haversine(lat, lon, l[1], l[2]) <= raio]
    zonas = list(set(zonas_no_raio))
    # 2. Votos por partido
    zstr = ','.join(str(z) for z in zonas)
    votos = conn.execute(f"SELECT sg_partido, SUM(qt_votos) FROM votacao_secao WHERE nr_zona IN ({zstr}) AND ano_eleicao={ano} GROUP BY sg_partido").fetchall()
    # 3. Classificar e recomendar
    # ... (lógica completa de classificação e recomendação)
    return resultado
```

## Coeficiente eleitoral
```python
def calcular_meta(uf, cargo, partido, ano=2022):
    VAGAS = {"RJ": {"DEPUTADO FEDERAL": 46}, "SP": {"DEPUTADO FEDERAL": 70}}
    vagas = VAGAS[uf][cargo]
    total = conn.execute(f"SELECT SUM(qt_votos) FROM votacao_secao WHERE sg_uf='{uf}' AND ano_eleicao={ano} AND ds_cargo='{cargo}'").fetchone()[0]
    QE = total / vagas
    votos_partido = conn.execute(f"SELECT SUM(qt_votos) FROM votacao_secao WHERE sg_uf='{uf}' AND ano_eleicao={ano} AND sg_partido='{partido}' AND ds_cargo='{cargo}'").fetchone()[0]
    vagas_partido = int(votos_partido / QE)
    ultimo_eleito = conn.execute(f"SELECT nm_urna_candidato, qt_votos_nominais FROM candidatos WHERE sg_uf='{uf}' AND ano_eleicao={ano} AND sg_partido='{partido}' AND ds_cargo='{cargo}' AND ds_sit_tot_turno LIKE '%ELEIT%' ORDER BY qt_votos_nominais ASC LIMIT 1").fetchone()
    return {"QE": QE, "vagas_partido": vagas_partido, "meta_minima": ultimo_eleito[1], "meta_segura": int(ultimo_eleito[1]*1.3)}
```

---

# 14. FUNCIONALIDADES POR FASE

## MVP (Jun-Jul): Importação TSE, geocodificação, consulta raio, mapa calor, meta votos, PDF, Gradio
## Fase 2 (Jul-Ago): Frontend integrado, Assistente IA, Gerador+compliance, Monitor adversários, Licenciamento, Vendas auto
## Fase 3 (2027-28): WhatsApp API, CRM, Preditivo, Mobile, Sentimento, Multi-tenant

---

# 15. CRONOGRAMA

| Semana | Entrega |
|---|---|
| 1-2 (10-20/Jun) | Download TSE + importação + schema |
| 3 (23-27/Jun) | Geocodificação RJ |
| 4 (30/Jun-4/Jul) | Motor consulta + mapa |
| 5 (7-11/Jul) | Meta votos + PDF |
| 6 (14-18/Jul) | Interface Gradio MVP |
| 7 (21-25/Jul) | Integração frontend Sinal Verde |
| 8 (28/Jul-1/Ago) | Assistente IA + Gerador |
| 9 (4-8/Ago) | Licenciamento + vendas |
| 10 (11-15/Ago) | Testes Ricardinho + Natthalia |
| **16/AGO** | **🚀 LANÇAMENTO** |

---

# 16. CLIENTES PILOTO

**Ricardinho** — PL, vereador Maricá (6k votos 2024) → dep. federal RJ 2026. Dados: votos dele por seção + PL no RJ. Aliado: Sargento Simões (1º suplente). **PENDENTE: nome e número de urna.**

**Natthalia Paccola** — Solidariedade #77, dep. federal SP. Nunca candidata, 3M+ seguidores. Proxies: Solidariedade SP 2022 + demo Instagram. Fase 2.

**Dr. Igor Pimentel** — advogado eleitoral, 1º piloto Auditoria, 30d free + depoimento.

---

# 17. PARCERIA UPD8

**UPD8** (upd8.com.br) — 10 anos, 4.000 clientes, 100 cert AWS. Natura, Viveo, Profarma, JAC Motors.
**Fernando Falaschi** — co-fundador. 20+ anos de relação com Theo (Banco Fator).
**Reunião:** 11/06/2026 às 10h.
**Serviços relevantes:** Cloud AWS, Fábrica de Software, BI, IA.
**Pitch:** "Você entra com engenharia, eu entro com produto e mercado. Juntos construímos a plataforma de inteligência eleitoral mais completa do Brasil."

---

# 18. SEGURANÇA

**Sessão única:** tabela active_sessions, heartbeat 60s, expiração 5min, modelo Netflix (derruba sessão anterior).
**Pendências:** ADMIN hash+lockout, remover JWT hardcoded, CSP, rate limit Upstash, webhook idempotência.

---

# 19. MELHORIAS FUTURAS

1. Comparador de cenários ("focar Niterói vs São Gonçalo")
2. Evolução temporal (tendência 2018→2024)
3. Índice de competitividade por zona
4. Export segmentação Meta Ads (raio + faixa etária + interesses)
5. Dashboard dia da eleição
6. API para terceiros
7. Score "esforço por voto" (distância × potencial × custo)
8. Alertas automáticos (adversário gastou R$X na zona Y)
9. Zona morna (conquista) vs quente (reforço) — ESSENCIAL
10. Integração Google Calendar
11. Dados IBGE (renda, ocupação), DataSUS, Google Trends
12. Cache agressivo, views materializadas, tiles de mapa

---

# 20. PENDÊNCIAS

| # | O que | Quem | Status |
|---|---|---|---|
| 1 | Nome de urna Ricardinho | Theo | ⏳ |
| 2 | Número de urna Ricardinho | Theo | ⏳ |
| 3 | Nome/número Sargento Simões | Theo | ⏳ |
| 4 | Acesso Supabase (email) | Theo | ⏳ |
| 5 | Resultado reunião UPD8 | Theo | 📅 11/06 |
| 6 | Baixar CSVs TSE | Próximo passo | ⬜ |
| 7 | Criar banco + importar | Próximo passo | ⬜ |
| 8 | Geocodificar Maricá | Próximo passo | ⬜ |
| 9 | Resolver bugs P0 Auditoria | Próximo passo | ⬜ |

---

**Materiais:** DOSSIE_RADAR_ELEITORAL_COMPLETO_2026.md (este) | Sinal_Verde_Investor_Deck.pdf (14 slides) | Sinal_Verde_Radar_Pitch_Investidor_v2.pdf (9 págs) | DOSSIE_SINAL_VERDE_COMPLETO_2026.md | DOSSIE_TECNICO_SINAL_VERDE_10JUN2026.docx

*Sinal Verde + Radar Eleitoral © 2026 · Comando Eleitoral · Volare Intelligence*
