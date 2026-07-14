# PEDIDO ANTIGRAVITY 05 — UI DA INTELIGÊNCIA SUPERIOR (motor principal do projeto)

> Emitido por Claude (direção 13/07/2026, ordem do Theo). Documento autocontido — cole este arquivo
> no Antigravity como instrução de trabalho. Contexto completo: `docs/DIRECAO_2026-07-13_MOTOR_CONHECIMENTO_IS.md`
> e `docs/PEDIDO_09_INTELIGENCIA_SUPERIOR.md`. Validador de toda entrega: Claude.

## CONTEXTO EM 5 LINHAS
A Inteligência Superior é o Estrategista-Chefe de IA do candidato — módulo apex do Radar Eleitoral.
O backend (Codex) entrega: RPC `fn_dossie_candidato()` + edge function `inteligencia-superior`.
Você entrega a INTERFACE dentro do perfil do candidato. Princípio inegociável P2: a UI nunca
mostra dado fake, placeholder borrado ou fallback silencioso — dado ausente = estado vazio honesto.
Meta do ciclo: RJ operacional até 25/07 (campanha do Beny como caso real).

## ORDEM DE EXECUÇÃO (não pular etapas)

### TAREFA 0 — Fechar o WIP atual (BLOQUEIA TUDO)
Igual A1+A2 da `DIRECAO_2026-07-12_CICLO_RJ.md`:
1. Branch própria (ex.: `antigravity/sala-master-feed-poi`), commit do WIP, PR aberto.
2. Corrigir `app/src/hooks/usePois.ts` ANTES do commit: tabela `poi_osm` (não `osm_pois`),
   filtro por `cd_municipio` + `sg_uf` (nunca `ilike` por nome), colunas `latitude`/`longitude`,
   remover fallback silencioso — erro/tabela vazia = estado vazio explícito no painel.
3. Roteiro de 5 testes da Sala Master (`PEDIDO_ANTIGRAVITY_03_SALA_MASTER.md`).
4. `npx tsc --noEmit` limpo + `npm run build` ok. Hook pre-commit SEM `--no-verify`.
**DoD:** working tree da raiz limpo; PR aberto; 4 itens de aceite do PEDIDO 03 marcados.

### TAREFA 1 — Aba "INTELIGÊNCIA SUPERIOR" no perfil do candidato
Nova aba/seção no radar do candidato. Ícone coroa ou cérebro. Design: dark, Space Grotesk/mono
(padrão do app), destaque verde nos números-chave.

**Layout:**
1. Barra de modos rápidos (5 botões):
   `DIAGNÓSTICO ELEITORAL` · `MAPA DE OPORTUNIDADES` · `META DE VOTOS` · `PLANO ESTRATÉGICO` · `CLASSIFICAÇÃO DE TERRITÓRIOS`
2. Campo de pergunta livre: placeholder "Pergunte ao Estrategista-Chefe..."
3. Área de resposta: render dos `blocos_estruturados` + texto.
4. Seção fixa **"LACUNAS DE DADOS"** (ver Tarefa 2).

**Contrato da API (edge function `inteligencia-superior`, fetch autenticado padrão aiConfig):**
```jsonc
// REQUEST
{ "campanha_id": "<uuid>", "modo": "diagnostico|mapa_oportunidades|meta_votos|plano|classificacao_territorios|pergunta_livre", "pergunta": "..." }
// RESPONSE
{ "resposta": "...", "blocos_estruturados": [...], "fontes_usadas": [{"fonte":"...","linhas":n,"atualizado_em":"..."}], "lacunas": ["social_analytics","pesquisas", ...] }
```
Qualquer divergência de contrato → NÃO adaptar silenciosamente; abrir questão para Claude/Codex.

**Estados obrigatórios (P2 — honestidade):**
- Edge function ainda não deployada / GEMINI_API_KEY ausente → aviso claro
  "MOTOR DE IA NÃO CONFIGURADO" com o que falta. Nunca skeleton fake infinito.
- Resposta em andamento → loading real (a chamada pode levar 10-30s).
- Erro → mensagem de erro real no painel, não console.log.

**DoD:** os 5 modos + pergunta livre respondendo com dados reais da campanha do Beny;
tsc + build limpos; screenshot de cada modo no PR.

### TAREFA 2 — Seção "LACUNAS DE DADOS" (parte da Tarefa 1, destacada porque é onde mais se erra)
- Renderiza EXATAMENTE o array `lacunas` da resposta da API. A UI NUNCA infere, filtra ou
  esconde lacunas por conta própria.
- Cada lacuna vira um card pequeno com CTA de ativação do sensor:
  `social_analytics` → "Conectar redes sociais" · `pesquisas` → "Cadastrar pesquisa" ·
  `reputation_mentions` → "Ativar monitoramento de reputação" · `trafego_pago` → "Conectar Ad Library".
  CTAs podem apontar para rotas existentes ou modal "em breve" — mas visíveis.
- Estilo: tom de aviso (âmbar/cinza), separado visualmente da análise — deixa claro o que a IA
  NÃO viu ao responder.
**DoD:** lacunas exibidas 1:1 com a API; zerar lacuna no banco (quando Codex popular fonte) faz o card sumir sem deploy.

### TAREFA 3 — Card socioeconômico com dados reais (dashboard)
Igual A3 da DIRECAO 12/07: PIB per capita, faixa econômica e população já estão no banco
(`ibge_indicadores` + `ibge_municipios`, 92 municípios RJ) — ligar agora. Campo renda IRPF
mostra "não conectado" até o Codex entregar (nunca placeholder borrado).
Narrativa: contrastar PIB per capita vs renda declarada (Maricá: município rico ≠ povo rico).
**DoD:** card com números reais do município da campanha.

### TAREFA 4 — Validar camada POI com dados reais (após entrega do Codex)
Toggles de categoria + markers + atribuição "© OpenStreetMap contributors" (já no WIP).
Testar com Maricá/Niterói/Rio quando `poi_osm` estiver populada.
**DoD:** screenshot com POIs reais por categoria; performance ok com até 1000 POIs.

## DEPENDÊNCIAS
- Tarefas 0, 2(UI) e 3: ZERO dependência — começar já.
- Tarefa 1 completa depende de: Codex C-IS1/C-IS2 (RPC + edge function) e Theo T1 (GEMINI_API_KEY).
  Até lá, construir a UI contra o contrato acima com o estado "motor não configurado".
- Tarefa 4 depende do Codex C2 (POIs).

## REGRAS PERMANENTES (violar = entrega reprovada)
1. Nunca trocar a branch da pasta raiz com outro agente ativo; trabalhar em worktree/branch própria.
2. PROIBIDO tocar views/funções/grants/policies do banco — você é frontend neste ciclo.
3. Sem lib nova sem justificativa no PR. Sem `--no-verify`. Sem segredo em código.
4. SP segue EM PAUSA.
5. Toda entrega fecha só com validação independente do Claude.
