# HANDOFF MULTI-AGENTE — RADAR ELEITORAL 2026
> Documento de coordenação entre Claude, Antigravity e ChatGPT
> Atualizado: 11/06/2026 | Sprint: MVP (War Room + Mapa Tático)

---

## ESTADO DO PROJETO

### O que já existe:
1. **MASTER_RADAR_ELEITORAL.md** — Documento completo (3000+ linhas): visão, produto, 40+ tabelas SQL, Edge Functions, prompts Gemini, frontend, escalabilidade
2. **stitch_design_system/** — 14 telas prototipadas em HTML com Design System completo (DESIGN.md com todos os tokens)
3. **radar_eleitoral.db** — SQLite com 980MB de dados TSE (RJ+SP): 6.7M votos, 187K locais, 102K candidatos, 2.6M perfis
4. **app/** — Scaffold TanStack Start com:
   - Design System Stitch integrado (CSS com tokens)
   - Supabase client configurado
   - Layout com sidebar War Room (root route)
   - War Room page com mock data
   - Mapa Tático placeholder
   - SQL Migrations (6 arquivos: extensões, TSE, IBGE, scores, RLS, materialized views)
   - Lib: format.ts, cn.ts, database.types.ts

### Stack confirmada:
- **Frontend:** TanStack Start v1 + React 19 + TypeScript + Tailwind v4 + shadcn/ui
- **Backend:** Supabase (PostgreSQL 15 + PostGIS 3.4) + Edge Functions (Deno)
- **Mapas:** Leaflet + OpenStreetMap (tiles dark)
- **IA:** Gemini 2.5 Flash/Pro
- **Deploy:** Vercel
- **Supabase Project ID:** fiukmjkixjdiomkcbdat
- **Domínio:** sinalverde.ia.br

---

## DIVISÃO DE RESPONSABILIDADES

### CLAUDE (Arquitetura + Backend + Dados)
- Schema SQL e migrations
- Lógica de scores (IOC, IAT, CVP, Risco, Concorrência)
- Edge Functions (Supabase Deno)
- Prompts Gemini estruturados
- RLS e segurança
- Pipeline de dados TSE → PostgreSQL
- Funções PostGIS
- Decisões de arquitetura

### ANTIGRAVITY (Frontend + Integração + Deploy)
- Componentes React com Design System Stitch
- Integração Leaflet (mapa interativo com camadas)
- Hooks (useWarRoom, useRadar, useScores, etc.)
- Rotas e páginas
- Chamadas Supabase (client-side)
- Responsividade
- Deploy Vercel
- CI/CD
- npm install e dependências

### CHATGPT (Suporte Consultivo)
- Resolver dúvidas pontuais de implementação
- Explicar conceitos quando necessário
- Revisar lógica de negócio
- Auxiliar em decisões de design

---

## SPRINT MVP — TAREFAS ANTIGRAVITY

### TAREFA 1: npm install e rodar o projeto
```
cd app/
npm install
npm run dev
```
Verificar se o scaffold roda. Corrigir erros de dependência.

### TAREFA 2: Implementar mapa Leaflet interativo
**Arquivo:** `src/routes/mapa/index.tsx` (substituir placeholder)
**Componentes a criar:**
- `src/components/map/RadarMap.tsx` — MapContainer com tiles dark
- `src/components/map/HeatmapLayer.tsx` — camada de calor por votos
- `src/components/map/MarkerCluster.tsx` — agrupamento de pins
- `src/components/map/ZoneDrawer.tsx` — drawer lateral com detalhes da zona

**Referência visual:** `stitch_design_system/mapa_de_oportunidades_t_tico_v2.0/screen.png`
**Referência HTML:** `stitch_design_system/mapa_de_oportunidades_t_tico_v2.0/code.html`

**Requisitos:**
- Tiles OpenStreetMap com filtro CSS dark (já no app.css: `.leaflet-tile-pane { filter: ... }`)
- 6 camadas toggleáveis: IOC, IAT, Concorrência, Risco, Abstenção, Comparecimento
- Consulta por raio (input lat/lon/raio → fn_locais_no_raio)
- Click em local → sidebar com scores + perfil demográfico
- Coordenadas Maricá/RJ para centralizar: -22.9194, -42.8183

**Dependências:**
```
leaflet + react-leaflet + @types/leaflet (já no package.json)
leaflet.heat (adicionar para heatmap)
react-leaflet-cluster (adicionar para clusters)
```

### TAREFA 3: Conectar War Room a dados reais
**Arquivo:** `src/routes/warroom/index.tsx`
**Hook a criar:** `src/hooks/useWarRoom.ts`

Substituir MOCK data por chamadas Supabase:
- `scores_territoriais` → top territórios + scores médios
- `campanhas` → campanha ativa
- `mv_resumo_municipio` → KPIs de eleitores/zonas/locais

### TAREFA 4: Componentes shadcn/ui base
Instalar e configurar shadcn/ui com tema dark Stitch:
- Button, Card, Badge, Dialog, Dropdown, Input, Select, Tabs, Table, Tooltip
- Cores: `--primary: #5BA8A0`, `--destructive: #E6534A`, etc.

### TAREFA 5: Rotas placeholder (todas as telas)
Criar rotas com placeholder básico para cada tela do mapa:
- `/analise/candidato` — DNA Candidato
- `/audiencia` — Inteligência de Audiência
- `/execucao` — Central de Produção
- `/narrativas` — Central de Narrativas
- `/performance` — Performance de Mídia
- `/biblioteca` — Biblioteca
- `/crise` — Sala de Crise
- `/relatorios` — Relatórios
- `/auditoria` — Auditoria
- `/memoria` — Memória Estratégica
- `/config` — Configurações

Cada rota: título + ícone + "Em construção" + referência ao screen.png do Stitch.

---

## REGRAS DE DESIGN (Stitch War Room)

Consultar SEMPRE: `stitch_design_system/strategic_war_room/DESIGN.md`

**Resumo rápido:**
- Background: #101415 (surface) / #0B0F10 (floor)
- Borders: #1B4D5C (teal-tinted, NUNCA cinza puro)
- Primary: #5BA8A0 (teal) / Hover: #87D4CB
- Danger: #E6534A / Warning: #FF9800 / Info: #2D9CDB
- Text: #E0E3E4 (primary) / #BEC9C6 (secondary)
- Fonts: Inter (UI) + JetBrains Mono (dados)
- Labels: UPPERCASE, letter-spacing 0.08em, JetBrains Mono 12px 700
- Grid: 12 colunas, 1px gap entre painéis
- Cards: 1px solid #1B4D5C, hover = border glow teal
- SEM zebra-striping em tabelas
- SEM border-radius > 8px (manter estética técnica)

---

## ARQUIVOS-CHAVE PARA CONSULTA

| O que | Onde |
|---|---|
| Arquitetura completa | `MASTER_RADAR_ELEITORAL.md` |
| Design System tokens | `stitch_design_system/strategic_war_room/DESIGN.md` |
| Telas de referência | `stitch_design_system/*/screen.png` |
| HTML de referência | `stitch_design_system/*/code.html` |
| CSS com tokens | `app/src/styles/app.css` |
| SQL Migrations | `app/supabase/migrations/` |
| Dados TSE (SQLite) | `radar_eleitoral.db` |
| Supabase types | `app/src/lib/database.types.ts` |

---

## PRÓXIMOS SPRINTS (após MVP)

1. **Sprint 2:** DNA Candidato + Briefings automáticos + Edge Functions IA
2. **Sprint 3:** Central de Narrativas + Sala de Crise + Performance de Mídia
3. **Sprint 4:** Inteligência de Audiência + Biblioteca + Memória Estratégica
4. **Sprint 5:** Auth/Billing + Deploy + Onboarding + Piloto Ricardinho

## FORÇA-TAREFA ATÉ O LAUNCH (17/07/2026)

Duas frentes em paralelo, sem sobreposição de arquivos:
- `docs/PEDIDO_CODEX_11_TASKFORCE_FINALIZACAO.md` — Codex (backend/ETL): T1 rate limit criar-trial, T2 auditoria Auth Settings via Management API, T3 extensões fora do public, T4 dim_vagas_eletivas cargo 8 DF, T5 investigar auto-deploy Vercel.
- `docs/PEDIDO_ANTIGRAVITY_07_TASKFORCE_FINALIZACAO.md` — Antigravity (frontend/UI): T1 validar visualmente Central de Comando pós-deploy, T2 confirmar que consumo das 3 views corrigidas continua funcionando com sessão autenticada, T3 investigar página que nunca fica idle, T4 checar se telas de território refletem o reimport RJ/PR.

RJ e PR confirmados 100% fechados nesta sessão (verificado no banco, não só relato) — desbloqueia regra permanente #1, mas retomada de SP continua sendo decisão do Theo.

**Acionamento do Codex:** Claude pode disparar `codex exec` direto via shell na máquina do Theo (Codex CLI já instalado e autenticado) — nível de supervisão acordado em 17/07: Claude dispara, mas sempre revisa diff/output antes de aceitar como concluído (ver [[feedback-supervisao-codex]] na memória). Migrations continuam exigindo aprovação explícita do Theo antes de aplicar.
**Antigravity não tem equivalente:** é só GUI (IDE), sem modo `exec` não-interativo como o Codex — acionamento direto por Claude ficaria restrito a automação de tela (computer-use), mais frágil. Por ora o fluxo continua manual: Theo abre a sessão do Antigravity apontando pro PEDIDO_07.

## REGISTRO DE NUMERACAO DE MIGRATIONS (obrigatorio)

Antes de criar migration, verificar o maior numero em app/supabase/migrations/ E neste registro. Reservar o numero aqui ANTES de codificar.

| Nr  | Nome                                          | Agente | Status   |
|-----|-----------------------------------------------|--------|----------|
| 047 | feature_flags_cobertura                       | -      | aplicada |
| 048 | metas_campanha (corrigida: casts cd_municipio/eleitores) | - | aplicada |
| 049 | candidato_perfil_text_limits                  | Codex  | aplicada |
| 050 | (QUEIMADO - nao usar, colisao historica)      | -      | -        |
| 051 | operacao_liderancas_agendas_tarefas_decisoes  | Claude | aplicada |
| 052 | situacao_diaria                               | Claude | aplicada |
| 053 | resumo_votos_candidato_viabilidade (fix 18s->20ms) | Claude | aplicada |
| 054 | resumo_eleitores_municipio_decompor (fix 60s->30ms) | Claude | aplicada |
| 055 | cron_situacao_diaria_cobertura (pg_cron+vault) | Claude | aplicada |
| 056 | dim_vagas_eletivas_27_ufs (validado Camara+STF) | Claude | aplicada |
| 058 | resumo_zonas_votacao_uf_cargo (pré-agregação p/ fn_zonas_com_votacao, fix P0 calcular-scores; carga inicial escopada só RJ+PR — carga sem filtro de UF estourou disco de temp files na 1a tentativa, "no space left on device", rollback automático, nada persistiu) | Claude | aplicada |
| 059 | policy_select_municipios_correspondencia (fix leitura autenticada — usada pela correção real do bug Maricá, ver nota abaixo) | Claude | aplicada |
| 060 | unique_inteligencia_territorial_dedup (índice único campanha_id+url_fonte — CORRIGIDO pela 062, ver abaixo) | Claude | aplicada |
| 061 | resumo_eleitores_zona (2º gargalo pós-058: fn_zonas_com_votacao ainda estourava por causa da CTE eleitores_zona fazendo Seq Scan em tse_perfil_eleitorado — planner ignorava índice existente, 19,6s só nessa parte. Pré-agrega igual à 058) | Claude | aplicada |
| 062 | fix_unique_index_inteligencia_territorial (a 060 criou índice PARCIAL — where ativo... — que o Postgres não usa pra inferir ON CONFLICT simples; upsert do varrer-noticias falhava 100% com "no unique or exclusion constraint". Recriado sem o WHERE) | Claude | aplicada |
| 063 | fix_fanout_votos_zona_candidato (BUG CRÍTICO introduzido pela própria 058: o LEFT JOIN com tse_candidatos usava (nr_candidato,sg_uf,ano_eleicao) como chave, não é única — número '22' colidia em 97 candidaturas diferentes em RJ/2024, multiplicando votos por até 97x antes do sum. Confirmado: zona de Niterói "somava" 6,8M votos, impossível. Fix: tse_votacao_secao já tem sg_partido na própria linha, nunca precisava do join — removido e reprocessado RJ+PR) | Claude | aplicada |
| 064 | move_relocatable_extension_vector_schema (`vector` -> `extensions`; `postgis`/`pg_net` não-relocáveis) | Codex | parcial |
| 065 | add_df_deputado_distrital_vagas (cargo 8, DF, 24 vagas; CF/88 arts. 27 e 32 §3) | Codex | aplicada |
| 066 | cd_cargo_scope_zonas_votacao (AUTORIZADO pelo Theo 18/07 "custe o que custar": rebuild de tse_votos_zona_candidato com cd_cargo+ano_eleicao na PK; fn_zonas_com_votacao filtra pelo cargo da campanha — antes o denominador votos_total somava TODOS os cargos 2022+2024, achatando os scores em 100% bronze. Também deletou os 91 scores obsoletos v0_det_rj_2022 do Beny — nr_zona=55 hardcoded, era o que o ranking exibia por engano. Aplicada via psql direto/apply_migration_psycopg2.py) | Claude | aplicada |
| 067 | fix_eleitores_zona_pre_agregada (HOTFIX da 066: a fn regrediu a CTE eleitores_zona pra tse_perfil_eleitorado — seq scan 19,6s documentado na 061 — causando statement timeout 57014 via PostgREST e 422 no calcular-scores. Reaplicada com fonte tse_eleitores_zona + ANALYZE na tabela nova. Validado: RPC 200 com 183 linhas via PostgREST) | Claude | aplicada |
| 068 | revoke_anon_fn_zonas_refresh (fecha achado V-2 do Codex: default privileges do Supabase re-concedem EXECUTE a anon/authenticated em toda função recriada — "revoke from public" não basta. fn_refresh só service_role; fn_zonas authenticated+service_role, nunca anon. Validado com has_function_privilege) | Claude | aplicada |
| 069 | policy_select_ibge_tables (causa raiz REAL do "PIB R$ 0,00": ibge_indicadores e ibge_municipios tinham RLS habilitado com ZERO policies — todo SELECT voltava vazio, mesma classe da M-059. Dado sempre existiu: Niterói pib 128.397,37, 92/92 RJ com pib+renda. Policy SELECT authenticated nas duas. Validado ao vivo no dashboard) | Claude | aplicada |
| 070 | vw_municipio_centroide (view security_invoker: média lat/lon dos locais de votação geocodados por município — substitui dicionário hardcoded de ~30 municípios PR que deixava o mapa do Espectro sem NENHUM círculo pra RJ/SP. 92/92 RJ cobertos. Grant authenticated+service_role, anon revogado) | Claude | aplicada |
| 071 | grant_select_mv_espectro (vw_indice_ideologico_municipio/zona são security_invoker e leem de mv_espectro_por_zona/mv_espectro_zona que não tinham NENHUM grant — permission denied pra todo usuário logado, página Espectro com 0 municípios. Grant SELECT authenticated+service_role nas duas MVs; anon segue sem acesso) | Claude | aplicada |
| 072 | fix_partidos_espectro_completo (recria partidos_espectro com UNIQUE por sigla TSE, corrige grafias e cobertura RJ/PR; mv/vw ideológicas por cargo_grupo `local` e `estadual_federal`; grant authenticated/service_role, anon revogado). Aplicada formalmente via MCP; auditoria: 0 siglas sem match, 0 duplicatas, Maricá local -1,70/esquerda. | Codex | aplicada |
| 20260717010417 | p0_fecha_leitura_publica_e_funcoes_anon (fora da trilha sequencial — aplicada via apply_migration/MCP) | Claude | aplicada |
| ts-20260717 | p0_revoke_fn_dossie_candidato_todas_assinaturas_anon (via apply_migration/MCP; revoke anon — insuficiente sozinha) | Claude | aplicada |
| ts-20260717 | p0_revoke_fn_dossie_candidato_public_grant (via apply_migration/MCP; revoke de PUBLIC — esta fechou o furo. Licao: SECURITY DEFINER sempre revogar de PUBLIC, nao so anon; CREATE OR REPLACE reabre grant default) | Claude | aplicada |
| 20260717223000 | p0_security_invoker_views_territorio_lideranca_agenda (vw_eficiencia_agenda, vw_cobertura_lideranca, vw_territorio_abandonado — ALTER VIEW security_invoker=true + REVOKE de anon/public. Achado: views tinham SELECT liberado pra anon sem autenticacao nenhuma, owner postgres com rolbypassrls=true bypassava RLS de scores_territoriais/agendas/liderancas por completo. Confirmado ao vivo com `set role anon` antes/depois. Aplicada via psql direto — sessao sem Supabase MCP disponivel; registrada manualmente em supabase_migrations.schema_migrations pra nao sair da trilha formal) | Claude | aplicada |
| 073 | fix_rls_cross_tenant_rpcs_p0 (fn_dossie + fn_decompor_meta; guarda service_role/JWT) | Claude/auditoria | aplicada 19/07 |
| 074 | fix_security_invoker_views_p0 (3 views operacionais) | Claude/auditoria | aplicada 19/07 |
| 075 | fix_scores_ano_comparecimento_real (G1: remove 80/20 sintético; eleitores por ano; comparecimento=votos_cargo; p_ano_eleicao; assinatura `p_sg_uf text`, anon revogado explicitamente) | Grok/Codex | aplicada 19/07 |
| 076 | fix_rls_tabelas_campanha_id_p0 (G4: performance_redes_sociais opcional, ia_cache + scores_* + facebook_observer; patch service_role em fn_decompor_meta) | Grok/Codex | aplicada 19/07 |
| 077 | fix_dossie_join_ibge_por_codigo (G3: IBGE via municipios_correspondencia; lacunas RJ=92; cobertura honesta) | Grok | aplicada 19/07 |
| 078 | fix_payment_webhook_idempotency (G6: UNIQUE provider+event_id e order_id; anti-corrida Asaas) | Grok | **escrita, NÃO aplicada** |
| 079 | tse_comparecimento_zona_real (C2 Codex: tabela presença oficial; SEM policy/grant — fecha na 080) | Codex | **pronta, apply Theo** |
| 080 | scores_comparecimento_real_v2 (G1b: fn usa tse_comparecimento 2022/546/t1/sem trânsito; RLS tabela; 075 quarentena) | Grok | **escrita, NÃO aplicada — aguarda 079+import+aprovação delta** |
| 083 | leitura_autenticada_dossie_diligencia (TSE candidatos + espectro partidário) | Codex | reservada |
| 084 | radar_incidentes_oportunidades (incidentes, evidências, planos e decisões com RLS por campanha) | Codex | reservada |

### Frente Claude concluída — P0-1 calcular-scores + P1 varrer-noticias (17-18/07/2026 madrugada)

**calcular-scores**: destravado. Migrations 058+061+063 (pré-agregação de votos e eleitorado por zona, escopadas RJ+PR; fix de fanout no join) levaram `fn_zonas_com_votacao('RJ','DEPUTADO FEDERAL','7744')` de timeout (>25s) pra 0,4s. Edge function redeployada com `checkError` na RPC (nunca mais mascara erro como `ok:true, zonas_calculadas:0`) + campo `modelo_versao` que estava faltando no upsert (achado só depois de destravar a RPC — bug dormente, nunca executava antes porque a RPC sempre falhava primeiro). Rodado ao vivo pro Beny: **183 zonas calculadas, `territorial_v0`, `calculado_em` 18/07 00:05**. Scores antigos (`v0_det_rj_2022`, 13/07) ficaram só onde o upsert não colidiu (91 linhas remanescentes).

**Achado que precisa de decisão do Theo**: distribuição nova ficou 100% "bronze" (183/183 zonas, score_prioridade médio 43,84) — sem nenhuma "prata"/"ouro"/"observar", sumiu toda a variação entre zonas. Hipótese mais provável: `fn_zonas_com_votacao` NUNCA filtrou por `cd_cargo` (nem antes de hoje, nem nas migrations de hoje — preservei a semântica original por regra do projeto) — o denominador `votos_total` de cada zona soma Governador+Senador+Dep.Federal+Dep.Estadual+2022+2024 juntos, diluindo a taxa de voto do candidato e achatando o score de todas as zonas pro mesmo patamar baixo. Não corrigi isso sozinho (é mudança de lógica de negócio, não só performance) — precisa "executa" do Theo se ele quiser que eu escope por cargo.

**varrer-noticias**: bug real da resolução de município era um `.select("cd_municipio, nm_municipio, sg_uf")` em `campanha_territorios` — essa tabela NUNCA teve coluna `nm_municipio` (só `cd_municipio, sg_uf, prioridade, ativo`), a query sempre retornava error (nunca checado), caía sempre no fallback "Maricá" pra QUALQUER campanha. (Diagnóstico anterior sobre RLS de `municipios_correspondencia` sem policies era real mas não era a causa raiz deste bug específico — a 059 abriu a leitura mesmo assim, e agora é usada de verdade pela correção.) Reescrito pra resolver `nm_municipio` via `municipios_correspondencia.cd_municipio_tse`, com `checkError` em ambas as queries. Testado ao vivo pro Beny: **"NITERÓI" resolvido corretamente, 10 notícias classificadas e salvas, 0 erros**, e reexecução não duplicou (upsert com índice único corrigido pela 062).

### Frente Claude 18/07 (manhã) — scores 100% operacionais, autorização "custe o que custar"

Theo autorizou explicitamente eliminar todos os bugs. Resolvido nesta frente:

1. **Ranking mostrava 91 territórios "Zona 55"**: eram os scores OBSOLETOS `v0_det_rj_2022` (13/07, nr_zona=55 hardcoded). Os 183 novos `territorial_v0` estavam INVISÍVEIS porque `useTerritoriosReais.ts` filtra por `explicacao.fonte` contendo "tse" e o calcular-scores novo não gravava esse campo. Fix: edge function agora grava `fonte: "tse_votacao_secao"` (deploy 18/07) + M-066 deletou os obsoletos.
2. **cd_cargo (ex-"decisão pendente")**: RESOLVIDO via M-066/067 — fn_zonas_com_votacao escopa por cargo. Denominadores agora só Dep. Federal 2022.
3. **Classificação por percentil** (calcular-scores): threshold absoluto (prata>=60) achata candidato sem histórico (Beny: votos_candidato ~0 em quase toda zona) em 100% bronze. Agora classifica por percentil dentro da campanha: top 10% ouro, 35% prata, 75% bronze, resto observar. Validado ao vivo: 18 ouro / 46 prata / 73 bronze / 46 observar, desvio 2,19, 183/183 com fonte.
4. **Pendências frontend descobertas na validação** (delegadas ao Antigravity): ranking mostra "Município 59056" em vez do nome real (resolução de nome usa `campanha_territorios.nm_municipio` que NÃO EXISTE + `ibge_municipios` chaveada por código IBGE enquanto scores usam código TSE — resolver via `municipios_correspondencia`); limit 100 corta os 183 territórios; LiveClock congela o renderer (confirmado ao vivo — aba de /ranking/ travou CDP por >45s).

### Modulo Gemini canonico (17/07/2026)

`app/supabase/functions/_shared/gemini.ts` (callGemini + stripJsonFences) e `_shared/db.ts` (mustData/checkError) sao a FONTE UNICA para chamadas Gemini e tratamento de erro de query em edge functions. 11 funcoes redeployadas importando o modulo (gerar-narrativa v16, analisar-crise v15, varrer-noticias v21, gerar-briefing v19, monitor-reputation v14, classify-risk v14, generate-narrative v14, gerar-estrategia-midia v17, explain-recommendation v14, inteligencia-superior v8, situacao-diaria v3 — verify_jwt false preservado). Regras: nunca ler so parts[0]; fallback gemini-3.5-flash → gemini-flash-latest → gemini-2.5-flash; nenhuma query supabase-js pode ignorar res.error. Repo sincronizado com o bundle deployado em 17/07 (hash conferido). Qualquer agente que alterar esses modulos deve redeployar TODAS as funcoes que importam.
| 085 | vw_espectro_municipio_cargo (indice ideologico por municipio POR CARGO — Dep.Estadual/Dep.Federal/Vereador separados, resolve pedido do Theo "mais detalhado por cargo". SECURITY INVOKER, grant so authenticated. Aplicada via apply_migration 20260721110618. OBS: doc do projeto FORCA_TAREFA_MAPA_IDEOLOGICO_2026-07-18.md chamou isso de "M-072" por engano — colide com o 072 real (fix_partidos_espectro_completo, Codex). Corrigido aqui pra 085, trilha oficial.) | Claude | aplicada 21/07 |
| 086 | vw_forca_partido_municipio (share % + rank de CADA partido por municipio/cargo, resolve pedido "onde cada partido e mais forte". SECURITY INVOKER, grant so authenticated. Aplicada via apply_migration 20260721110629. OBS: doc chamou de "M-073" por engano — colide com o 073 real (fix_rls_cross_tenant_rpcs_p0). Corrigido pra 086.) | Claude | aplicada 21/07 |
| 087 | fix_identidade_candidatura_votos_zona (pre-agregação passa a usar turno + SQ_CANDIDATO + município; corrige colisão de número de urna 27999 em 2024; Sub Honório validado em 3.889 votos/49 zonas) | Codex | aplicada 21/07 |
