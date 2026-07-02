# RADAR ELEITORAL — LOG DE SESSÃO
**Data:** 26/06/2026  
**Projeto:** radareleitoral.ia.br  
**Campanha ativa:** Natthalia Paccola — Deputada Federal SP 2026 (Solidariedade, 77)  
**campanha_id:** `da2be10c-39b1-4f10-91cc-c6df67db32d3`

---

## ✅ O QUE FOI FEITO

### 1. War Room desbloqueada
- **Problema:** War Room exibia "SALA DE GUERRA AGUARDANDO SCORES"
- **Causa:** `scores_territoriais` estava vazia para a campanha da Natthalia
- **Solução:** Migration `028_seed_scores_natthalia.sql` — seedou 645 municípios SP com scores baseados na view `vw_receptividade_ranking_sp`
- **Status:** ✅ APLICADA — 645 rows inseridas

**Fórmula dos scores:**
- IOC = `score_medio` (receptividade proxy SP 2024)
- IAT = `score_medio × 0.80`
- CVP = estimado por volume de votos (1.5 a 5.0)
- Risco = `100 - score_medio` (piso 5)
- Score prioridade = IOC×0.40 + IAT×0.25 + score×0.15 + score×0.10 + 70×0.10

---

### 2. Rota /receptividade/ corrigida (Not Found)
- **Problema:** `/receptividade/` retornava "Not Found"
- **Causa:** `routeTree.gen.ts` não tinha a rota registrada (TanStack Router não auto-gera neste setup)
- **Solução:** Adicionada manualmente em 11 locais do `routeTree.gen.ts`:
  - import
  - constante `ReceptividadeIndexRoute`
  - `FileRoutesByFullPath`
  - `FileRoutesByTo`
  - `FileRoutesById`
  - `FileRouteTypes.fullPaths`
  - `FileRouteTypes.to`
  - `FileRouteTypes.id`
  - `RootRouteChildren` interface
  - `rootRouteChildren` object
  - `FileRoutesByPath` module declaration
- **Status:** ✅ DEPLOYADO

---

### 3. Migration 027 — Views de receptividade proxy
Views criadas no Supabase:
- `vw_receptividade_proxy_sp` — score por zona eleitoral
- `vw_receptividade_proxy_sp_municipal` — agregado por município (sem `nm_municipio`)
- `vw_receptividade_ranking_sp` — top municípios com nome (JOIN via `tse_locais_votacao`)

**Top municípios SP por receptividade:**

| # | Município | Score | Classificação |
|---|-----------|-------|---------------|
| 1 | Indaiatuba | 94.01 | ALTO |
| 2 | Guarujá | 89.45 | ALTO |
| 3 | Limeira | 86.06 | ALTO |
| 4 | Barueri | 84.37 | ALTO |
| 5 | Itapevi | 82.58 | ALTO |
| 6 | Guarulhos | 76.26 | ALTO |
| 7 | Piracicaba | 65.11 | MEDIO |
| 8 | São Bernardo do Campo | 63.98 | MEDIO |
| 9 | São José dos Campos | 62.79 | MEDIO |
| 10 | São Vicente | 62.04 | MEDIO |

---

### 4. Notícias da região — Migration 029
**Arquivo:** `app/supabase/migrations/029_noticias_campinas_regiao.sql`

11 notícias reais de junho/2026 para `inteligencia_territorial`:

| Tema | Município | Urgência | Título |
|------|-----------|----------|--------|
| saude | Indaiatuba | 8 | Lista de espera na saúde — fila após mutirão de 24 mil exames |
| saneamento | Campinas | 7 | Campinas investe R$ 1,55 bi mas acesso universal é meta distante |
| seguranca | Campinas | 9 | Atlas da Violência 2026 — alta de homicídios em 6 cidades da RMC |
| seguranca | Indaiatuba | 7 | 96 acidentes motivam redução de velocidade nas avenidas |
| transporte | Campinas | 8 | Calçadas disparam 26,8% nas reclamações — 1.331 pedidos no Canal 156 |
| meio_ambiente | Campinas | 9 | Sistema Cantareira em Faixa de Alerta desde março/2026 |
| habitacao | Jundiaí | 8 | Decreto suspende novos empreendimentos por 180 dias |
| habitacao | Campinas | 7 | R$ 56,5 mi para auxílio habitacional — déficit persiste |
| meio_ambiente | Campinas | 8 | Operação Estiagem 2026 ativada |
| meio_ambiente | Campinas | 7 | Descarte ilegal em APA — denúncias no São Bernardo |
| saneamento | Jundiaí | 7 | DAE: 116 km de obras em água e esgoto até 2027 |

**Status:** ⚠️ PENDENTE — erro de duplicate key  
**Fix:** Rodar primeiro `DELETE FROM inteligencia_territorial WHERE campanha_id = 'da2be10c-39b1-4f10-91cc-c6df67db32d3';` depois rodar a migration

---

### 5. Territórios + Perfil + Recomendações — Migration 030
**Arquivo:** `app/supabase/migrations/030_territorios_perfil_recomendacoes.sql`

Três blocos:

**A) campanha_territorios** — top 50 municípios SP por score  
**B) candidato_perfil** — DNA da Natthalia:
- Arquétipo: "Representante Popular / Defensora de Direitos"
- Espectro: `centro_direita`
- Força narrativa: 0.78
- Temas principais: saude, seguranca_publica, infraestrutura, mulher, familia
- Público: 25-55 anos, classes B/C, trabalhadores, mães, pequenos empreendedores

**C) recomendacoes** — 7 recomendações estratégicas:

| Território | Tipo | Score | Ação |
|------------|------|-------|------|
| Indaiatuba | territorio_prioritario | 0.95 | 2 caminhadas/mês, vídeo na UPA |
| Campinas calçadas | oportunidade_tematica | 0.90 | Vídeo no centro, PL acessibilidade |
| Meta eleitoral | meta_eleitoral | 0.92 | 7.711 votos base, 60% orçamento nos top 5 |
| Guarulhos | territorio_prioritario | 0.88 | Meta Ads geolocalizado, tema segurança |
| Cantareira (SP) | oportunidade_tematica | 0.87 | Visitar sistema, cobrar obras, nota imprensa |
| Limeira | territorio_prioritario | 0.85 | Visita saúde + infraestrutura, parceiros locais |
| Jundiaí habitação | oportunidade_tematica | 0.82 | Audiência pública, posicionamento interior SP |

**Status:** ⚠️ PENDENTE — aguardando aplicação no Supabase SQL Editor

---

### 6. ETL MG 2024
**Script:** `app/scripts/etl_mg_2024.py`  
**Work dir:** `E:\RADAR ELEITORAL\etl_mg`  
**Log:** `E:\RADAR ELEITORAL\etl_mg_log.txt`

- Step 1 (candidatos MG): 6.000+ registros importados, download 60MB concluído ✅
- Step 2 (votacao_secao MG ~500MB): **em andamento** — PID 22120 ativo
- Step 3 (locais_votacao): pendente
- Step 4 (perfil_eleitorado): pendente

---

### 7. Facebook — Inteligência Territorial Manual
Theo seguiu as páginas de notícias de Indaiatuba no Facebook:
- Indaiatuba empregos e notícias (7k)
- Notícias de Indaiatuba (105k)
- Indaiatuba Notícias — empresa de mídia (10k)
- Indaiatuba Noticias — publicidade (9,2k)
- Indaiatuba A Cidade (18k)
- Portal iMais — Notícias de Indaiatuba (19k)
- Indaiatuba Boas Notícias (3,6k)

Objetivo: monitorar dores locais e alimentar `inteligencia_territorial`

---

## ⏳ PENDENTE — PRÓXIMOS PASSOS

### Imediato (Theo rodar no Supabase SQL Editor):
1. `DELETE FROM inteligencia_territorial WHERE campanha_id = 'da2be10c-39b1-4f10-91cc-c6df67db32d3';`
2. Rodar `029_noticias_campinas_regiao.sql`
3. Rodar `030_territorios_perfil_recomendacoes.sql`

### Em andamento:
- ETL MG 2024 — acompanhar conclusão dos 4 steps
- Task #20: geocodificar locais de votação MG via Nominatim (após ETL concluir)

### Bloqueado (aguarda sinal):
- Task #6: Importar dados do candidato Galo (Paranaguá 2024) — **NÃO CADASTRAR AINDA**
- Rudson Paixão (vereador BH/MG) — **NÃO CADASTRAR AINDA**

---

## 🔑 REFERÊNCIAS TÉCNICAS

| Item | Valor |
|------|-------|
| Supabase projeto | `oshiovjmopuyrxzborli` |
| Região | `sa-east-1` |
| URL dashboard | https://supabase.com/dashboard/project/oshiovjmopuyrxzborli/editor |
| Deploy | `Set-Location "C:\Users\Theo Barros\Claude\Projects\RADAR ELEITORAL\app"; npx vercel --prod --force --yes` |
| campanha_id Natthalia | `da2be10c-39b1-4f10-91cc-c6df67db32d3` |
| Domínio | radareleitoral.ia.br |

---

## 🐛 BUGS RESOLVIDOS

| Bug | Causa | Fix |
|-----|-------|-----|
| War Room aguardando scores | `scores_territoriais` vazia | Migration 028 — 645 rows |
| /receptividade/ Not Found | Rota não registrada no routeTree.gen.ts | Adicionada em 11 locais manualmente |
| Migration 028 — coluna nm_municipio | View errada (`vw_receptividade_proxy_sp_municipal` sem nm_municipio) | Trocado para `vw_receptividade_ranking_sp` |
| ETL MG — path com espaços | PowerShell split no ArgumentList | Backtick quoting: `"\`"$script\`""` |
| PowerShell && operator | `&&` inválido no PS 5.x | Trocado por `;` (ponto e vírgula) |
| Migration 029 duplicate key | idx_intel_url_unica — rows já existentes | DELETE manual antes de rodar a migration |
