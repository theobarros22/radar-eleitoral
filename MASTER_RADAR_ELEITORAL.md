# DOCUMENTO MASTER — RADAR ELEITORAL IA
## Documento Unico de Referencia para Qualquer IA/Dev

> **INSTRUCOES PARA QUALQUER IA:** Este e o documento-mae do projeto Radar Eleitoral. Contem TUDO: visao, produto, indices, funcionalidades, arquitetura tecnica, schema SQL, pipelines, prompts de IA, frontend, escalabilidade, governanca. Leia integralmente antes de agir. O fundador (Theo Barros) e iniciante em programacao mas expert em estrategia/marketing politico.
> **Atualizado:** 11/06/2026 | **Versao:** 3.0 (PRD War Room integrado) | **Confidencial**
> **Plataforma principal:** Sinal Verde (sinalverde.ia.br)
> **Fundador:** Theo Barros (Mestre Theo) — empreendedor, fotografo, estrategista. Marica/RJ.

---

# PARTE I — VISAO, PRODUTO E ESTRATEGIA

---

# 1. CONTEXTO DO PROJETO

**Sinal Verde** = plataforma SaaS de inteligencia eleitoral para eleicoes 2026.

Modulos:
1. **Auditoria** (Compliance IA) — PRONTO e em producao
2. **Radar Eleitoral** (Geointeligencia) — EM DESENVOLVIMENTO (este projeto)
3. **Meta Inteligente** (Coeficiente Eleitoral) — PLANEJADO
4. **Assistente IA** (Chat estrategico) — PLANEJADO
5. **Gerador de Conteudo + Compliance** — FASE 2
6. **Monitor de Adversarios** — FASE 2

**Tese:** "O mercado nao precisa de mais dashboards. Precisa saber o que fazer com os dados."
**Sinergia:** O Radar diz ONDE ir. A Auditoria garante que esta LEGAL. A Meta diz QUANTO precisa. O Assistente diz O QUE fazer.

**Modulo Auditoria (ja existente):**
- Repo: `C:\Users\Theo Barros\projetos\bright-program-pal` (GitHub: theobarros22/bright-program-pal, privado)
- Stack: TanStack Start v1 + React 19 + TypeScript + Vite 7 + Tailwind v4 + shadcn/ui + Gemini 2.5 Flash + Supabase PostgreSQL + Vercel
- Dominio: sinalverde.ia.br
- Supabase Project ID: fiukmjkixjdiomkcbdat

---

# 2. OBJETIVO CENTRAL DO RADAR

O Radar Eleitoral e uma plataforma de inteligencia territorial eleitoral.
A funcao principal NAO e mostrar dados. E transformar dados publicos, eleitorais, demograficos, territoriais, digitais e noticiosos em decisoes praticas para campanhas.

O sistema deve responder:
- Onde investir?
- Onde nao investir?
- Qual regiao priorizar?
- Qual tema comunicar em cada territorio?
- Qual publico territorial tem maior aderencia?
- Qual mensagem faz mais sentido em cada local?
- Onde fazer trafego pago?
- Onde fazer acao de rua?
- Onde existe risco?
- Onde existe oportunidade?
- Quantos votos faltam para atingir a meta eleitoral?

**Principio central:** Dados → Inteligencia → Decisao → Acao

**Regra:** "O usuario nao quer analisar dados. O usuario quer saber o que fazer."

**Objetivo final:** O Radar deve funcionar como um Centro de Comando Eleitoral orientado por IA.

## 2.1 Arquitetura Visual & Design System (Stitch v4.0)

**Estilo:** Tactical High-Contrast / War Room. Bloomberg Terminal + defense software. Densidade de informacao maxima, suporte a decisao em < 30s.

**Arquivos de referencia:** `stitch_design_system/` (14 telas com code.html + screen.png + DESIGN.md)

### Cores (Material 3 Dark — tokens completos)

| Token | Hex | Uso |
|---|---|---|
| surface | #101415 | Background principal |
| surface-container-lowest | #0B0F10 | Floor (base mais escura) |
| surface-container-low | #181C1D | Paineis secundarios |
| surface-container | #1C2021 | Cards |
| surface-container-high | #272B2C | Cards elevados |
| surface-container-highest | #313536 | Headers de secao |
| surface-border | #1B4D5C | Bordas (teal-tinted, NAO cinza puro) |
| surface-subtle | #141A1C | Hover states |
| on-surface | #E0E3E4 | Texto primario |
| on-surface-variant | #BEC9C6 | Texto secundario |
| primary / intel-teal | #5BA8A0 | CTAs primarios, scores positivos, insights |
| primary (bright) | #87D4CB | Acento primario (hover, active) |
| secondary / alert-critical | #E6534A | Alertas criticos, riscos, scores negativos |
| secondary-container | #921416 | Background de alertas criticos |
| tertiary / data-blue | #2D9CDB | Tendencias favoraveis, oportunidades |
| tertiary-container | #38A3E3 | Acento azul (hover) |
| error | #FFB4AB | Erros |
| on-primary | #003733 | Texto sobre teal |

### Tipografia

| Token | Font | Size | Weight | Line | Letter | Uso |
|---|---|---|---|---|---|---|
| display-lg | Inter | 48px | 700 | 56px | -0.02em | KPIs gigantes (War Room) |
| headline-md | Inter | 24px | 600 | 32px | — | Titulos de secao |
| data-mono-lg | JetBrains Mono | 20px | 500 | 28px | -0.01em | Metricas grandes |
| data-mono-sm | JetBrains Mono | 14px | 400 | 20px | — | Dados em tabelas, timestamps |
| body-md | Inter | 16px | 400 | 24px | — | Texto descritivo |
| label-caps | JetBrains Mono | 12px | 700 | 16px | 0.08em | Labels de widgets (UPPERCASE) |

### Layout & Spacing

- Grid: 12 colunas desktop, 1px gap entre paineis (efeito "tiled cockpit")
- Padding interno: 8-12px (densidade alta)
- Side panels: 320px fixo com glassmorphism (backdrop-blur 20px, 60% opacity)
- Desktop: 1440px otimizado, margin 32px
- Mobile: paineis empilhados, densidade reduzida, margin 16px
- Border-radius: sm=2px, default=4px, md=6px, lg=8px, xl=12px

### Elevacao & Profundidade

1. **Floor:** #0B0F10
2. **Raised Panels:** #141A1C + 1px solid #1B4D5C
3. **Active/Hover:** borda "glow" (teal ou orange com brightness aumentado)
4. **Glassmorphism:** 60% opacity + heavy backdrop-blur em modais e nav rails
5. **Shadows:** Sharp, zero-blur "spread" shadow (simulando luz tecnica)

### Componentes Stitch

- **Botoes:** Primary = solid Teal (#5BA8A0) + texto preto. Secondary = ghost + borda teal. Critical = solid #E6534A
- **Telemetry Chips:** Badges monospacados com background tint (verde/vermelho sutil)
- **Inputs:** Mais escuros que o painel, 1px teal bottom border → full outline on focus
- **Cards:** Header com label-caps + timestamp mono no canto superior direito
- **Data Grids:** SEM zebra-striping. 1px teal-tinted dividers. Hover com background shift
- **Live Feed:** Lista vertical com timestamp mono + pip de cor (teal=info, orange=alert)
- **Score Gauges:** Circular com gradiente, numero central mono-lg
- **Active Indicator:** Barra vertical 2px na esquerda do item selecionado

### Responsividade & Performance

- Desktop-first (1440px). Colapso de sidebar para tablets. Sem versao mobile na V1.
- Carregamento progressivo de GeoJSON
- WebGL para visualizacao pesada quando necessario
- MFA obrigatorio, tokens AES-256, logs imutaveis

### Mapa de Telas Stitch (14 screens)

| # | Tela | Pasta | Tipo |
|---|---|---|---|
| 1 | War Room — Comando Supremo | war_room_comando_supremo_2026/ | Comando |
| 2 | Mapa de Oportunidades Tatico v2.0 | mapa_de_oportunidades_t_tico_v2.0/ | Analise |
| 3 | Central de Narrativas | central_de_narrativas_intelig_ncia_de_comunica_o/ | Operacao |
| 4 | Inteligencia de Audiencia | intelig_ncia_de_audi_ncia_radar_digital/ | Analise |
| 5 | Central de Execucao Operacional | central_de_opera_es_unificada/ | Operacao |
| 6 | Performance de Midia — Meta Ads | performance_de_m_dia_gest_o_de_meta_ads/ | Operacao |
| 7 | Biblioteca de Campanha | biblioteca_de_campanha_ativos_digitais/ | Operacao |
| 8 | Sala de Crise | sala_de_crise_monitoramento_de_riscos/ | Controle |
| 9 | Memoria Estrategica | mem_ria_estrat_gica_hist_rico_de_decis_es/ | Controle |
| 10 | Auditoria e Telemetria | auditoria_e_telemetria_operacional/ | Controle |
| 11 | Relatorios Auditaveis | relat_rios_audit_veis_radar_eleitoral/ | Controle |
| 12 | Explicacao da IA | explica_o_da_ia_intelig_ncia_estrat_gica/ | Controle |
| 13 | Configuracoes e Integracoes | configura_es_e_integra_es_radar_eleitoral/ | Config |
| 14 | Strategic War Room (Design Tokens) | strategic_war_room/ | Design System |

Cada pasta contem `code.html` (implementacao HTML/CSS) + `screen.png` (screenshot de referencia).

## 2.2 Fluxo Operacional (User Journey)

1. **ANALISE:** Usuario identifica oportunidade no Mapa ou War Room.
2. **DECISAO:** Consulta Explicacao da IA para validar a estrategia.
3. **PRODUCAO:** Gera briefing automatico que cai no Kanban de Producao.
4. **COMPLIANCE:** Peca revisada legalmente na Central de Execucao.
5. **MIDIA:** Ativo disparado via Centro de Midia com parametros georeferenciados.
6. **AUDITORIA:** Cada passo registrado na Telemetria e consolidado em Relatorio Auditavel.
7. **MEMORIA:** Decisao registrada na Memoria Estrategica com contexto e resultado futuro.

---

# 3. MERCADO 2026

| Dado | Valor | Fonte |
|---|---|---|
| Fundo Eleitoral | R$ 4,96 bilhoes | LOA dez/2025 |
| Cargos em disputa | 1.653 | TSE |
| Candidatos estimados | ~30.000 | Base 2022 |
| Eleitores | 150M+ | TSE |
| Inicio propaganda | 16/08/2026 | Calendario eleitoral |
| 1o turno | 04/10/2026 | Calendario eleitoral |

TAM R$15B | SAM R$2.4B | SOM R$450M

---

# 4. CONCORRENTES

| Feature | Confirma | PoliticAI | LideraAI | **Sinal Verde** |
|---|---|---|---|---|
| Compliance IA | - | - | - | SIM |
| Geointeligencia | SIM | - | Limitado | SIM |
| Meta eleitoral | - | - | - | SIM |
| Assistente IA | - | SIM (WhatsApp) | SIM | SIM |
| Preco <R$500 | SIM (R$500) | - | - | SIM (R$97-497) |

**Posicionamento:** "A Confirma mostra. O PoliticAI conversa. O LideraAI gerencia. O Sinal Verde DECIDE."
**Diferencial:** Ninguem une compliance + geointeligencia.
**Entrada:** Pelos multiplicadores (advogados eleitorais — cada um traz 10-50 campanhas).

---

# 5. PRICING

| Plano | Preco | Publico | Modulos |
|---|---|---|---|
| Start | R$ 97-147/mes | Advogados, autonomos | Auditoria (100/mes) |
| Pro | R$ 297-497/mes | Consultorias, agencias pequenas | Auditoria ilim + Radar (1 municipio) |
| Agencia | R$ 997-1.497/mes | Escritorios, agencias medias | Tudo + Relatorios + Assistente IA |
| Campanha | R$ 2.500-5.000/mes | Deputados, prefeitos, partidos | Tudo + Monitor adversarios + Premium |

Break-even: 4 clientes Pro. Margem: 92-97%.

---

# 6. CLIENTES PILOTO

**Ricardinho** — PL, vereador Marica/RJ (6k votos 2024), quer dep. federal RJ 2026.
- Dados ja no banco: votos dele por secao + PL no RJ
- Aliado: Sargento Simoes (1o suplente)
- PENDENTE: nome e numero de urna exatos

**Natthalia Paccola** — Solidariedade #77, dep. federal SP. 3M+ seguidores. Fase 2.

**Dr. Igor Pimentel** — advogado eleitoral, 1o piloto do modulo Auditoria.

---

# 7. CONCEITO FINAL DO PRODUTO

O Radar cruza quatro grandes blocos de dados:

**Bloco 1 — Dados Eleitorais (TSE)**
Votacao historica, zonas eleitorais, secoes, locais de votacao, partidos, candidatos anteriores, abstencao, comparecimento, votos brancos/nulos.

**Bloco 2 — Dados Territoriais e Demograficos (IBGE + DataSUS)**
IDH, renda, escolaridade, faixa etaria, crescimento populacional, urbanizacao, densidade eleitoral, indicadores sociais, indicadores de saude.

**Bloco 3 — Dados de Ambiente Publico**
Noticias locais, Google Trends, portais regionais, temas em alta, problemas recorrentes, Meta Ad Library, anuncios politicos observaveis.

**Bloco 4 — DNA do Candidato**
Redes sociais, site oficial, biografia, entrevistas, propostas, partido, ideologia, temas principais, tom de comunicacao, arquetipo politico, pontos fortes, pontos frageis.

---

# 8. INDICES PROPRIETARIOS

## IOC — Indice de Oportunidade de Comunicacao (0-100)
Mede: onde vale a pena comunicar.
Base: densidade eleitoral, historico de votacao, perfil demografico, temas locais, noticias recentes, presenca digital, concorrencia observavel, compatibilidade com o candidato.

## IAT — Indice de Afinidade Territorial (0-100)
Mede: o quanto o territorio combina com o candidato.
Base: temas do candidato, temas do territorio, perfil socioeconomico, votacao historica, comportamento eleitoral agregado.

## CVP — Custo por Voto Potencial (em reais)
Mede: onde o dinheiro pode render mais.
Base: orcamento, populacao eleitoral, potencial de crescimento, competicao, custo estimado de midia, forca historica do partido/candidato.

## Score de Risco (0-100)
Mede: onde existem ameacas a campanha.
Base: rejeicao ideologica, volatilidade eleitoral, concorrencia ativa, temas negativos, baixo comparecimento.

## Score de Concorrencia (0-100)
Mede: nivel de disputa pelo territorio.
Base: anuncios politicos ativos, candidatos na mesma faixa, gasto medio na regiao, presenca digital de adversarios.

## Score de Prioridade Final (0-100)
Classificacao: 80-100 Alta | 60-79 Media | 40-59 Observar | 0-39 Baixa.

---

# 9. MOTOR DE INTELIGENCIA — 7 CAMADAS

**Camada 1 — Coleta:** TSE, IBGE, DataSUS, Google Trends, noticias, Meta Ad Library, redes do candidato.
**Camada 2 — Normalizacao:** Padronizar por estado, municipio, bairro, zona, secao, tema, partido, ano, fonte.
**Camada 3 — Enriquecimento:** Criar perfil territorial, socioeconomico, eleitoral, tematico, digital.
**Camada 4 — DNA do Candidato:** Extrair arquetipo, temas, tom, forcas, fragilidades.
**Camada 5 — Motor de Inteligencia:** Calcular IOC, IAT, CVP, Risco, Concorrencia, Score Territorial.
**Camada 6 — Motor de Recomendacao:** Gerar onde investir, qual tema, qual territorio, qual mensagem, qual abordagem evitar.
**Camada 7 — Governanca:** Auditoria, telemetria, explicabilidade, rastreabilidade, central de execucao.
**Camada 8 — Inteligencia de Audiencia:** Cruzamento de metricas digitais (IG/FB/TT/YT) com aderencia territorial.

---

# 10. FUNCIONALIDADES COMPLETAS (MAPA DE TELAS V1)

### Bloco A — Comando e Analise
War Room, Mapa de Oportunidades Tatico, DNA do Candidato, Inteligencia de Audiencia.

### Bloco B — Operacao e Producao
Central de Producao (Kanban), Central de Narrativas, Performance de Midia, Biblioteca de Campanha.

### Bloco C — Controle e Transparencia
Auditoria e Telemetria, Relatorios Auditaveis, Explicacao da IA, Sala de Crise, Memoria Estrategica.

## War Room (Dashboard de Comando)
Tela principal. Substituiu o dashboard generico. Exibe: score de vitoria agregado, alertas de crise ativos, tarefas prioritarias pendentes, mapa miniatura com hotspots, KPIs criticos (zonas mapeadas, eleitores no alcance, potencial de votos, meta eleitoral, % da meta, score medio de midia, alertas reputacionais). Filtros globais (estado, municipio, cargo, partido, candidato). Acesso direto a todas as telas via sidebar. Design War Room — densidade maxima de informacao.

## Perfil da Campanha
Cadastro: nome do candidato, cargo, estado, partido, orcamento, periodo, temas prioritarios, links redes sociais, site, propostas.

## Analise do Candidato (DNA)
Sistema gera: arquetipo, temas dominantes/secundarios, tom de comunicacao, forca narrativa, riscos de imagem, oportunidades tematicas.

## Analise Territorial
Mapa de calor, zonas fortes/medias/hostis, regioes com crescimento, regioes com baixa concorrencia, regioes com maior oportunidade.

## Estrategia de Trafego Pago
Cidades prioritarias, bairros prioritarios, divisao de orcamento, temas por territorio, tipo de criativo, objetivo da campanha, mensagem central, risco de comunicacao.

## Match Territorial
Cruza candidato + territorio. Retorna compatibilidade percentual.

## Central de Temas
Temas dominantes, emergentes e em queda por territorio. Match com temas do candidato.

## Simulador de Orcamento
Recebe orcamento total. Retorna distribuicao recomendada por territorio com 3 estrategias (agressiva, equilibrada, conservadora).

## Radar de Concorrencia
Monitora presenca digital observavel, temas dominantes de adversarios, frequencia de comunicacao.

## Mapa de Oportunidades (6 camadas)
Camadas toggleaveis: Oportunidade (IOC), Afinidade (IAT), Concorrencia, Risco, Abstencao, Comparecimento.

## Briefings Automaticos
4 tipos: Criativo (tema, promessa, dor local, tom, angulo, formato, exemplos de chamada), Coordenador (onde priorizar, por que, quanto investir, onde evitar), Trafego (objetivo, regiao, orcamento, criativo, cronograma), Rua (cidade, bairro, tema dominante, argumentacao, risco).

## Central de Execucao
Transforma recomendacoes em tarefas executaveis. Fluxo: Radar → Coordenador → Ordens de Producao → Marketing/Trafego/Rua → Compliance → Monitoramento. Kanban operacional.

## Ordens de Producao Automaticas
Gera: titulo, tema, territorio, narrativa, legenda, CTA, formato, prioridade, prazo.

## Relatorios PDF Auditaveis
Todo relatorio contem: data, versao do sistema, fontes, periodo, metodologia, criterios, graficos, tabelas, limitacoes, responsavel.

## Explicabilidade da IA
Toda recomendacao responde: por que foi gerada, quais dados influenciaram, qual score, qual metodologia.

## Performance de Midia (Feedback Loop)
Integra dados reais de performance da Meta Ads ao Radar para fechar o ciclo: recomendacao → execucao → medicao → reotimizacao.
Entrada: API Meta Ads ou CSV (campanha, conjunto, criativo, regiao, gasto, alcance, impressoes, cliques, CTR, CPC, CPM, frequencia, engajamento, resultados, data/hora).
Processamento: vincular campanha ao territorio, vincular criativo ao briefing original, comparar performance prevista vs real, recalcular score de midia, gerar recomendacao automatica.
Saida: manter, pausar, escalar, reduzir orcamento, trocar criativo, testar novo tema, reenviar para producao.
Tudo registrado na telemetria.

## Inteligencia de Audiencia (Camada 8)
Cruza audiencia digital com inteligencia territorial. Tres inteligencias trabalhando juntas: Territorio + Candidato + Audiencia.
Fontes: Instagram Insights, Facebook Insights, TikTok Analytics, YouTube Analytics (dados agregados das proprias plataformas, sem identificacao individual).
Processamento: importar metricas agregadas por plataforma, mapear audiencia por regiao/faixa etaria/genero, cruzar perfil de audiencia com perfil eleitoral do territorio, identificar gaps (territorios sem presenca digital), calcular aderencia audiencia-territorio.
Saidas: perfil agregado da audiencia, temas dominantes no conteudo, territorios com maior aderencia, territorios sem presenca digital, oportunidades de expansao, recomendacoes de conteudo, recomendacoes de midia.
Prioridade alta — alimenta diretamente o motor de decisao do Radar, enriquecendo recomendacoes para coordenador, marketing e midia.

## Central de Narrativas
Traduz dados territoriais em linhas de ataque e defesa de comunicacao. Para cada territorio: identifica temas ofensivos (oportunidades de posicionamento), temas defensivos (riscos a antecipar), mensagens-chave, tom recomendado, argumentos de confronto. Alimentada por: noticias_locais, central_temas, DNA do candidato, Radar de Concorrencia. Saida: narrativa de ataque (ex: "Saude e o tema mais sensivel em Marica — candidato deve liderar a pauta antes do adversario") e narrativa de defesa (ex: "Concorrente X esta investindo pesado em seguranca nesta zona — preparar contra-narrativa").

## Biblioteca de Campanha
Repositorio central de ativos digitais produzidos pela campanha: artes, videos, roteiros, briefings, pecas de trafego. Vinculada a ordens de producao e ao kanban. Cada ativo registra: tipo (arte/video/roteiro/audio), territorio alvo, tema, status (rascunho/aprovado/publicado/arquivado), criador, data, ordem de producao de origem, performance vinculada (se disparado em midia). Funciona como memoria operacional da producao criativa.

## Sala de Crise
Monitoramento de riscos reputacionais em tempo real. Detecta: picos de mencoes negativas, noticias criticas, crises emergentes, mudancas bruscas de sentimento. Fontes: noticias_locais (sentimento negativo + relevancia alta), google_trends (picos anomalos), Meta Ad Library (ataques de concorrentes). Alertas classificados por severidade (critico/alto/medio/baixo). Cada alerta gera: resumo da crise, territorio afetado, impacto estimado nos scores, recomendacao de resposta (responder/ignorar/monitorar/contra-atacar), prazo sugerido.

## Memoria Estrategica
Timeline historica de todas as decisoes tomadas na campanha e seus resultados. Registra: decisao (o que foi decidido), contexto (por que, scores no momento), acao executada, resultado medido (variacao de scores, performance de midia, feedback de campo). Permite: comparar decisoes semelhantes em territorios diferentes, identificar padroes de sucesso/fracasso, alimentar IA com historico para recomendacoes mais precisas. E o "diario de bordo" da campanha — visivel para coordenador e estrategista.

---

# 11. ESTADO ATUAL (11/06/2026)

## Dados ja baixados e importados (SQLite local)

| Tabela | Registros | Descricao |
|---|---|---|
| candidatos | 102.382 | Candidatos RJ+SP (2022 gerais + 2024 municipais) |
| votacao_secao | 6.727.878 | Votos por candidato/zona/secao |
| locais_votacao | 187.895 | Locais de votacao com endereco (SEM geocodificacao) |
| perfil_eleitorado | 2.672.207 | Perfil demografico por secao |

**Banco:** `radar_eleitoral.db` (980MB, SQLite)
**View criada:** vw_espectro_zona (DIREITA/CENTRO/ESQUERDA/OUTRO)
**UFs no banco:** RJ (1.1M votos) + SP (5.6M votos)
**Geocodificacao:** 0 de 187.895 locais geocodificados
**Cargos:** Dep. Estadual (3.5M), Dep. Federal (2.6M), Vereador (475k), Presidente (25k)

## Espectro ideologico (dados reais)

**RJ 2024 municipais:** DIREITA 55% | OUTRO 17% | ESQUERDA 14% | CENTRO 14%
**SP 2024 municipais:** DIREITA 37% | CENTRO 22% | ESQUERDA 21% | OUTRO 20%

## Fonte dos dados TSE

URL base: `https://cdn.tse.jus.br/estatistica/sead/odsele/`
Formato CSV: separador `;`, encoding `latin-1`

Datasets baixados:
- votacao_candidato_munzona (2022, 2024)
- consulta_cand (2022, 2024)
- perfil_eleitorado (2022, 2024)
- eleitorado_local_votacao (2024)

---

# 12. CRONOGRAMA

| Semana | Entrega |
|---|---|
| 1-2 (10-20/Jun) | Download TSE + importacao + schema |
| 3 (23-27/Jun) | Geocodificacao RJ |
| 4 (30/Jun-4/Jul) | Motor consulta + mapa |
| 5 (7-11/Jul) | Meta votos + PDF |
| 6 (14-18/Jul) | Interface Gradio MVP |
| 7 (21-25/Jul) | Integracao frontend Sinal Verde |
| 8 (28/Jul-1/Ago) | Assistente IA + Gerador |
| 9 (4-8/Ago) | Licenciamento + vendas |
| 10 (11-15/Ago) | Testes pilotos |
| **16/AGO** | **LANCAMENTO** |

---

# 13. PARCERIA UPD8

**UPD8** (upd8.com.br) — 10 anos, 4.000 clientes, 100 cert AWS.
**Fernando Falaschi** — co-fundador. 20+ anos de relacao com Theo.
**Reuniao:** 11/06/2026 as 10h.
**Servicos relevantes:** Cloud AWS, Fabrica de Software, BI, IA.

---

# 14. LIMITACOES CONHECIDAS DOS DADOS

- Secao eleitoral NAO equivale a bairro de residencia do eleitor
- Eleitor vota no local de votacao, que pode nao ser onde mora
- Partido do candidato NAO e necessariamente a preferencia do eleitor
- Raio de consulta e uma heuristica, nao uma fronteira real
- Google Trends nao tem granularidade municipal para a maioria dos termos
- Geocodificacao via Nominatim pode ter imprecisao de 100-500m

---

# PARTE II — ARQUITETURA TECNICA

---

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

### Bloco 5B — Performance de Midia (Feedback Loop)

```sql
-- Campanhas de midia vinculadas ao Radar
CREATE TABLE midia_campanhas (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campanha_id UUID NOT NULL REFERENCES campanhas(id) ON DELETE CASCADE,
    plataforma VARCHAR(30) NOT NULL DEFAULT 'meta', -- 'meta', 'google', 'tiktok'
    external_campaign_id VARCHAR(100),    -- ID da campanha na Meta Ads
    nome_campanha_ads VARCHAR(300),
    objetivo VARCHAR(50),                 -- 'alcance', 'engajamento', 'conversao', 'trafego'
    status VARCHAR(30) DEFAULT 'ativa',   -- 'ativa', 'pausada', 'encerrada'
    territorio_vinculado_municipio INT,   -- cd_municipio alvo
    territorio_vinculado_uf CHAR(2),
    briefing_origem_id UUID REFERENCES recomendacoes(id), -- recomendacao que gerou esta campanha
    ordem_producao_id UUID REFERENCES ordens_producao(id), -- ordem que gerou o criativo
    orcamento_diario DECIMAL(10,2),
    orcamento_total DECIMAL(10,2),
    data_inicio DATE,
    data_fim DATE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_midia_camp ON midia_campanhas(campanha_id);
CREATE INDEX idx_midia_territorio ON midia_campanhas(territorio_vinculado_municipio);
CREATE INDEX idx_midia_briefing ON midia_campanhas(briefing_origem_id);

-- Conjuntos de anuncios
CREATE TABLE midia_adsets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    midia_campanha_id UUID NOT NULL REFERENCES midia_campanhas(id) ON DELETE CASCADE,
    external_adset_id VARCHAR(100),
    nome_adset VARCHAR(300),
    segmentacao_resumo JSONB,             -- {idade: '25-54', genero: 'todos', interesses: [...], regiao: 'Marica'}
    orcamento_diario DECIMAL(10,2),
    status VARCHAR(30) DEFAULT 'ativo',
    created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_adsets_campanha ON midia_adsets(midia_campanha_id);

-- Criativos vinculados a briefings
CREATE TABLE midia_criativos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    midia_adset_id UUID NOT NULL REFERENCES midia_adsets(id) ON DELETE CASCADE,
    external_ad_id VARCHAR(100),
    nome_criativo VARCHAR(300),
    formato VARCHAR(50),                  -- 'video_15s', 'carrossel', 'imagem', 'stories'
    tema VARCHAR(100),                    -- tema do criativo
    mensagem_central VARCHAR(500),
    url_preview VARCHAR(1000),
    briefing_origem_id UUID REFERENCES recomendacoes(id), -- qual briefing gerou este criativo
    ordem_producao_id UUID REFERENCES ordens_producao(id),
    status VARCHAR(30) DEFAULT 'ativo',
    created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_criativos_adset ON midia_criativos(midia_adset_id);

-- Metricas de performance (granularidade diaria por criativo por regiao)
CREATE TABLE midia_performance (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    midia_campanha_id UUID NOT NULL REFERENCES midia_campanhas(id) ON DELETE CASCADE,
    midia_adset_id UUID REFERENCES midia_adsets(id),
    midia_criativo_id UUID REFERENCES midia_criativos(id),
    data_referencia DATE NOT NULL,
    -- Territorio
    cd_municipio INT,
    sg_uf CHAR(2),
    regiao_nome VARCHAR(200),             -- como veio da Meta (cidade/regiao)
    -- Metricas core
    gasto DECIMAL(10,2) DEFAULT 0,
    alcance INT DEFAULT 0,
    impressoes INT DEFAULT 0,
    cliques INT DEFAULT 0,
    ctr DECIMAL(6,4),                     -- click-through rate (%)
    cpc DECIMAL(8,4),                     -- custo por clique
    cpm DECIMAL(8,4),                     -- custo por mil impressoes
    frequencia DECIMAL(6,2),              -- media de vezes que cada pessoa viu
    engajamento INT DEFAULT 0,            -- curtidas + comentarios + compartilhamentos
    resultados INT DEFAULT 0,             -- depende do objetivo (leads, conversoes, etc)
    custo_por_resultado DECIMAL(10,4),
    -- Fonte
    fonte VARCHAR(30) DEFAULT 'api',      -- 'api', 'csv_upload'
    importado_em TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_perf_campanha_data ON midia_performance(midia_campanha_id, data_referencia DESC);
CREATE INDEX idx_perf_criativo ON midia_performance(midia_criativo_id, data_referencia DESC);
CREATE INDEX idx_perf_municipio ON midia_performance(cd_municipio, data_referencia DESC);

-- Score de midia por territorio (calculado)
CREATE TABLE midia_scores (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campanha_id UUID NOT NULL REFERENCES campanhas(id) ON DELETE CASCADE,
    midia_campanha_id UUID REFERENCES midia_campanhas(id),
    cd_municipio INT,
    sg_uf CHAR(2),
    -- Scores
    score_eficiencia DECIMAL(5,2),        -- 0-100 (CTR + CPC + CPM normalizados)
    score_alcance DECIMAL(5,2),           -- 0-100 (alcance / eleitores no territorio)
    score_engajamento DECIMAL(5,2),       -- 0-100 (engajamento / impressoes)
    score_conversao DECIMAL(5,2),         -- 0-100 (resultados / cliques)
    score_midia_total DECIMAL(5,2),       -- 0-100 (media ponderada)
    -- Comparacao previsto vs real
    cvp_previsto DECIMAL(10,2),           -- custo por voto potencial estimado pelo Radar
    cvp_real DECIMAL(10,2),               -- custo por resultado real da midia
    desvio_percentual DECIMAL(6,2),       -- (real - previsto) / previsto * 100
    -- Recomendacao automatica
    acao_recomendada VARCHAR(50),          -- 'manter', 'pausar', 'escalar', 'reduzir_orcamento', 'trocar_criativo', 'testar_novo_tema', 'reenviar_producao'
    justificativa TEXT,
    confianca DECIMAL(3,2),               -- 0-1
    -- Meta
    calculado_em TIMESTAMPTZ DEFAULT NOW(),
    periodo_analisado VARCHAR(30)          -- '7d', '14d', '30d'
);
CREATE INDEX idx_midia_scores_camp ON midia_scores(campanha_id);
CREATE INDEX idx_midia_scores_acao ON midia_scores(campanha_id, acao_recomendada);

-- Historico de acoes de midia (audit trail)
CREATE TABLE midia_acoes_historico (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campanha_id UUID NOT NULL REFERENCES campanhas(id),
    midia_campanha_id UUID REFERENCES midia_campanhas(id),
    midia_criativo_id UUID REFERENCES midia_criativos(id),
    acao VARCHAR(50) NOT NULL,            -- mesmas opcoes de acao_recomendada
    origem VARCHAR(30),                   -- 'automatica_ia', 'manual_usuario'
    score_antes JSONB,
    score_depois JSONB,
    justificativa TEXT,
    executado_por UUID,
    created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_midia_acoes_camp ON midia_acoes_historico(campanha_id, created_at DESC);
```

### Bloco 5C — Inteligencia de Audiencia

```sql
-- Contas de redes sociais vinculadas a campanha
CREATE TABLE audiencia_contas (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campanha_id UUID NOT NULL REFERENCES campanhas(id) ON DELETE CASCADE,
    plataforma VARCHAR(30) NOT NULL,      -- 'instagram', 'facebook', 'tiktok', 'youtube'
    conta_id_externo VARCHAR(200),        -- ID da conta na plataforma
    nome_conta VARCHAR(300),
    access_token_encrypted TEXT,          -- token criptografado (AES-256)
    token_expira_em TIMESTAMPTZ,
    seguidores_total INT,
    status VARCHAR(20) DEFAULT 'ativa',   -- 'ativa', 'token_expirado', 'desconectada'
    ultima_sincronizacao TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_aud_contas_camp ON audiencia_contas(campanha_id);
CREATE UNIQUE INDEX idx_aud_contas_unica ON audiencia_contas(campanha_id, plataforma, conta_id_externo);

-- Metricas agregadas de audiencia por periodo (sem dados individuais)
CREATE TABLE audiencia_metricas (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    audiencia_conta_id UUID NOT NULL REFERENCES audiencia_contas(id) ON DELETE CASCADE,
    campanha_id UUID NOT NULL REFERENCES campanhas(id) ON DELETE CASCADE,
    data_referencia DATE NOT NULL,
    periodo VARCHAR(10) DEFAULT '1d',     -- '1d', '7d', '28d'
    -- Metricas agregadas
    seguidores INT,
    seguidores_novos INT,
    alcance INT,
    impressoes INT,
    engajamento_total INT,                -- curtidas + comentarios + compartilhamentos + saves
    taxa_engajamento DECIMAL(6,4),        -- engajamento / alcance
    visitas_perfil INT,
    cliques_link INT,
    -- Demografico agregado (JSONB — sem identificacao individual)
    distribuicao_idade JSONB,             -- {"18-24": 0.15, "25-34": 0.32, "35-44": 0.28, ...}
    distribuicao_genero JSONB,            -- {"M": 0.45, "F": 0.52, "O": 0.03}
    distribuicao_cidades JSONB,           -- [{"cidade": "Sao Paulo", "percentual": 0.12}, ...]
    distribuicao_estados JSONB,           -- [{"uf": "SP", "percentual": 0.35}, ...]
    distribuicao_paises JSONB,            -- [{"pais": "BR", "percentual": 0.92}, ...]
    -- Conteudo
    temas_dominantes JSONB,               -- ["saude", "educacao", "seguranca"] — top temas do periodo
    formatos_top JSONB,                   -- [{"formato": "reels", "engajamento_medio": 450}, ...]
    horarios_pico JSONB,                  -- [{"hora": 19, "dia_semana": "ter", "engajamento_relativo": 1.4}]
    -- Fonte
    fonte VARCHAR(30) DEFAULT 'api',      -- 'api', 'csv_upload', 'manual'
    importado_em TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_aud_metricas_conta ON audiencia_metricas(audiencia_conta_id, data_referencia DESC);
CREATE INDEX idx_aud_metricas_camp ON audiencia_metricas(campanha_id, data_referencia DESC);

-- Cruzamento audiencia × territorio (calculado)
CREATE TABLE audiencia_territorial (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campanha_id UUID NOT NULL REFERENCES campanhas(id) ON DELETE CASCADE,
    cd_municipio INT,
    sg_uf CHAR(2) NOT NULL,
    -- Presenca digital
    percentual_audiencia DECIMAL(6,4),    -- % da audiencia neste territorio
    audiencia_estimada INT,               -- numero absoluto estimado
    eleitores_territorio INT,             -- total eleitores no territorio
    cobertura_digital DECIMAL(6,4),       -- audiencia_estimada / eleitores_territorio
    -- Aderencia
    score_aderencia DECIMAL(5,2),         -- 0-100: quao alinhada esta a audiencia com o territorio
    temas_match JSONB,                    -- temas que funcionam AQUI E na audiencia
    temas_gap JSONB,                      -- temas relevantes no territorio mas ausentes no conteudo
    -- Classificacao
    classificacao VARCHAR(30),            -- 'base_forte', 'presenca_media', 'sem_presenca', 'oportunidade'
    -- base_forte: cobertura > 5% E aderencia > 70
    -- presenca_media: cobertura 1-5% OU aderencia 40-70
    -- sem_presenca: cobertura < 1%
    -- oportunidade: territorio com IOC alto + sem_presenca
    recomendacao_resumo TEXT,             -- ex: "Territorio prioritario para expansao — IOC 82, zero presenca digital"
    -- Meta
    calculado_em TIMESTAMPTZ DEFAULT NOW(),
    periodo_analisado VARCHAR(30)          -- '28d'
);
CREATE INDEX idx_aud_terr_camp ON audiencia_territorial(campanha_id);
CREATE INDEX idx_aud_terr_uf ON audiencia_territorial(sg_uf, classificacao);
CREATE INDEX idx_aud_terr_municipio ON audiencia_territorial(cd_municipio);

-- Perfil consolidado de audiencia (materializado por campanha)
CREATE TABLE audiencia_perfil_consolidado (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campanha_id UUID NOT NULL REFERENCES campanhas(id) ON DELETE CASCADE,
    -- Perfil agregado cross-platform
    total_seguidores INT,
    total_alcance_mensal INT,
    taxa_engajamento_media DECIMAL(6,4),
    -- Demografico consolidado
    faixa_etaria_dominante VARCHAR(20),   -- ex: '25-34'
    genero_dominante VARCHAR(10),         -- 'M', 'F', 'equilibrado'
    estados_top JSONB,                    -- top 5 UFs por audiencia
    cidades_top JSONB,                    -- top 10 cidades por audiencia
    -- Conteudo consolidado
    temas_engajam JSONB,                  -- temas com maior engajamento
    temas_alcancam JSONB,                 -- temas com maior alcance
    formato_melhor VARCHAR(30),           -- formato com melhor performance
    horario_melhor JSONB,                 -- melhor hora/dia
    -- Plataforma dominante
    plataforma_principal VARCHAR(30),     -- onde esta a maior audiencia
    plataformas_detalhes JSONB,           -- [{plataforma, seguidores, engajamento_medio}]
    -- Meta
    calculado_em TIMESTAMPTZ DEFAULT NOW(),
    periodo VARCHAR(10) DEFAULT '28d',
    UNIQUE(campanha_id, periodo)
);
CREATE INDEX idx_aud_perfil_camp ON audiencia_perfil_consolidado(campanha_id);
```

### Bloco 5D — Central de Narrativas

```sql
CREATE TABLE narrativas (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campanha_id UUID NOT NULL REFERENCES campanhas(id) ON DELETE CASCADE,
    cd_municipio INT,
    sg_uf CHAR(2) NOT NULL,
    tipo VARCHAR(20) NOT NULL,            -- 'ataque', 'defesa'
    tema VARCHAR(100) NOT NULL,           -- tema central da narrativa
    titulo VARCHAR(300),                  -- titulo resumo
    mensagem_chave TEXT,                  -- mensagem central
    argumento TEXT,                       -- argumento completo
    tom_recomendado VARCHAR(50),          -- 'firme', 'empatico', 'tecnico', 'combativo'
    -- Contexto
    dados_base JSONB,                     -- {ioc, iat, temas_locais, noticias_recentes, concorrentes}
    concorrente_referencia VARCHAR(200),  -- se narrativa de defesa, qual concorrente motivou
    urgencia VARCHAR(20) DEFAULT 'media', -- 'critica', 'alta', 'media', 'baixa'
    -- Ciclo de vida
    status VARCHAR(20) DEFAULT 'ativa',   -- 'ativa', 'arquivada', 'superada'
    validade_estimada DATE,               -- ate quando a narrativa e relevante
    gerada_por VARCHAR(30) DEFAULT 'ia',  -- 'ia', 'manual'
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_narr_camp ON narrativas(campanha_id, tipo, urgencia);
CREATE INDEX idx_narr_territorio ON narrativas(cd_municipio, sg_uf);
CREATE INDEX idx_narr_tema ON narrativas(campanha_id, tema);
```

### Bloco 5E — Biblioteca de Campanha

```sql
CREATE TABLE biblioteca_ativos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campanha_id UUID NOT NULL REFERENCES campanhas(id) ON DELETE CASCADE,
    tipo VARCHAR(30) NOT NULL,            -- 'arte', 'video', 'roteiro', 'audio', 'texto', 'carrossel'
    titulo VARCHAR(300) NOT NULL,
    descricao TEXT,
    -- Vinculacao
    tema VARCHAR(100),
    territorio_alvo_municipio INT,
    territorio_alvo_uf CHAR(2),
    ordem_producao_id UUID REFERENCES ordens_producao(id),
    narrativa_id UUID REFERENCES narrativas(id),
    -- Arquivo
    storage_path VARCHAR(500),            -- path no Supabase Storage
    storage_url VARCHAR(1000),            -- URL publica/assinada
    formato_arquivo VARCHAR(20),          -- 'png', 'mp4', 'pdf', 'docx'
    tamanho_bytes BIGINT,
    -- Status
    status VARCHAR(20) DEFAULT 'rascunho', -- 'rascunho', 'em_revisao', 'aprovado', 'publicado', 'arquivado'
    aprovado_por UUID,
    aprovado_em TIMESTAMPTZ,
    -- Performance (vinculada se disparado em midia)
    midia_criativo_id UUID REFERENCES midia_criativos(id),
    -- Meta
    criado_por UUID NOT NULL,
    tags JSONB,                           -- ["saude", "marica", "video_15s"]
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_biblio_camp ON biblioteca_ativos(campanha_id, tipo, status);
CREATE INDEX idx_biblio_tema ON biblioteca_ativos(campanha_id, tema);
CREATE INDEX idx_biblio_ordem ON biblioteca_ativos(ordem_producao_id);
CREATE INDEX idx_biblio_tags ON biblioteca_ativos USING GIN(tags);
```

### Bloco 5F — Sala de Crise

```sql
CREATE TABLE alertas_crise (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campanha_id UUID NOT NULL REFERENCES campanhas(id) ON DELETE CASCADE,
    -- Classificacao
    severidade VARCHAR(20) NOT NULL,      -- 'critico', 'alto', 'medio', 'baixo'
    tipo VARCHAR(30) NOT NULL,            -- 'mencao_negativa', 'noticia_critica', 'ataque_concorrente', 'pico_anomalo', 'crise_emergente'
    titulo VARCHAR(300) NOT NULL,
    resumo TEXT NOT NULL,
    -- Territorio
    cd_municipio INT,
    sg_uf CHAR(2),
    abrangencia VARCHAR(20),              -- 'local', 'estadual', 'nacional'
    -- Fonte
    fonte_tipo VARCHAR(30),               -- 'noticia', 'google_trends', 'meta_ad_library', 'redes_sociais'
    fonte_referencia_id UUID,             -- ID da noticia/trend que disparou
    fonte_url VARCHAR(1000),
    -- Impacto
    scores_impactados JSONB,              -- {ioc_antes: 72, ioc_estimado: 58, iat_antes: 65, iat_estimado: 60}
    territorios_afetados JSONB,           -- [{municipio, uf, impacto_estimado}]
    -- Resposta
    acao_recomendada VARCHAR(30),         -- 'responder', 'ignorar', 'monitorar', 'contra_atacar'
    resposta_sugerida TEXT,               -- texto sugerido pela IA
    prazo_resposta_horas INT,             -- horas recomendadas para agir
    -- Ciclo de vida
    status VARCHAR(20) DEFAULT 'ativo',   -- 'ativo', 'em_tratamento', 'resolvido', 'falso_positivo'
    resolvido_por UUID,
    resolvido_em TIMESTAMPTZ,
    resolucao_nota TEXT,
    -- Meta
    detectado_por VARCHAR(30) DEFAULT 'automatico', -- 'automatico', 'manual'
    created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_crise_camp ON alertas_crise(campanha_id, severidade, status);
CREATE INDEX idx_crise_data ON alertas_crise(campanha_id, created_at DESC);
CREATE INDEX idx_crise_territorio ON alertas_crise(cd_municipio, sg_uf);
```

### Bloco 5G — Memoria Estrategica

```sql
CREATE TABLE memoria_estrategica (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campanha_id UUID NOT NULL REFERENCES campanhas(id) ON DELETE CASCADE,
    -- Decisao
    tipo VARCHAR(30) NOT NULL,            -- 'investimento', 'retirada', 'mudanca_tema', 'mudanca_territorio', 'resposta_crise', 'ajuste_midia', 'mudanca_narrativa'
    titulo VARCHAR(300) NOT NULL,
    descricao TEXT NOT NULL,              -- o que foi decidido e por que
    -- Contexto no momento da decisao
    contexto_scores JSONB,                -- {territorio, ioc, iat, cvp, risco, concorrencia} no momento
    contexto_audiencia JSONB,             -- {cobertura_digital, score_aderencia} se aplicavel
    contexto_midia JSONB,                 -- {score_midia, gasto, resultados} se aplicavel
    recomendacao_ia_id UUID REFERENCES recomendacoes(id),  -- recomendacao que motivou (se houver)
    alerta_crise_id UUID REFERENCES alertas_crise(id),     -- crise que motivou (se houver)
    -- Territorio
    cd_municipio INT,
    sg_uf CHAR(2),
    -- Resultado
    resultado_medido JSONB,               -- {ioc_depois, iat_depois, votos_estimados, performance_midia}
    resultado_avaliacao VARCHAR(20),       -- 'sucesso', 'parcial', 'fracasso', 'inconclusivo', 'pendente'
    resultado_nota TEXT,                   -- analise do resultado
    resultado_medido_em TIMESTAMPTZ,
    -- Quem decidiu
    decidido_por UUID NOT NULL,
    papel_decisor VARCHAR(50),            -- 'coordenador', 'candidato', 'estrategista', 'gestor_midia'
    -- Meta
    tags JSONB,                           -- ["saude", "marica", "trafego_pago"]
    created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_memoria_camp ON memoria_estrategica(campanha_id, tipo, created_at DESC);
CREATE INDEX idx_memoria_resultado ON memoria_estrategica(campanha_id, resultado_avaliacao);
CREATE INDEX idx_memoria_territorio ON memoria_estrategica(cd_municipio, sg_uf);
CREATE INDEX idx_memoria_tags ON memoria_estrategica USING GIN(tags);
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
| `api/media/sync` | HTTP | Frontend | Sincroniza dados da Meta Ads API (campanha→adset→criativo→metricas) |
| `api/media/upload-csv` | HTTP | Frontend | Importa CSV de performance de midia |
| `api/media/analise` | HTTP | Frontend | Dispara analise de performance via Gemini (7 acoes) |
| `api/media/scores` | HTTP | Frontend | Retorna scores de midia por territorio |
| `api/media/historico` | HTTP | Frontend | Timeline de acoes/recomendacoes de midia |
| `api/audiencia/conectar` | HTTP | Frontend | OAuth flow para conectar conta (IG/FB/TT/YT) |
| `api/audiencia/sync` | HTTP | Frontend | Sincroniza metricas agregadas da conta |
| `api/audiencia/perfil` | HTTP | Frontend | Retorna perfil consolidado cross-platform |
| `api/audiencia/territorial` | HTTP | Frontend | Cruzamento audiencia × territorio |
| `api/audiencia/recomendacoes` | HTTP | Frontend | Recomendacoes de conteudo e expansao via Gemini |
| `api/narrativas/gerar` | HTTP | Frontend | Gera narrativas ataque/defesa via Gemini |
| `api/narrativas/listar` | HTTP | Frontend | Lista narrativas por territorio/tipo/urgencia |
| `api/narrativas/atualizar` | HTTP | Frontend | Atualiza status/validade de narrativa |
| `api/biblioteca/crud` | HTTP | Frontend | CRUD ativos + upload para Storage |
| `api/biblioteca/buscar` | HTTP | Frontend | Busca por tags/tipo/tema/territorio |
| `api/crise/feed` | HTTP | Frontend | Lista alertas ativos por severidade |
| `api/crise/resolver` | HTTP | Frontend | Marca alerta como resolvido/falso_positivo |
| `api/crise/analise` | HTTP | Frontend | Analise de impacto de crise via Gemini |
| `api/memoria/registrar` | HTTP | Frontend | Registra decisao estrategica |
| `api/memoria/timeline` | HTTP | Frontend | Timeline de decisoes com resultados |
| `api/memoria/avaliar` | HTTP | Frontend | Registra resultado de decisao anterior |
| `api/warroom/resumo` | HTTP | Frontend | Dados consolidados para War Room |
| `jobs/sync-meta-ads` | Scheduled | pg_cron 6h | Sincroniza metricas de campanhas ativas da Meta Ads |
| `jobs/sync-audiencia` | Scheduled | pg_cron diario | Sincroniza metricas de audiencia de todas as contas ativas |
| `jobs/detectar-crises` | Scheduled | pg_cron 2h | Analisa noticias/trends e gera alertas automaticos |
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
│   ├── concorrencia/
│   │   └── feed/index.ts           -- GET ?campanha_id=X&uf=RJ&limit=50
│   ├── media/
│   │   ├── sync/index.ts           -- POST {campanha_id, meta_access_token}
│   │   ├── upload-csv/index.ts     -- POST multipart (CSV de performance)
│   │   ├── analise/index.ts        -- POST {campanha_id, periodo} → Gemini
│   │   ├── scores/index.ts         -- GET ?campanha_id=X&municipio=Y
│   │   └── historico/index.ts      -- GET ?campanha_id=X&limit=50
│   ├── audiencia/
│   │   ├── conectar/index.ts       -- POST {campanha_id, plataforma} → OAuth redirect
│   │   ├── callback/index.ts       -- GET (OAuth callback, salva token)
│   │   ├── sync/index.ts           -- POST {conta_id} → puxa metricas agregadas
│   │   ├── perfil/index.ts         -- GET ?campanha_id=X → perfil consolidado
│   │   ├── territorial/index.ts    -- GET ?campanha_id=X&uf=RJ → cruzamento
│   │   └── recomendacoes/index.ts  -- POST {campanha_id} → Gemini
│   ├── narrativas/
│   │   ├── gerar/index.ts          -- POST {campanha_id, municipio, tipo} → Gemini
│   │   ├── listar/index.ts         -- GET ?campanha_id=X&tipo=ataque&uf=RJ
│   │   └── atualizar/index.ts      -- PUT {id, status, validade}
│   ├── biblioteca/
│   │   ├── crud/index.ts           -- POST/GET/PUT/DELETE + upload Storage
│   │   └── buscar/index.ts         -- GET ?campanha_id=X&tags=saude&tipo=video
│   ├── crise/
│   │   ├── feed/index.ts           -- GET ?campanha_id=X&severidade=critico
│   │   ├── resolver/index.ts       -- PUT {id, status, nota}
│   │   └── analise/index.ts        -- POST {alerta_id} → Gemini
│   ├── memoria/
│   │   ├── registrar/index.ts      -- POST {campanha_id, decisao, contexto}
│   │   ├── timeline/index.ts       -- GET ?campanha_id=X&tipo=investimento
│   │   └── avaliar/index.ts        -- PUT {id, resultado, nota}
│   └── warroom/
│       └── resumo/index.ts         -- GET ?campanha_id=X → dados consolidados
├── jobs/
│   ├── collect-news/index.ts
│   ├── collect-trends/index.ts
│   ├── sync-meta-ads/index.ts      -- Sincroniza Meta Ads a cada 6h
│   ├── sync-audiencia/index.ts     -- Sincroniza metricas de audiencia diario
│   ├── detectar-crises/index.ts   -- Detecta alertas de crise a cada 2h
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
| /api/media/sync | 2 req/hora por campanha | DB check |
| /api/media/analise | 5 req/hora por campanha | DB check |
| /api/media/upload-csv | 10 req/hora por user | Upstash Redis |
| /api/audiencia/sync | 2 req/hora por conta | DB check |
| /api/audiencia/recomendacoes | 5 req/hora por campanha | DB check |
| /api/narrativas/gerar | 10 req/hora por campanha | DB check |
| /api/crise/analise | 10 req/hora por campanha | DB check |
| /api/warroom/resumo | 60 req/min por user | Upstash Redis |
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

-- Sincronizar Meta Ads (a cada 6h: 0h, 6h, 12h, 18h)
SELECT cron.schedule('sync-meta-ads', '0 */6 * * *', $$
    SELECT net.http_post(
        'https://fiukmjkixjdiomkcbdat.supabase.co/functions/v1/jobs/sync-meta-ads',
        '{}', 'application/json',
        ARRAY[http_header('Authorization', 'Bearer ' || current_setting('app.service_key'))]
    );
$$);

-- Detectar crises (a cada 2h)
SELECT cron.schedule('detectar-crises', '0 */2 * * *', $$
    SELECT net.http_post(
        'https://fiukmjkixjdiomkcbdat.supabase.co/functions/v1/jobs/detectar-crises',
        '{}', 'application/json',
        ARRAY[http_header('Authorization', 'Bearer ' || current_setting('app.service_key'))]
    );
$$);

-- Sincronizar audiencia (5am diario)
SELECT cron.schedule('sync-audiencia', '0 5 * * *', $$
    SELECT net.http_post(
        'https://fiukmjkixjdiomkcbdat.supabase.co/functions/v1/jobs/sync-audiencia',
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

### Analise de Performance de Midia (sob demanda + batch)

```
PROMPT: analise_performance_midia

INPUT: {
  candidato: {nome, partido, temas, tom},
  campanha_ads: {nome, objetivo, orcamento_total, data_inicio, data_fim},
  metricas_periodo: [{
    criativo: {nome, formato, tema, mensagem},
    territorio: {municipio, uf, ioc, iat, cvp},
    performance: {gasto, alcance, impressoes, cliques, ctr, cpc, cpm, frequencia, engajamento, resultados, custo_por_resultado},
    briefing_original: {tema_recomendado, publico_alvo, orcamento_sugerido}
  }],
  periodo: "7d|14d|30d"
}

INSTRUCAO:
Voce e um analista de performance de midia politica. Analise cada criativo/territorio e retorne JSON array:
[{
  "criativo_id": "string",
  "territorio": "string — municipio/uf",
  "score_eficiencia": 0-100,
  "score_alcance": 0-100,
  "score_engajamento": 0-100,
  "score_conversao": 0-100,
  "score_midia_total": 0-100,
  "desvio_previsto_vs_real": numerico (percentual),
  "acao_recomendada": "manter|pausar|escalar|reduzir_orcamento|trocar_criativo|testar_novo_tema|reenviar_producao",
  "justificativa": "string — max 100 palavras",
  "confianca": 0.0-1.0,
  "sugestao_proxima_acao": "string — se aplicavel"
}]

Regras:
- CTR < 0.5% em trafego = pausar ou trocar criativo
- CPM > 3x media da campanha = reduzir orcamento
- Frequencia > 3.5 = trocar criativo (fadiga)
- Score territorio alto + score midia baixo = testar novo tema
- Score territorio baixo + score midia alto = escalar investimento
- Sem resultado em 7 dias = reenviar para producao com novo angulo

Sem introducao. JSON puro.
```

### Geracao de Narrativas (sob demanda)

```
PROMPT: gerar_narrativas

INPUT: {
  candidato: {nome, partido, temas, tom, arquetipo, forcas, fragilidades},
  territorio: {municipio, uf, ioc, iat, cvp, risco, espectro, temas_dominantes, noticias_recentes},
  concorrentes: [{nome, partido, temas, presenca_digital, gasto_estimado}],
  tipo: "ataque|defesa|ambos"
}

INSTRUCAO:
Gere narrativas estrategicas de comunicacao para o candidato neste territorio. Retorne JSON:
{
  "narrativas_ataque": [{
    "tema": "string",
    "titulo": "string — max 100 chars",
    "mensagem_chave": "string — max 200 chars",
    "argumento": "string — max 300 palavras",
    "tom": "firme|empatico|tecnico|combativo|inspirador",
    "publico_ideal": "string",
    "urgencia": "critica|alta|media|baixa",
    "validade_dias": numerico
  }],
  "narrativas_defesa": [{
    "tema": "string",
    "titulo": "string",
    "ameaca": "string — o que o concorrente esta fazendo",
    "contra_argumento": "string — max 300 palavras",
    "tom": "string",
    "concorrente_referencia": "string",
    "urgencia": "string",
    "validade_dias": numerico
  }]
}

Regras:
- Nunca inventar dados. Basear em evidencias do input.
- Narrativas de ataque: onde o candidato pode liderar a pauta
- Narrativas de defesa: onde o concorrente esta forte e pode atacar
- Tom deve ser coerente com o arquetipo do candidato
- Urgencia critica se o concorrente ja esta investindo pesado no tema

Sem introducao. JSON puro.
```

### Analise de Crise (sob demanda)

```
PROMPT: analise_crise

INPUT: {
  candidato: {nome, partido, temas},
  alerta: {tipo, titulo, resumo, fonte_url, abrangencia},
  territorio: {municipio, uf, scores_atuais},
  historico_crises: [{titulo, acao_tomada, resultado}]
}

INSTRUCAO:
Analise o impacto desta crise e recomende acao. Retorne JSON:
{
  "gravidade_real": "critica|alta|media|baixa|falso_positivo",
  "impacto_estimado": {
    "ioc_variacao": numerico,
    "iat_variacao": numerico,
    "territorios_afetados": numerico,
    "alcance_estimado": numerico
  },
  "acao_recomendada": "responder|ignorar|monitorar|contra_atacar",
  "prazo_horas": numerico,
  "resposta_sugerida": "string — max 200 palavras, tom alinhado ao candidato",
  "canais_resposta": ["string"],
  "riscos_de_responder": "string",
  "riscos_de_nao_responder": "string",
  "precedente_similar": "string — se houver no historico"
}

Regras:
- Falso positivo se fonte nao confiavel ou impacto < 1% do eleitorado
- Responder so se impacto real e significativo
- Monitorar se ambiguo — reavaliado no proximo ciclo
- Nunca recomendar ataques pessoais

Sem introducao. JSON puro.
```

### Analise de Audiencia Territorial (sob demanda)

```
PROMPT: analise_audiencia_territorial

INPUT: {
  candidato: {nome, partido, temas, tom, arquetipo},
  perfil_audiencia: {
    total_seguidores,
    taxa_engajamento_media,
    faixa_etaria_dominante,
    genero_dominante,
    estados_top: [{uf, percentual}],
    cidades_top: [{cidade, percentual}],
    temas_engajam: ["string"],
    formato_melhor: "string",
    plataforma_principal: "string"
  },
  territorios: [{
    municipio, uf, ioc, iat, cvp,
    espectro_dominante,
    perfil_demografico: {faixa_etaria_dominante, genero_dominante},
    cobertura_digital: numerico,
    audiencia_estimada: numerico,
    eleitores_territorio: numerico
  }]
}

INSTRUCAO:
Voce e um analista de inteligencia eleitoral digital. Cruze o perfil de audiencia com os dados territoriais e retorne JSON:
{
  "perfil_resumo": "string — max 100 palavras, quem e a audiencia do candidato",
  "territorios_base_forte": [{
    "municipio": "string",
    "uf": "string",
    "cobertura_digital": numerico,
    "score_aderencia": 0-100,
    "acao": "string — fortalecer, manter, expandir"
  }],
  "territorios_oportunidade": [{
    "municipio": "string",
    "uf": "string",
    "ioc": numerico,
    "cobertura_digital": numerico,
    "por_que": "string — por que e oportunidade",
    "conteudo_sugerido": "string — tema + formato",
    "investimento_sugerido": "string — alcance organico, trafego pago, ambos"
  }],
  "territorios_sem_presenca": [{
    "municipio": "string",
    "uf": "string",
    "eleitores": numerico,
    "prioridade": "alta|media|baixa",
    "estrategia_entrada": "string"
  }],
  "gaps_conteudo": [{
    "tema": "string — tema relevante no territorio mas ausente no conteudo",
    "territorios_afetados": ["string"],
    "formato_recomendado": "string",
    "urgencia": "alta|media|baixa"
  }],
  "recomendacoes_gerais": [{
    "tipo": "conteudo|midia|expansao|formato",
    "acao": "string",
    "impacto_estimado": "string",
    "prioridade": "alta|media|baixa"
  }]
}

Regras:
- Cobertura digital > 5% = base forte
- IOC > 70 + cobertura < 1% = oportunidade prioritaria
- Tema no territorio sem conteudo = gap (urgencia alta se IOC > 60)
- Nunca recomendar segmentacao individual de eleitores
- Dados sao sempre agregados e anonimizados

Sem introducao. JSON puro.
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

Sync Meta Ads (a cada 6h)
    └── Importa metricas para midia_performance
         └── Vincula criativo → briefing → territorio

Analise de performance (sob demanda ou batch diario)
    └── analise_performance_midia (Gemini Pro)
         └── Calcula scores em midia_scores
         └── Gera acao_recomendada por criativo/territorio
         └── Registra em midia_acoes_historico
         └── Se acao = reenviar_producao → gerar_ordem_producao

Sync audiencia (diario 5am)
    └── Importa metricas agregadas (IG/FB/TT/YT)
         └── Salva em audiencia_metricas (sem dados individuais)
         └── Atualiza audiencia_perfil_consolidado

Cruzamento audiencia × territorio (sob demanda)
    └── analise_audiencia_territorial (Gemini Pro)
         └── Calcula audiencia_territorial (cobertura, aderencia, classificacao)
         └── Identifica gaps de conteudo e oportunidades de expansao
         └── Alimenta recomendacoes (tipo trafego/conteudo/rua)

Geracao de narrativas (sob demanda)
    └── gerar_narrativas (Gemini Pro)
         └── Salva em narrativas (ataque + defesa)
         └── Pode gerar ordens de producao para criativos

Deteccao de crises (a cada 2h)
    └── Analisa noticias recentes + trends
         └── Se sentimento negativo + relevancia alta → cria alerta_crise
         └── Se severidade >= alta → analise_crise (Gemini Pro)
              └── Gera acao recomendada + resposta sugerida

Registro de memoria (apos cada decisao)
    └── Captura contexto (scores, audiencia, midia no momento)
         └── Salva em memoria_estrategica
         └── Depois: resultado_medido atualizado periodicamente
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
-- media.sync | media.csv_upload | media.analise | media.acao_executar
-- media.score_calculado | media.campanha_vincular | media.criativo_vincular
-- audiencia.conectar | audiencia.desconectar | audiencia.sync | audiencia.cruzamento
-- audiencia.recomendacao | audiencia.gap_identificado
-- narrativa.gerar | narrativa.arquivar | narrativa.usar_em_briefing
-- biblioteca.upload | biblioteca.aprovar | biblioteca.publicar | biblioteca.arquivar
-- crise.detectar | crise.analisar | crise.resolver | crise.falso_positivo
-- memoria.registrar | memoria.avaliar_resultado
-- warroom.visualizar
```

## 6B.3 Auditoria de IA — Schema

```sql
-- Log de toda execucao de IA
CREATE TABLE ia_execution_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campanha_id UUID,
    user_id UUID NOT NULL,
    tipo VARCHAR(50) NOT NULL,          -- 'analise_candidato', 'classificar_noticias', 'recomendacao', 'briefing', 'analise_midia', 'analise_audiencia', 'gerar_narrativas', 'analise_crise'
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
│   ├── warroom/
│   │   └── index.tsx           -- War Room (dashboard de comando supremo)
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
│   ├── performance/
│   │   ├── index.tsx           -- Dashboard de midia (scores + grafico temporal)
│   │   ├── campanhas.tsx       -- Lista campanhas ads vinculadas
│   │   ├── criativos.tsx       -- Grid de criativos com scores e acoes
│   │   └── importar.tsx        -- Sync Meta API ou upload CSV
│   ├── audiencia/
│   │   ├── index.tsx           -- Dashboard audiencia (perfil consolidado + mapa)
│   │   ├── contas.tsx          -- Conectar/gerenciar contas sociais
│   │   ├── territorial.tsx     -- Cruzamento audiencia × territorio (mapa + tabela)
│   │   └── gaps.tsx            -- Gaps de conteudo e oportunidades de expansao
│   ├── narrativas/
│   │   ├── index.tsx           -- Central de Narrativas (ataque + defesa por territorio)
│   │   └── gerar.tsx           -- Gerar narrativas via Gemini
│   ├── biblioteca/
│   │   ├── index.tsx           -- Grid de ativos (filtros por tipo/tema/status)
│   │   └── upload.tsx          -- Upload de ativos
│   ├── crise/
│   │   ├── index.tsx           -- Sala de Crise (feed de alertas por severidade)
│   │   └── detalhe.tsx         -- Detalhe do alerta + analise + resposta
│   ├── memoria/
│   │   └── index.tsx           -- Timeline de decisoes + resultados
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
│   ├── warroom/
│   │   ├── VictoryScore.tsx     -- score de vitoria agregado (gauge grande)
│   │   ├── AlertFeed.tsx        -- feed de alertas de crise inline
│   │   ├── TaskPriority.tsx     -- tarefas prioritarias pendentes
│   │   ├── KPIGrid.tsx          -- grid de KPIs criticos (dark premium)
│   │   └── MiniMap.tsx          -- mapa miniatura com hotspots
│   ├── briefing/
│   │   ├── BriefingCard.tsx
│   │   └── BriefingViewer.tsx
│   ├── media/
│   │   ├── MediaScoreCard.tsx    -- card com score + acao recomendada
│   │   ├── MediaTimeline.tsx     -- grafico temporal gasto/resultado
│   │   ├── CriativoGrid.tsx     -- grid de criativos com thumbnail + metricas
│   │   ├── AcaoRecomendada.tsx  -- badge com acao (manter/pausar/escalar/etc)
│   │   └── ImportCSV.tsx        -- drag-and-drop CSV upload
│   ├── audiencia/
│   │   ├── PerfilConsolidado.tsx -- resumo cross-platform (seguidores, engajamento, demo)
│   │   ├── AudienciaMapa.tsx    -- mapa com cobertura digital por territorio
│   │   ├── GapCard.tsx          -- card de gap de conteudo com acao sugerida
│   │   ├── ContaCard.tsx        -- card de conta conectada (IG/FB/TT/YT)
│   │   └── AderenciaChart.tsx   -- chart aderencia audiencia vs territorio
│   ├── narrativas/
│   │   ├── NarrativaCard.tsx    -- card ataque/defesa com badge de urgencia
│   │   └── NarrativaTimeline.tsx -- timeline por territorio
│   ├── biblioteca/
│   │   ├── AtivoCard.tsx        -- card de ativo com thumbnail + status
│   │   └── AtivoGrid.tsx        -- grid filtravel
│   ├── crise/
│   │   ├── AlertaCard.tsx       -- card de alerta com severidade visual
│   │   ├── ImpactoChart.tsx     -- chart de impacto nos scores
│   │   └── RespostaPanel.tsx    -- painel de resposta sugerida
│   ├── memoria/
│   │   ├── DecisaoCard.tsx      -- card de decisao com contexto + resultado
│   │   └── MemoriaTimeline.tsx  -- timeline cronologica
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
    ├── useMediaPerformance.ts  -- metricas de midia + scores
    ├── useAudiencia.ts         -- perfil consolidado + cruzamento territorial
    ├── useNarrativas.ts        -- narrativas ataque/defesa por territorio
    ├── useBiblioteca.ts        -- ativos + upload + busca
    ├── useCrise.ts             -- alertas + feed + resolucao
    ├── useMemoria.ts           -- decisoes + timeline + resultados
    ├── useWarRoom.ts           -- dados consolidados para War Room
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
