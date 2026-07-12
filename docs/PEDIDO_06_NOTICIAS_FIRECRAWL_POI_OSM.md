# PEDIDO 06 — Notícias reais (Firecrawl) + Enriquecimento territorial (OpenStreetMap)

Autorizado pelo Theo em 10/07/2026. Substitui a Etapa 2 do PEDIDO 05 (que fica só com a Etapa 1 — coordenadas RJ).
Decisões de ferramenta já tomadas e fechadas (não reabrir): Firecrawl API cloud pra notícias; OSM/Overpass pra POIs; browser-use arquivado; google-maps-scraper REJEITADO (viola ToS do Google — produto de compliance não usa fonte ilegítima).

## PARTE A — Notícias reais via Firecrawl

Pré-requisito (Theo): conta em firecrawl.dev criada e `FIRECRAWL_API_KEY` salva em `D:\PROJETO RADAR ELEITORAL\.secrets\radar.env`. NUNCA no repo, NUNCA em .env versionado, NUNCA hardcoded. Bloqueante: não começar sem a key.

1. Edge function `coletar-noticias` (Supabase):
   - Para cada campanha ativa: monta queries a partir de `monitored_terms` + nome do candidato + município/UF da campanha.
   - Chama Firecrawl `/v2/search` (categoria news quando disponível) com conteúdo completo em markdown.
   - Grava em `noticias_monitoramento` (fonte_id → `fontes_monitoramento` com origem 'firecrawl'; dedupe por url).
   - Economia de créditos: máx 5 queries por campanha por execução; cache de url já coletada; execução 2x/dia (cron Supabase), não contínua.
2. Processamento IA (Gemini, já é o LLM do projeto):
   - Para cada notícia com `processado_ia=false`: gerar `resumo_ia`, `sentimento`, `relevancia_score`, `municipios_mencionados`, `candidatos_mencionados`.
   - Marcar `processado_ia=true`. Lotes de 20 por execução pra não estourar quota.
3. Fontes RJ em `fontes_monitoramento`: G1 RJ, O Globo, Extra, O Dia, Band RJ + regionais de Maricá/Região dos Lagos (Ricardinho). RSS gratuito onde existir (descoberta barata; Firecrawl só pra texto completo).

Validação (Claude): notícias RJ reais com coletado_at recente, texto completo, campos IA preenchidos, zero duplicata de url.

## PARTE B — Pontos de interesse via OpenStreetMap (Overpass API)

Objetivo: enriquecer o mapa/território com POIs reais por município/bairro — onde a campanha acontece fisicamente.

1. Script `app/scripts/importar_poi_osm.py` (padrão do projeto: lotes, resume, log):
   - Overpass API (gratuita, licença ODbL — exige atribuição "© OpenStreetMap contributors" no mapa, adicionar no frontend Leaflet, que aliás já usa tiles OSM).
   - Categorias iniciais: place_of_worship (igrejas), school, marketplace, community_centre, hospital/clinic, bus_station, supermarket.
   - Escopo inicial: RJ apenas (foco atual). Por município, via area query.
2. Tabela nova `poi_osm` — ATENÇÃO regra de segurança: nasce com RLS habilitado + policy de leitura só pra `authenticated`, sem grants além disso. NÃO tocar em nada existente.
   Colunas: id, sg_uf, cd_municipio, categoria, nome, latitude, longitude, osm_id (unique), tags jsonb, coletado_em.
3. Uso no produto: camada opcional no mapa Leaflet + insumo pro Diretor IA ("maior concentração de igrejas na zona X", "mercado municipal = ponto de fluxo").
4. Rate limit Overpass: máx 1 query concorrente, sleep 5s entre municípios, User-Agent identificado. Cache local do resultado bruto em E:\RADAR ELEITORAL\osm_cache\.

Validação (Claude): POIs RJ no banco com coordenadas dentro do estado, contagem plausível por categoria em municípios-amostra (Maricá, Niterói, Rio).

## Ordem
Parte A e B são independentes — podem rodar em paralelo por executores diferentes, MAS as regras de sempre valem (nada de mexer em views/funções/grants/policies existentes; migração de tabela nova via apply_migration com RLS desde o nascimento).
