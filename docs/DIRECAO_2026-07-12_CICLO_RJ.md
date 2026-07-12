# DIREÇÃO TÉCNICA — Ciclo RJ (12/07/2026)

Direção: Claude (sessão 12/07, autorizada pelo Theo). Substitui e amplia a ordem de execução da
`DELEGACAO_CODEX_ANTIGRAVITY_2026-07-11.md` (que continua válida como referência de escopo).
Meta vigente: **RJ 100% operacional até 25/07/2026** (propaganda eleitoral começa 16/08).
Decisão do Theo em 12/07: **duas frentes em paralelo** — enriquecimento de dados RJ + retomada do Motor v1.

## Estado que fundamenta este ciclo (verificado em 12/07)

- **PEDIDO 04 APROVADO** (`CHECKPOINT_04_VALIDACAO_PR_RJ_2022_2024.md`): PR 2022 + RJ 2022/2024
  íntegros, `status_cargo` 100% validado. **Isso desbloqueia o Motor v1** (migrations 045/046),
  parado desde 07/07 exatamente por essa pré-condição.
- Migrations 045/046 + `calcular-scores-v1` + `app/scripts/data/` existem **só na branch
  `fase-3-map-clustering`** — não aplicadas no banco, não mescladas na main.
- WIP do Antigravity no working tree da pasta raiz (não commitado): Sala Master, feed de notícias,
  camada POI, card socioeconômico.
- **BUG DE INTEGRAÇÃO detectado pela direção:** `app/src/hooks/usePois.ts` (WIP) consulta a tabela
  `osm_pois` filtrando por NOME de município (`ilike`), mas o PEDIDO 06-B especifica a tabela
  `poi_osm` com `cd_municipio`/`sg_uf`/`latitude`/`longitude`. Sem alinhamento, a camada POI
  nunca renderiza. Correção definida na etapa A2 (abaixo).
- Notícias RJ reais já no banco: 25 itens em `noticias_monitoramento` (origem Firecrawl).
  Processamento IA ainda bloqueado por falta de `GEMINI_API_KEY` (Theo, item T1).

## Contrato canônico `poi_osm` (fonte única — ninguém diverge disso)

```sql
poi_osm (
  id           bigint generated always as identity primary key,
  sg_uf        text NOT NULL,
  cd_municipio text NOT NULL,        -- código IBGE/TSE, mesmo padrão de ibge_municipios
  categoria    text NOT NULL,        -- place_of_worship | school | marketplace | community_centre | hospital | clinic | bus_station | supermarket
  nome         text,
  latitude     double precision NOT NULL,
  longitude    double precision NOT NULL,
  osm_id       bigint UNIQUE NOT NULL,
  tags         jsonb,
  coletado_em  timestamptz DEFAULT now()
)
-- Nasce com RLS habilitado + policy de SELECT só para authenticated. Nenhum grant além disso.
-- Migração via apply_migration (próximo número livre). NÃO tocar em nada existente.
```

Backend grava neste formato (C2). Frontend consome exatamente este formato (A2).
Qualquer necessidade de mudança no contrato passa por PEDIDO — não se "adapta" silenciosamente.

---

## PISTA CODEX — backend/dados (ordem de execução)

### C1 — Coordenadas RJ (PEDIDO 05, Etapa 1)
- **Objetivo:** locais de votação RJ com coordenada real em `tse_locais_votacao` (hoje NULL).
- **Execução:** conforme `PEDIDO_05_RJ_MODULOS.md` Etapa 1 — zip local em `E:\RADAR ELEITORAL\tse_zips\`,
  DELETE RJ em lotes via ctid, reload com `importar_estados_tse.py` (patch do Claude JÁ no working
  tree — não reescrever), fallback `geocodificar_centroides.py --uf RJ`.
- **DoD:** >90% dos locais RJ com coordenada real ANTES do fallback; pontos dentro do polígono do RJ.
- **Validador:** Claude (queries independentes).

### C2 — POIs OpenStreetMap (PEDIDO 06, Parte B)
- **Objetivo:** tabela `poi_osm` populada para RJ, no contrato canônico acima.
- **Execução:** script `app/scripts/importar_poi_osm.py` (lotes, resume, log). Overpass API:
  1 query concorrente, sleep 5s entre municípios, User-Agent identificado, cache bruto em
  `E:\RADAR ELEITORAL\osm_cache\`. Atribuição ODbL já garantida no frontend.
- **DoD:** POIs RJ com coordenadas dentro do estado; contagem plausível por categoria em
  Maricá, Niterói e Rio (amostra).
- **Validador:** Claude.

### C3 — Renda IRPF por município (PEDIDO 08)
- **Objetivo:** `ibge_indicadores.renda_media` preenchida para os 92 municípios RJ.
- **Execução:** script `importar_irpf_municipio.py` lendo a aba **Tab13** de
  `E:\RADAR ELEITORAL\irpf\GN_IRPF_AC2024.xlsx` (openpyxl já instalado); match por nome
  normalizado via `municipios_correspondencia`/`ibge_municipios` (padrão do `importar_ibge_rj.py`).
  Documentar no script: renda_media = renda média do DECLARANTE IRPF, não da população.
- **DoD:** `renda_media` não nula para a maioria dos municípios RJ; valores plausíveis
  (Maricá vs Niterói vs interior).
- **Validador:** Claude.

### C4 — Agendamento da coleta de notícias
- **Execução:** tarefa agendada do Windows (schtasks) rodando
  `py app/scripts/coletar_noticias_firecrawl.py --uf RJ` às 08h e 18h. Log em `E:\RADAR ELEITORAL\logs\`.
- **DoD:** 2 execuções agendadas visíveis no schtasks; log gerado; notícias novas com
  `coletado_at` recente após a primeira execução automática.
- **Validador:** Claude.

---

## PISTA ANTIGRAVITY — frontend

### A1 — Fechar e commitar o WIP atual (bloqueia A3/A4)
- **Objetivo:** working tree da pasta raiz limpo; trabalho preservado em branch própria.
- **Execução:** branch própria (ex.: `antigravity/sala-master-feed-poi`); rodar o roteiro de
  5 testes da Sala Master (`PEDIDO_ANTIGRAVITY_03_SALA_MASTER.md`); `npx tsc --noEmit` limpo
  + `npm run build` ok antes do commit. Hook pre-commit SEM `--no-verify`.
- **DoD:** os 4 itens de aceite do PEDIDO 03 marcados; WIP commitado; PR aberto.

### A2 — Corrigir contrato POI ANTES do commit (parte do A1)
- **Objetivo:** `usePois.ts` alinhado ao contrato canônico `poi_osm`.
- **Execução:** trocar `osm_pois` → `poi_osm`; filtrar por `cd_municipio` + `sg_uf`
  (a campanha tem o código do município — se só houver o nome, resolver o código via
  `ibge_municipios` uma vez, nunca `ilike` por nome); ler `latitude`/`longitude` (sem
  fallback de nomes alternativos de coluna); **remover o fallback silencioso** — tabela
  ausente/erro = estado vazio honesto com aviso no painel, não `console.log` (princípio P2).
- **DoD:** hook compila contra o contrato; camada POI mostra estado vazio explícito
  enquanto C2 não entrega.

### A3 — Card socioeconômico com dados REAIS (dashboard)
- **Objetivo:** substituir a casca borrada "AGUARDANDO DADOS (CODEX)" por dados reais.
- **Execução:** PIB per capita, faixa econômica e população JÁ ESTÃO no banco
  (`ibge_indicadores` + `ibge_municipios`, 92 municípios RJ) — ligar agora. Renda IRPF entra
  quando C3 chegar: até lá o campo mostra "não conectado" (`null` declarado), **nunca**
  placeholder fake borrado. Narrativa do card: contrastar PIB per capita vs renda declarada
  (caso Maricá: município rico ≠ povo rico).
- **DoD:** card com números reais do município da campanha; campo IRPF honesto até C3.

### A4 — Validar camada POI com dados reais (após C2)
- **Objetivo:** toggles de categoria funcionando com POIs reais do RJ.
- **Execução:** código já está no WIP (toggles + markers + atribuição
  "© OpenStreetMap contributors" corrigida). Após C2, testar com Maricá/Niterói/Rio.
- **DoD:** screenshot com POIs reais por categoria; performance aceitável com até 1000 POIs.

---

## PISTA CLAUDE — orquestração + Motor v1 (retomada)

### CL1 — Aplicar migrations 045 → 046
Pré-condição (`status_cargo='validado' > 0`) confirmada pelo CHECKPOINT_04. Aplicar nesta ordem
via apply_migration, a partir da branch `fase-3-map-clustering`.
**DoD:** `fn_territorio_v1_zonas('RJ', 2022, 6, ARRAY['MDB','PSD'], 1000)` retorna linhas com
`ioc` e `confianca` não nulos; `modelos_score` tem `territorial_v1`.

### CL2 — Deploy `calcular-scores-v1` + teste real
**DoD:** `score_execucoes` com status success; `score_snapshots` com `componentes_json`
preenchido e `evidencias_json.limitacoes` declarando dimensões ausentes.

### CL3 — Commit/PR do material da Fase 0
`app/scripts/data/`, migrations 045/046, edge function → PR `fase-0-fundacao` → main.
**DoD:** build verde; PR mergeado.

### CL4 — Backtest T1.1 (gate da Fase 1) — após CL1-CL3
`backtest_v1.py` para RJ e PR → `docs/BACKTEST_V1_RESULTS.md` com Spearman e parecer por UF.
**DoD:** parecer aprovado/reprovado registrado; se reprovado, ajuste de fórmula via migration 047+.

### CL5 — Validação independente contínua
Toda entrega do Codex (C1-C4) é validada por queries diretas no banco antes de fechar
(lição do CHECKPOINT_04: relatório de executor pode errar número mesmo com trabalho certo).

---

## PISTA THEO — bloqueadores humanos (ninguém pode fazer por ele)

| # | Item | O que bloqueia |
|---|---|---|
| T1 | `GEMINI_API_KEY` em `D:\PROJETO RADAR ELEITORAL\.secrets\radar.env` | Processamento IA das notícias (resumo/sentimento/relevância) |
| T2 | Cadastro do candidato Ricardinho (checklist de 18 itens já enviado) | Scores da campanha real RJ |
| T3 | Token Meta Ad Library em developers.facebook.com (verificação de identidade leva DIAS — iniciar já) | Fase 2 inteira (Radar de Gastos / concorrência) |
| T4 | Confirmar rotação da senha do Postgres (T0.1 do plano mestre consta pendente; auditoria de julho indica chaves rotacionadas) | Registro correto do estado de segurança |

---

## Dependências e paralelismo

```
C1 ──────────────► validação Claude (CL5)
C2 ──────────────► A4 (validar POI no mapa)
C3 ──────────────► A3 (campo IRPF do card)
C4 ── T1 (Gemini) ► IA das notícias
A1+A2 (independentes de C2 — contrato já definido acima)
CL1 ► CL2 ► CL3 ► CL4
```

- A2 NÃO espera C2: o contrato está fixado neste doc.
- Codex e Antigravity não compartilham arquivos neste ciclo — sem risco de conflito de merge.
- Claude opera na worktree própria (`.claude/worktrees/`), nunca na pasta raiz.

## Regras de convivência (reafirmadas — violar = reprovar entrega)

1. Nenhum agente troca a branch da pasta raiz enquanto outro estiver ativo; cada um na sua worktree.
2. Hook pre-commit nunca pulado com `--no-verify` sem justificativa registrada.
3. Deletes/cargas grandes: lotes 50k via ctid, sleep, commit por lote, nunca truncar.
4. PROIBIDO tocar em views/funções/grants/policies existentes sem PEDIDO (inclui `platform_admin_master_access`).
5. Segredos só em `D:\PROJETO RADAR ELEITORAL\.secrets\radar.env` (via `radar_secrets.py`) — nunca no repo.
6. SP segue EM PAUSA. Ninguém toca.
7. Toda carga de dados fecha só com validação independente do Claude.
