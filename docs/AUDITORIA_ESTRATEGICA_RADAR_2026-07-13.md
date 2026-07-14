# AUDITORIA ESTRATÉGICA — RADAR ELEITORAL COMO CENTRAL DE COMANDO ELEITORAL
**Data:** 13/07/2026 · **Auditor:** Claude (estrategista-chefe + diretor de inteligência + cientista de dados + arquiteto)
**Base factual:** banco `oshiovjmopuyrxzborli` inventariado nesta data + 30 rotas do app + docs do projeto.
**Contexto de calendário:** propaganda eleitoral começa 16/08/2026. Faltam ~34 dias.

---

# 1. DIAGNÓSTICO EXECUTIVO

## O que o Radar já faz bem (verificado, não presumido)

1. **Fundação de dados séria.** 29,6M de linhas de votação por seção (RJ/SP/PR/MG, 2022+2024), locais de votação georreferenciados (RJ 100%), perfil do eleitorado, POIs OSM (10,8k), IBGE (92 municípios RJ), notícias com pipeline Firecrawl. Poucos concorrentes têm grão SEÇÃO.
2. **Cultura de honestidade de dados institucionalizada** (princípio P2): o sistema declara lacunas em vez de inventar — validado hoje em 7/7 golden questions, incluindo armadilhas. Isso é DIFERENCIAL COMPETITIVO real: concorrentes vendem dashboards bonitos com números fabricados.
3. **Motor de conhecimento auditável** (Inteligência Superior): dossiê determinístico versionado + hash + snapshot. Toda resposta de IA é rastreável ao dado exato. Nenhum concorrente nacional tem isso.
4. **Scores territoriais proprietários** (IOC/IAT/CVP/risco/concorrência) com infraestrutura de backtest e versionamento de modelo — metodologia acima da média do mercado de "marketing político".
5. **Compliance por design**: só dados públicos agregados, RLS em tudo, princípios anti-microtargeting.

## Fragilidades principais (em ordem de gravidade)

1. **O Radar mede o TERRENO, não a CAMPANHA.** Todos os dados são exógenos (TSE, IBGE, OSM, notícias). Não existe NENHUMA tabela para o que a campanha FAZ: agendas, eventos, lideranças, visitas, gastos, entregas. Consequência: o sistema responde "onde estão os votos" mas é estruturalmente incapaz de responder "o que estamos fazendo está funcionando?". Sem fechar esse loop, o Radar é um mapa, não uma central de comando.
2. **Meta de votos existe como número, não como sistema.** Há `orcamento` e meta em `campanhas`, mas não há decomposição da meta por território, cenários (conservador/provável/otimista), curva de progresso, nem alerta de meta irreal. A pergunta nº 1 do cliente ("quantos votos preciso e de onde vêm?") é respondida por texto da IA, não por um plano persistente e acompanhável.
3. **Pesquisa de opinião: inexistente.** Nenhuma tabela, nenhum fluxo de cadastro, nenhuma interpretação. Sem intenção de voto/rejeição/conhecimento, o sistema navega só por proxy histórico (voto passado do partido). Isso limita TODAS as recomendações — e hoje o sistema não avisa o usuário dessa limitação de forma proeminente.
4. **Assimetria de dados entre UFs mascarada.** RJ: coordenadas 100%, IBGE, POIs, notícias. SP/PR: 0% de coordenadas, sem IBGE, sem POI. MG 2022: só 57k linhas (parcial). O mesmo produto vendido para um candidato de SP entrega uma fração do valor — e a UI não deixa isso claro antes da contratação. Risco direto de reputação do produto.
5. **Concorrência é dado, não inteligência.** `tse_candidatos` tem 214k candidatos, mas não há módulo que responda "quem disputa o MEU eleitor, onde ele é forte, onde estamos sobrepostos". A rota `/concorrencia` existe como casca.
6. **30 rotas para 5 fluxos reais.** Biblioteca, memória, execução, audiência, narrativas, match, performance... a maioria casca ou semi-mock. Excesso de superfície dilui confiança: o usuário abre 6 telas vazias e desconfia das 4 que funcionam. Menos telas, mais respostas.

## Riscos que podem comprometer a confiança no produto

- **R1 — Proxy apresentado como fato:** scores derivados de voto partidário histórico podem ser lidos como "intenção de voto do candidato". Rotular TODO score com sua natureza ("proxy histórico 2022/2024") ou o primeiro cliente que perder dirá "o Radar errou".
- **R2 — Assimetria UF silenciosa** (acima).
- **R3 — Custo de IA por pergunta** sem orçamento por conta: um cliente curioso pode gerar custo alto (mitigado por `consumeUsage`, mas sem teto financeiro configurável por plano).
- **R4 — Ausência de trilha "quem decidiu o quê"**: em campanha, decisões erradas procuram culpados. O sistema que registra a recomendação, a decisão humana e o resultado se torna indispensável (e defensável). Hoje só metade existe (ia_cache/dossie_hash).

---

# 2. AUDITORIA POR MÓDULO (rotas existentes)

Formato: **Estado → Problema → Melhoria prioritária → Prioridade**

| Módulo (rota) | Estado atual | Problema central | Melhoria prioritária | Prio |
|---|---|---|---|---|
| **War Room** `/warroom` | KPIs + scores reais | É um painel, não um comando: não diz o que fazer HOJE nem o que mudou desde ontem | Virar Sala de Situação Diária (ver módulo novo N1) | P0 |
| **Mapa Tático** `/mapa` | Leaflet + locais RJ + camada POI | Sem camada de METAS nem de EXECUÇÃO; SP/PR sem coordenadas quebram a proposta | Camada "meta vs realizado" por zona; badge de cobertura por UF | P0 |
| **Inteligência Superior** `/analise/candidato` | Operacional, 7/7 golden questions | Municípios fora do top-30 invisíveis (GQ3); resposta não vira plano persistente | Lookup on-demand por município + botão "transformar em plano de ação" | P1 |
| **Ranking** `/ranking` | Views reais | Ranking sem contexto de meta ("1º lugar de quê?") | Colunas: meta do território, % atingido, votos faltantes | P1 |
| **Diagnóstico** `/diagnostico` | Parcial | Diagnóstico sem prescrição nem prazo | Fundir com IS modo `diagnostico` + gerar tarefas | P2 |
| **Espectro** `/espectro` | MVs reais (mv_espectro_zona) | Espectro ideológico por voto partidário = proxy grosseiro; sem rótulo de limitação | Rotular metodologia na UI; confiança por zona | P1 |
| **Concorrência** `/concorrencia` | Casca | Pergunta 7 do cliente sem resposta | Módulo novo N3 (Radar de Adversários) | P0 |
| **Monitoramento** `/monitoramento` | Feed de notícias real (333 itens RJ) | Sem sentimento processado em escala, sem distinção crítica/ataque/boato, sem alerta | Processamento IA agendado + classificação em 4 tipos + alertas | P1 |
| **Crise** `/crise` | Tabela `crisis_alerts` existe, fluxo incompleto | Sem gatilho automático (só manual) | Gatilhos: pico de menção negativa, adversário citado 3x+, tema sensível | P2 |
| **Simulador** `/simulador` | Casca | Nome promete o que não entrega | Implementar Simulador de Meta (N2) ou REMOVER a rota | P0 |
| **Relatórios** `/relatorios` | Tabela existe, geração manual | Sem relatório automático semanal | Relatório semanal do comando (N6) | P2 |
| **Performance / Audiência / Narrativas / Biblioteca / Memória / Match / Execução / Copilot / Diretor-mídia** | Cascas ou semi-mock | Superfície > substância; diluem confiança | **Ocultar do menu até existirem** (feature flag por rota). Custo: 1 dia. Ganho: credibilidade | P0 |
| **Receptividade** `/receptividade` | View SP real | Metodologia proxy sem rótulo | Rotular + expandir para RJ | P2 |
| **Compliance** | Sinal Verde separado | Sem ponte no fluxo de decisão | Botão "enviar para validação jurídica" em toda recomendação sensível (link Sinal Verde) | P2 |
| **Onboarding/Config/Master/Admin** | Funcionais | Cadastro de campanha não pede meta de votos decomposta nem valida viabilidade | Wizard de meta no onboarding (parte de N2) | P1 |

---

# 3. NOVOS MÓDULOS RECOMENDADOS

## N1 — SALA DE SITUAÇÃO DIÁRIA (evolução do War Room) — P0
- **Problema que resolve:** campanha decide no grito; o painel atual mostra estado, não mudança nem ação.
- **Risco evitado:** dias perdidos sem priorização = a moeda mais escassa dos 34 dias finais.
- **Como funciona:** job diário (pg_cron + edge function) monta o "diff do dia": o que mudou (scores, notícias, execução, adversários), 3 riscos, 3 oportunidades, 5 ações recomendadas com responsável e prazo — usando a Inteligência Superior com dossiê + delta. Persistido em `situacao_diaria` (nunca recalculado retroativamente → memória histórica).
- **Dados:** dossiê + tabelas de execução (N4) + noticias + scores (delta entre snapshots).
- **Interface:** 1 tela: "HOJE" (topo: status geral verde/âmbar/vermelho), colunas Mudanças / Riscos / Ações. Botão "aceitar/rejeitar" ação → vira tarefa com dono.
- **Indicadores:** dias até eleição, % da meta, tendência 7d, ações abertas/atrasadas.
- **Complexidade:** média (motor já existe; falta job + tabela + tela). **Impacto:** transforma o produto de consulta em comando. **Fase:** MVP.

## N2 — PLANEJADOR DE META DE VOTOS (caminho matemático) — P0
- **Problema:** meta é um número solto; pergunta nº1 do cliente não tem resposta persistente.
- **Risco evitado:** meta irreal descoberta em setembro; recursos espalhados sem lógica.
- **Como funciona:** wizard: (1) cargo+UF → sistema calcula quociente eleitoral histórico e faixa de votos do último eleito ("para Federal RJ, o último eleito teve X; sua meta de Y é viável/apertada/irreal"); (2) decompõe a meta pelos territórios usando scores (proporcional a IOC×eleitorado, editável manualmente); (3) grava 3 cenários (conservador = 80%, provável = 100%, otimista = 120%); (4) cada território ganha meta própria → alimenta mapa, ranking e sala de situação.
- **Dados:** já existem (tse_votacao_secao, scores, eleitorado por zona). Nada novo a coletar.
- **Tabelas novas:** `metas_campanha` (campanha_id, cenario, total), `metas_territorio` (campanha_id, cd_municipio, nr_zona?, meta, origem manual/automática).
- **Interface:** wizard 3 passos no onboarding + tela "Meta" com waterfall (de onde vêm os votos) e barra de progresso por território.
- **Indicadores:** votos-alvo, votos-proxy atuais, gap, viabilidade (verde/âmbar/vermelho), % da meta coberta por territórios priorizados.
- **Alerta de meta incompatível:** se meta > 130% do máximo histórico do partido+espectro na UF → alerta vermelho com justificativa numérica.
- **Complexidade:** média. **Impacto:** é O produto. **Fase:** MVP.

## N3 — RADAR DE ADVERSÁRIOS — P0
- **Problema:** `tse_candidatos` (214k) parado; cliente não sabe quem disputa o mesmo eleitor.
- **Risco evitado:** investir em território onde um adversário incumbente é imbatível; ignorar adversário emergente no próprio quintal.
- **Como funciona:** usuário marca 3-10 adversários (busca em tse_candidatos). Sistema calcula por território: votação histórica do adversário, sobreposição de espectro (partidos_espectro), **Índice de Pressão Adversária** = Σ(votos_adversários_mesmo_espectro)/eleitorado. Cruza com scores: EXPANSÃO com pressão baixa = ouro; EXPANSÃO com pressão alta = disputa cara.
- **Dados:** já existem (fato + candidatos + espectro). Fase 2: Meta Ad Library (gasto dos adversários — depende do token T3) e menções em notícias (noticias_monitoramento já captura nomes).
- **Tabelas:** `campanha_adversarios` (campanha_id, sq_candidato, tipo direto/indireto).
- **Interface:** tela com card por adversário (força territorial, tendência 22→24, sobreposição %) + camada "pressão adversária" no mapa + entrada no dossiê da IS (a IA passa a considerar adversários nas respostas).
- **Complexidade:** média-baixa (é SQL sobre dados existentes). **Impacto:** alto — pergunta 7 do briefing. **Fase:** MVP.

## N4 — OPERAÇÃO TERRITORIAL (lideranças + agenda + execução) — P0
- **Problema:** o sistema não sabe o que a campanha faz. Sem isso não existe "planejado vs executado", eficiência de agenda, nem ROI de ação.
- **Risco evitado:** o desperdício invisível — 60% do orçamento de campanhas médias vai para ações que ninguém mede.
- **Como funciona (MVP mínimo, 3 tabelas):**
  - `liderancas` (campanha_id, nome, território, alcance_estimado, status, responsável)
  - `agendas` (campanha_id, tipo evento/visita/reunião, território, data, custo_estimado, status planejada/realizada/cancelada, resultado_percebido 1-5)
  - `tarefas` (origem: manual | recomendação IA | sala de situação; dono, prazo, status)
- Cruzamentos automáticos: **Detector de território abandonado** (score alto + 0 agendas em 21 dias), **Índice de Eficiência de Agenda** (agendas em territórios prioritários / total), **Conversão de liderança** (lideranças ativas por município vs meta local).
- **Interface:** kanban de tarefas + calendário de agendas com cor por prioridade do território ("você vai passar sábado num município bronze enquanto Barra do Piraí — prata, 77,84 — está há 30 dias sem agenda").
- **LGPD:** lideranças são dados pessoais de terceiros — consentimento registrado, RLS por campanha, sem campos sensíveis (religião etc.).
- **Complexidade:** média (CRUD + 3 queries de cruzamento). **Impacto:** fecha o loop estratégia→execução. **Fase:** MVP (versão mínima) / Fase 2 (mobilização, materiais, comitês).

## N5 — CENTRAL DE PESQUISAS — P1
- **Problema:** zero suporte a pesquisa; sistema opera só com proxy histórico.
- **Risco evitado:** confundir "onde o partido foi bem em 2022" com "onde o candidato tem apoio em 2026".
- **Como funciona (honesto com a realidade):** o Radar NÃO faz pesquisa; ele ingere e interpreta. (1) Cadastro de pesquisa (instituto, data, N, margem, registro TSE — obrigatório p/ compliance); (2) upload de resultados por pergunta (intenção, rejeição, conhecimento, temas) com recortes território/demografia; (3) a IS incorpora ao dossiê COM peso por recência e N; (4) card "proxy vs pesquisa": onde o dado real contradiz o score, o sistema REBAIXA a confiança do score e avisa.
- **Enquetes internas** (formulário próprio p/ militância): permitido, mas SEMPRE rotulado "não representativo — uso interno" (nunca no mesmo gráfico que pesquisa registrada).
- **Tabelas:** `pesquisas`, `pesquisa_resultados` (jsonb por recorte).
- **Complexidade:** média. **Impacto:** destrava o R1 (proxy como fato). **Fase:** Fase 2 (mas o SCHEMA nasce no MVP para o dossiê já prever a fonte).

## N6 — MEMÓRIA DE DECISÕES + RELATÓRIO SEMANAL — P1
- **Problema:** recomendações da IA evaporam; ninguém registra o que foi decidido e o que aconteceu depois.
- **Como funciona:** toda recomendação aceita/rejeitada grava em `decisoes` (recomendação, dossie_hash, decisor, justificativa, resultado_posterior). Relatório semanal (pg_cron, domingo 20h): evolução das metas, execução da semana, decisões tomadas, pendências — PDF/e-mail para o comando.
- **Impacto:** pós-análise ("o que acertamos?") vira produto; protege o Radar ("recomendamos X com os dados Y — a campanha decidiu Z").
- **Complexidade:** baixa-média. **Fase:** Fase 2.

## N7 — GOVERNANÇA E COBERTURA DE DADOS (visível ao usuário) — P0
- **Problema:** assimetria RJ vs SP/PR invisível; usuário não sabe a idade nem a cobertura do dado.
- **Como funciona:** tabela `cobertura_uf` mantida por job (UF × dimensão × % cobertura × última atualização) alimentando: (1) badge por tela ("Dados: TSE 2024 ✓ · Coordenadas 100% · IBGE ✓ · Pesquisas ✗"); (2) bloqueio honesto de venda: campanha criada em UF com cobertura < X% mostra aviso ANTES de contratar; (3) o dossiê da IS já recebe isso (lacunas) — é expor o mesmo mecanismo na UI inteira.
- **Complexidade:** baixa. **Impacto:** protege a reputação do produto — é o anti-processo. **Fase:** MVP.

---

# 4. MATRIZ DE FUNCIONALIDADES (consolidada)

| # | Funcionalidade | Módulo | Problema resolvido | Impacto | Prio | Complex. | Depende de | Fase |
|---|---|---|---|---|---|---|---|---|
| 1 | Ocultar rotas-casca (feature flag) | Todos | Credibilidade diluída | Alto | P0 | Baixa | — | Imediato |
| 2 | Badge de cobertura de dados por UF/tela | N7 | Assimetria mascarada | Alto | P0 | Baixa | job cobertura | Imediato |
| 3 | Rótulo de metodologia em todo score ("proxy histórico") | Transversal | Proxy lido como fato | Alto | P0 | Baixa | — | Imediato |
| 4 | Wizard de meta + decomposição territorial + 3 cenários | N2 | Pergunta nº 1 sem resposta | Muito alto | P0 | Média | scores | MVP |
| 5 | Alerta de meta irreal (>130% teto histórico) | N2 | Meta fantasiosa | Alto | P0 | Baixa | 4 | MVP |
| 6 | Camada meta vs realizado no mapa | Mapa | Mapa sem plano | Alto | P1 | Média | 4 | MVP |
| 7 | Radar de Adversários + Índice de Pressão | N3 | Concorrência ignorada | Muito alto | P0 | Média | — | MVP |
| 8 | Operação territorial (lideranças/agendas/tarefas) | N4 | Execução invisível | Muito alto | P0 | Média | — | MVP |
| 9 | Detector de território abandonado | N4 | Desperdício invisível | Alto | P1 | Baixa | 8 | MVP |
| 10 | Sala de Situação Diária | N1 | Painel sem comando | Muito alto | P0 | Média | 8 (parcial) | MVP |
| 11 | Lookup on-demand de município fora do top-30 (IS) | IS | GQ3: dado invisível | Médio | P1 | Baixa | — | MVP |
| 12 | Recomendação IA → tarefa com dono/prazo | IS+N4 | Recomendação evapora | Alto | P1 | Baixa | 8 | MVP |
| 13 | Coordenadas SP/PR + IBGE/POI demais UFs | Dados | Produto desigual | Alto | P1 | Média (pipeline existe) | — | MVP/F2 |
| 14 | Central de Pesquisas (ingestão+interpretação) | N5 | Só proxy | Muito alto | P1 | Média | schema no MVP | F2 |
| 15 | Processamento IA de notícias + 4 tipos + alertas | Monitoramento | Ruído sem triagem | Alto | P1 | Média | GEMINI ✓ | F2 |
| 16 | Ad Library adversários (gasto digital) | N3 | Cegueira sobre mídia adversária | Alto | P1 | Média | Token Meta (T3) | F2 |
| 17 | Memória de decisões + relatório semanal | N6 | Sem pós-análise | Médio | P1 | Baixa-média | 10 | F2 |
| 18 | Simulador de distribuição de recursos (orçamento×CVP) | N2 | Alocação no feeling | Alto | P2 | Média | 4, 8 | F2 |
| 19 | Radar de crise com gatilhos automáticos | Crise | Crise detectada tarde | Médio | P2 | Média | 15 | F2 |
| 20 | Briefing diário do candidato (1 página, mobile) | N1 | Candidato fora do loop | Médio | P2 | Baixa | 10 | F2 |
| 21 | Dashboards por papel (candidato/coordenador/marketing) | UX | Uma tela p/ todos | Médio | P2 | Média | — | F2 |
| 22 | Segmentação de públicos (perfil eleitorado × POI × IBGE) | Novo | Mensagem única p/ todos | Alto | P2 | Alta | 13 | F3 |
| 23 | Comparação planejado vs executado (retrospectiva) | N6 | Aprender com erros | Médio | P3 | Média | 8, 17 | F3 |
| 24 | Integração WhatsApp/CRM de apoiadores | N4 | Mobilização manual | Médio | P3 | Alta + jurídico | LGPD review | F3 |
| 25 | Modo eleição (dia D: boca de urna, comparecimento) | Novo | Dia D no escuro | Médio | P3 | Média | 8 | F3 |

---

# 5. JORNADA COMPLETA DA CAMPANHA NO SISTEMA

1. **Diagnóstico inicial (D-120+):** onboarding → cadastro → IS modo `diagnostico` com dados históricos → badge de cobertura avisa o que existe para a UF.
2. **Definição de metas (D-100):** wizard N2 → meta validada contra teto histórico → decomposição territorial → 3 cenários gravados.
3. **Estratégia (D-90):** IS modo `plano` gera plano-base → humano edita → territórios classificados (base/expansão/disputado/hostil/inviável) → adversários marcados (N3).
4. **Planejamento territorial (D-80):** metas por município no mapa → lideranças cadastradas (N4) → agendas planejadas com cor de prioridade.
5. **Produção de comunicação (D-60):** narrativa por território (tema local via notícias + perfil) → calendário editorial → SEMPRE com rótulo "alcance ≠ voto".
6. **Execução (D-45→D-1):** sala de situação diária → tarefas com dono → detector de abandono → relatório semanal.
7. **Monitoramento e correção (contínuo):** pesquisa entra (N5) → recalibra scores → IS explica o delta ("por que Mesquita caiu 8 pontos") → decisões registradas (N6).
8. **Reta final (D-15):** modo concentração — sistema sugere abandonar cauda longa e concentrar nos territórios que fecham a meta com menor risco.
9. **Dia da eleição:** modo eleição (F3) — comparecimento por zona vs esperado, alertas de anomalia.
10. **Pós-eleição:** votação real por seção vs meta e vs scores → backtest automático → relatório "o que o modelo acertou" → insumo comercial para 2028.

---

# 6. PERGUNTAS QUE O RADAR PRECISA RESPONDER (e como)

| Pergunta | Dados | Método | Indicador | Módulo | Formato |
|---|---|---|---|---|---|
| Quantos votos preciso? | Quociente + histórico do cargo/UF | Teto/piso dos eleitos anteriores | Meta ± faixa de viabilidade | N2 | Número + semáforo |
| De onde vêm? | Scores × eleitorado × meta | Decomposição proporcional editável | Waterfall territorial | N2/Mapa | Mapa + tabela |
| Onde já tenho força? | Voto histórico partido/candidato + lideranças | Classificação BASE | Territórios-base + densidade de liderança | Mapa/N4 | Camada verde |
| Onde crescer? | IOC alto + pressão adversária baixa | Score composto | Lista EXPANSÃO priorizada | N3+scores | Ranking |
| Onde NÃO investir? | Score baixo + pressão alta + CVP alto | Classificação INVIÁVEL | Lista de corte + economia estimada | IS/N2 | Lista com R$ |
| Quem disputa meu eleitor? | tse_candidatos + espectro + território | Sobreposição espectro×geografia | Índice de Pressão Adversária | N3 | Cards + camada mapa |
| Quais temas colam? | Notícias locais + perfil demográfico + (F2) pesquisas | Frequência temática × território | Temas por município | Monitoramento | Nuvem por território |
| O que está funcionando? | Agendas/tarefas × evolução de proxy/pesquisa | Correlação ação→delta (com honestidade estatística: sugestivo, não causal) | Eficiência de agenda | N4/N6 | Tendência + parecer IA |
| O que está queimando dinheiro? | Custo por agenda/ação × prioridade do território | Custo em território não prioritário | Índice de desperdício | N4 | Alerta âmbar |
| Que risco vem aí? | Notícias classificadas + adversários + metas atrasadas | Gatilhos + IS diário | 3 riscos do dia | N1 | Sala de situação |

---

# 7. ROADMAP

## Correções imediatas (esta semana — antes de vender)
1. Feature flag ocultando rotas-casca (item 1)
2. Badge de cobertura por UF (item 2) + rótulo de metodologia nos scores (item 3)
3. Merge branch `claude/inteligencia-superior` + deploy
4. Renumerar colisão migrations 045/046 vs branch fase-3

## MVP essencial (até 25/07 — meta do ciclo)
Itens 4-12: Planejador de Meta, Radar de Adversários, Operação Territorial mínima, Sala de Situação, integração IS→tarefas. **Este conjunto transforma o Radar de "mapa com IA" em "central de comando".**

## Fase 2 (agosto — campanha rodando)
Itens 13-21: pesquisas, notícias com IA + crise, Ad Library (depende do token Meta — INICIAR JÁ), relatório semanal, briefing do candidato, simulador de recursos, dashboards por papel.

## Fase 3 / diferenciais (setembro+)
Itens 22-25: segmentação avançada, retrospectiva planejado×executado, WhatsApp/CRM (após parecer jurídico), modo eleição.

---

# 8. BACKLOG EXECUTÁVEL (tarefas prontas para agentes)

### T1 — Feature flag de rotas [P0, imediato]
Contexto: rotas-casca diluem confiança. Descrição: tabela `feature_flags` (rota, ativa, plano_minimo) + hook `useFeatureFlag` + filtro na sidebar. Regra: rota inativa não aparece no menu nem no tour. Aceite: sidebar mostra só rotas ativas; /simulador oculto; flags editáveis no Console Mestre. Testes: tsc, build, navegação.

### T2 — Badge de cobertura de dados [P0, imediato]
Tabela `cobertura_uf(sg_uf, dimensao, cobertura_pct, atualizado_em)` + job diário (pg_cron) que recalcula (coordenadas, IBGE, POI, notícias, pesquisas por UF) + componente `<CoberturaBadge uf={..}/>` no topo de mapa/warroom/IS. Aceite: RJ mostra 5 dimensões ✓; SP mostra coordenadas ✗ em vermelho.

### T3 — Wizard de Meta [P0, MVP]
Tabelas `metas_campanha` + `metas_territorio` (RLS por campanha). RPC `fn_decompor_meta(campanha_id, total)` → proporcional a IOC×eleitorado, retorna preview editável. Validação: meta > 130% do teto histórico → flag `inviavel`. UI: 3 passos no onboarding + tela /meta com waterfall. Aceite: campanha Beny com meta decomposta nos 92 municípios; alerta dispara com meta absurda; dossiê da IS passa a incluir bloco `meta`.

### T4 — Radar de Adversários [P0, MVP]
Tabela `campanha_adversarios` + RPC `fn_pressao_adversaria(campanha_id)` (votos de adversários do mesmo espectro / eleitorado, por município). UI: busca em tse_candidatos, cards comparativos 2022→2024, camada no mapa. Dossiê ganha bloco `adversarios`. Aceite: marcar 3 adversários reais RJ e a IS citar sobreposição em resposta de modo `plano`.

### T5 — Operação Territorial mínima [P0, MVP]
Tabelas `liderancas`, `agendas`, `tarefas` (RLS, LGPD: sem campos sensíveis). CRUD + kanban + calendário. Query `detector_abandono`: score ≥ 70 AND 0 agendas em 21d. Aceite: criar agenda em município bronze → aviso de prioridade; recomendação da IS vira tarefa com 1 clique.

### T6 — Sala de Situação Diária [P0, MVP]
Tabela `situacao_diaria` + edge function `situacao-diaria` (pg_cron 06h): monta delta (scores/notícias/tarefas/metas) → IS gera diagnóstico do dia → persiste. UI /warroom reformulada: HOJE, Mudanças, Riscos, Ações. Aceite: 3 dias consecutivos gerando situação sem intervenção; ações aceitas viram tarefas.

### T7 — Lookup on-demand na IS [P1, MVP]
Na edge function: detectar nome de município na pergunta (match contra ibge_municipios da UF) → se fora do dossiê, buscar bloco daquele município (score+IBGE+POI) e anexar ao contexto. Aceite: GQ3 (Maricá) passa a responder com dados reais.

### T8 — Notícias com IA + classificação [P1, F2]
Edge function agendada processa `noticias_monitoramento` sem `resumo_ia`: sentimento, tema, tipo (crítica legítima/ataque/boato/informativo), territórios citados. Gatilho de crise: 3+ negativas mesmo tema/48h → `crisis_alerts`. Aceite: 333 notícias RJ processadas; alerta simulado dispara.

*(T9+: pesquisas, relatório semanal, Ad Library — especificar quando as dependências fecharem.)*

---

# 9. ALERTAS SOBRE PROMESSAS INVIÁVEIS (o que NÃO vender)

1. **"Previsão de votos"** — NÃO é calculável com precisão. O sistema estima POTENCIAL por proxy histórico. Vender como "probabilidade/cenário", nunca "previsão". O backtest (Spearman) mede ordenação, não acerto absoluto.
2. **"Intenção de voto em tempo real"** — impossível sem pesquisa registrada. Enquete interna não é pesquisa (Res. TSE 23.600: divulgar exige registro). Rotular sempre.
3. **"Microtargeting de eleitores"** — vedado por design (LGPD + Res. 23.610). O produto segmenta TERRITÓRIOS e PERFIS AGREGADOS, nunca pessoas. Isso é argumento de venda (segurança jurídica), não limitação.
4. **"Monitoramento de WhatsApp"** — tecnicamente inviável (criptografia) e juridicamente tóxico. Não prometer.
5. **Dados de redes sociais dos adversários** — APIs fechadas (Meta/IG limitadas, X pago). Viável: Ad Library (oficial), notícias, dados públicos de página. Inviável: engajamento orgânico detalhado de terceiros.
6. **Causalidade ação→voto** — "o evento X gerou Y votos" é inprovável estatisticamente em grão fino. Apresentar como correlação sugestiva com nível de confiança.
7. **SP/PR/MG hoje** — não vender "geointeligência completa" fora do RJ até coordenadas+IBGE+POI cobrirem (item 13). O badge (T2) protege disso.
8. **Seção eleitoral como unidade de campanha** — o dado existe (29M linhas), mas seção muda de local entre eleições; recomendação operacional confiável para no grão ZONA/bairro. Seção = análise, zona = decisão.

---

## VEREDITO FINAL

O Radar tem a fundação de dados e a honestidade metodológica que o mercado não tem — mas hoje é um **sistema de leitura do terreno**. Vira Central de Comando quando fechar o triângulo que falta: **META decomposta (N2) + EXECUÇÃO registrada (N4) + COMANDO diário (N1)**, com adversários (N3) e governança visível (N7) protegendo a credibilidade. Tudo do MVP proposto roda sobre dados que JÁ existem no banco — o gargalo não é coleta, é produto. Com 34 dias até a propaganda, a sequência é: correções imediatas (1 semana) → N2+N3 (1 semana) → N4+N1 (2 semanas).
