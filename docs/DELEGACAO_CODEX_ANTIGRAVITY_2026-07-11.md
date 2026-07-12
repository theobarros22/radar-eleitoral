# DELEGAÇÃO DE FUNCIONALIDADES — Codex + Antigravity (11/07/2026)

> **12/07/2026:** ordem de execução atualizada e ampliada em `docs/DIRECAO_2026-07-12_CICLO_RJ.md`
> (inclui contrato canônico da tabela `poi_osm` e correção obrigatória no `usePois.ts`). Ler aquele doc primeiro.

Ordem do Theo. Divisão por especialidade já praticada no projeto: Antigravity = frontend; Codex = backend/dados.
Validador de TODAS as entregas: Claude (via banco). Regras permanentes valem pra ambos (lotes, ctid, hook pre-commit ativo, NUNCA tocar views/funções/grants/policies sem PEDIDO, .env nunca no git).

## CODEX — backend/dados (ordem de execução)

1. **PEDIDO 05 Etapa 1 — Coordenadas RJ** (`docs/PEDIDO_05_RJ_MODULOS.md`)
   Script já corrigido pelo Claude (`importar_estados_tse.py` lê nr_latitude/nr_longitude). Delete RJ de tse_locais_votacao + reload do zip local + fallback centroides. Meta: >90% com coordenada real.
2. **PEDIDO 06-B — POIs OpenStreetMap** (`docs/PEDIDO_06_NOTICIAS_FIRECRAWL_POI_OSM.md`, Parte B)
   Script `importar_poi_osm.py` + tabela `poi_osm` (nasce com RLS, migração via apply_migration). Escopo: RJ.
3. **PEDIDO 08 — Renda IRPF por município** (novo)
   Fonte JÁ BAIXADA e verificada: `E:\RADAR ELEITORAL\irpf\GN_IRPF_AC2024.xlsx`, aba **Tab13**
   ("Resumo das declarações por tipo de formulário e município de residência do declarante").
   Script `importar_irpf_municipio.py`: ler Tab13 (openpyxl JÁ INSTALADO na máquina), extrair por município do RJ:
   qtd declarantes + rendimentos tributáveis médios → gravar em `ibge_indicadores.renda_media`
   (match por nome de município normalizado via `municipios_correspondencia`/`ibge_municipios`, padrão do
   `importar_ibge_rj.py` que já existe e funciona). Documentar no script que renda_media = renda média
   do DECLARANTE IRPF (não da população total).
4. **Agendamento da coleta de notícias**: tarefa agendada do Windows (schtasks) rodando
   `py app/scripts/coletar_noticias_firecrawl.py --uf RJ` às 08h e 18h. Log em E:\RADAR ELEITORAL\logs\.

## ANTIGRAVITY — frontend (ordem de execução)

1. **Sala Master — concluir e testar** (`docs/PEDIDO_ANTIGRAVITY_03_SALA_MASTER.md`)
   WIP já detectado no working tree (master/index.tsx, __root.tsx). Rodar o roteiro de 5 testes do plano aprovado.
2. **Feed de notícias na UI**: as notícias reais do RJ JÁ ESTÃO em `noticias_monitoramento` (25 itens, origem
   Firecrawl). Ligar a tela de monitoramento/feed pra exibi-las (hoje a tela depende de dados que não chegavam).
3. **Camada POI no mapa Leaflet** (depende do item 2 do Codex): toggle de categorias (igrejas, escolas, mercados...)
   + atribuição "© OpenStreetMap contributors" obrigatória no mapa.
4. **Card socioeconômico no dashboard**: PIB per capita, faixa econômica, população e (quando Codex entregar o
   PEDIDO 08) renda IRPF — dados JÁ NO BANCO (`ibge_indicadores` + `ibge_municipios`, 92 municípios RJ).
   Narrativa do card: contrastar PIB per capita vs renda declarada (caso Maricá: município rico ≠ povo rico).

## Interfaces entre os dois
- Codex entrega banco → Antigravity consome. Nenhum dos dois altera schema sem PEDIDO.
- Conflito de arquivo: quem chegar segundo rebaseia; hook pre-commit não pode ser pulado com --no-verify
  sem justificativa registrada.

## Fora da delegação (ficam com Theo + Claude)
- Chave GEMINI_API_KEY no radar.env (Theo) → processamento IA das notícias (Claude libera depois).
- Cadastro do candidato Ricardinho (Theo, checklist de 18 itens) → scores RJ (Claude valida).
- SP: SEGUE EM PAUSA. Ninguém toca.
