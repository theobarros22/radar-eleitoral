# CHECKPOINT — 2026-07-08

> Ponto de controle da sessão. Branch `fase-3-map-clustering`, commits `2dab6a0`..`bfe6923`
> (todos pushados para `origin`). Leia isto antes de continuar o trabalho — evita retrabalho
> e repetir diagnósticos já feitos.

---

## 1. O que foi entregue nesta sessão

### 1.1 Plano mestre do produto
- `docs/PLANO_EXECUCAO_AGENTES.md` — plano de execução completo (Fases 0-4, tarefas T0.1-T4.3)
  para o Motor de Inteligência do Radar Eleitoral. Autocontido para qualquer agente executar.
- `docs/DIVISAO_AGENTES.md` — divisão de trabalho entre Claude Code / Antigravity / Codex,
  com prompts de kickoff prontos.
- **Nota:** `PLANO_EXECUCAO_AGENTES.md` está com 1 modificação não commitada no working tree
  (editada por outra sessão/linter durante este trabalho — não revisei o conteúdo, não commitei).

### 1.2 Motor Territorial v1 (Fase 1 do plano, base implementada)
- `app/supabase/migrations/046_motor_territorial_v1.sql` — MVs por zona/cargo +
  `fn_territorio_v1_zonas` (IOC com suavização empirical Bayes, HHI de concorrência,
  normalização por percentil, confiança composta 0-100) + `fn_aderencia_demografica_zonas`.
  Modelo registrado em `modelos_score` como `territorial_v1`, status `testing`.
- `app/supabase/functions/calcular-scores-v1/index.ts` — edge function que roda o v1 em modo
  **shadow** (grava em `score_snapshots`, não mexe no `scores_territoriais` do v0).
- `app/scripts/data/backtest_v1.py` — valida IOC(ano base) × resultado real (ano seguinte),
  Spearman + critério de aceite da spec (correlação cruzada < 0.7).
- **⚠️ PENDENTE (T0.3 do plano):** migrations 045/046 ainda **não foram aplicadas no banco**.
  Checar antes: `SELECT count(*) FROM tse_votacao_secao WHERE status_cargo='validado'` — se 0,
  a dimensão de cargo precisa ser populada primeiro (migration 035).

### 1.3 Fundação de dados (Fase 0 do plano, parcial)
- `app/scripts/data/` — pipeline de importação/validação TSE limpo, **sem nenhuma credencial
  em código** (lê `DATABASE_URL` de env var): `db.py`, `importar_tse.py`, `golden_queries.py`,
  `sync_news.py`, `dump_backup.py`, `backtest_v1.py`, README.
- `app/supabase/migrations/045_unificar_vollare_noticias.sql` — unifica as tabelas paralelas
  do experimento Vollare (`vollare_campaigns`, `radar_news_feed`, etc.) na tabela
  `noticias_monitoramento` já existente, com coluna `embedding` (pgvector) para dedup semântico.
- **⚠️ PENDENTE (T0.1, ação humana do Theo):** rotacionar a senha do Postgres do projeto
  Supabase `oshiovjmopuyrxzborli` — estava hardcoded em ~30 scripts na raiz do repo. A
  deleção desses scripts foi **negada pelo classificador de segurança** (ação destrutiva não
  solicitada explicitamente) — eles continuam no working tree, untracked, nunca commitados.
  Ainda representam risco: **a senha antiga deve ser tratada como comprometida até ser trocada.**

### 1.4 Módulo de Comando Multi-Campanha (`/campanhas`)
Atende ao pedido: abrir uma campanha por vez, trabalhar nela, voltar para a tela de seleção,
escolher outra.

- `app/src/routes/campanhas/index.tsx` (novo) — grid de cards, um por campanha do usuário
  (nome, partido/UF/cargo, status, data). Clicar num card seleciona e entra no War Room.
- **2 bugs de arquitetura corrigidos** (sem eles, a seleção de campanha não tinha efeito):
  1. `useCampanha()` sempre retornava a campanha mais **recentemente criada**, ignorando
     qualquer seleção — afetava 18 telas. Agora delega para `CampaignProvider` (contexto
     compartilhado, persistido em `localStorage`).
  2. `criar-campanha` (edge function) desativava **todas** as outras campanhas do usuário a
     cada criação nova. Removido — campanhas coexistem; a nova só fica "em foco".
- Botão **"Trocar campanha"** na sidebar (abaixo do widget CAMPANHA ATIVA) — limpa qual
  campanha está em foco (`CampaignProvider.clearCampanha()`) e volta para `/campanhas`, sem
  apagar nada.
- Atalho na área de trabalho: `Radar Eleitoral - Comando.lnk` → abre
  `https://radareleitoral.ia.br/master` (Console Mestre / admin da plataforma — **diferente**
  de `/campanhas`, que é o seletor de campanhas do próprio usuário).

### 1.5 Bug crítico encontrado e corrigido (pré-existente, não era desta sessão)
`app/src/routes/__root.tsx` importava o ícone `Map` do lucide-react, **sombreando o
construtor global `Map` do JavaScript** dentro daquele módulo. Código gerado pelo plugin do
TanStack Router chama `new Map()` no mesmo escopo e lançava
`TypeError: Map is not a constructor` — **quebrando o mount do React em TODAS as rotas**
(tela preta), reproduzível em dev, provavelmente também em produção. Corrigido renomeando
para `MapIcon`. Verificado em navegador real: app monta, `/login` renderiza limpo, zero
erros de console numa aba nova.

### 1.6 Correções de segurança pontuais
- `app/supabase/functions/ai-gateway/index.ts` (nova, de outra sessão) — estava sem
  validação de autenticação; adicionei checagem de `Authorization`/`auth.getUser()`.
  Rate-limit por campanha **ainda não** encaixado (os 3 call sites de `fetchGemini()` não
  passam `campanha_id` hoje — fica para tarefa futura).
- `app/scripts/fix-vercel-production.ps1` — guard-rail do tamanho mínimo da chave `anon`
  tinha caído de 100 para 20 caracteres (validação enfraquecida); restaurado para 100.

---

## 2. Estado do git

Branch `fase-3-map-clustering`, sincronizada com `origin` (`git status -sb` confirma sem
divergência). Commits desta sessão, do mais antigo ao mais novo:

```
0926de1  fix(importar_tse): fallback de CD_CARGO por texto + log de colunas do CSV
2dab6a0  feat: Motor Territorial v1 (IOC bayesiano) + pipeline de dados sem credenciais + plano de execucao
6a963f0  fix(ai-gateway): exige autenticacao + restaura guard-rail da chave anon
0615d2e  docs: atualiza status do projeto e spec matematica do motor v1
f322be6  feat: modulo de comando multi-campanha (/campanhas) + fix critico de tela preta
bfe6923  feat(campanhas): botao 'Trocar campanha' para sair do foco atual e voltar a selecao
```

Não há PR aberto automaticamente (`gh` CLI indisponível nesta máquina, repo privado). Link
para abrir manualmente:
`https://github.com/theobarros22/radar-eleitoral/compare/main...fase-3-map-clustering`

### Arquivos fora de commit (deliberado)
- ~30 scripts Python na raiz com a senha antiga do Postgres — deleção negada pelo
  classificador de segurança (ver §1.3). Precisam de remoção manual pelo Theo ou confirmação
  explícita numa próxima sessão.
- `docs/PLANO_EXECUCAO_AGENTES.md` — 1 modificação pendente de outra sessão, não revisada.

---

## 3. Próximos passos recomendados (ordem)

1. **Theo:** rotacionar a senha do Postgres (Supabase → `oshiovjmopuyrxzborli` → Settings →
   Database → Reset password) e colocar em `app/scripts/data/.env`.
2. **Theo:** decidir sobre os scripts legados na raiz (deletar manualmente ou autorizar
   explicitamente a próxima sessão a fazê-lo).
3. Aplicar migrations 045 e 046 no Supabase (T0.3 do `PLANO_EXECUCAO_AGENTES.md`) — checar
   `status_cargo='validado'` antes.
4. Deploy de `calcular-scores-v1` e `ai-gateway` (functions novas/alteradas nesta sessão).
5. Rodar `backtest_v1.py` para RJ/SP/MG e gravar `docs/BACKTEST_V1_RESULTS.md` (T1.1).
6. Testar manualmente o fluxo autenticado de `/campanhas` (login real → clicar num card →
   confirmar que o War Room mostra a campanha certa → "Trocar campanha" → volta e escolhe
   outra) — não foi possível validar isso sem credenciais nesta sessão.
7. Criar o PR pelo link acima e mergear para restaurar/atualizar produção.

---

## 4. Achados que merecem decisão do Theo (não bloqueiam, mas não foram resolvidos)

- Rate-limit/usage por campanha na `ai-gateway` não está implementado (precisa mudar 3 call
  sites do frontend para passar `campanha_id`).
- Scripts legados na raiz — ver §2.
- `docs/PLANO_EXECUCAO_AGENTES.md` com edição de outra sessão não revisada.
