# DIVISÃO DE TRABALHO ENTRE AGENTES — Radar Eleitoral

> Complemento operacional do `docs/PLANO_EXECUCAO_AGENTES.md`. Define QUEM executa
> cada tarefa (Claude Code, Antigravity, Codex), em que ordem, e as regras de
> convivência para não haver conflito. Orquestração e review: Claude Code.

## 1. Perfil e papel de cada agente

| Agente | Pontos fortes | Papel no projeto |
|---|---|---|
| **Claude Code** | MCP do Supabase (migrations, deploy de edge functions, SQL direto), git/PR, refactors multi-arquivo, raciocínio de segurança | **Orquestrador + banco + arquitetura crítica.** Tudo que toca migration, RLS, credencial, deploy e o Diretor IA. Faz o code review e o merge de TODOS os PRs. |
| **Antigravity** (Gemini) | Iteração visual com preview no navegador, UI/UX, ajuste fino de telas | **Frontend.** Telas, mapa Leaflet, dashboards. Nunca toca em `supabase/migrations` nem em edge functions. |
| **Codex** | Módulos isolados bem especificados, código puro com testes, scripts | **Módulos e pipelines.** Funções puras com testes unitários, scripts Python, edge functions novas e isoladas (a partir de spec pronta). |

## 2. Regras de convivência (obrigatórias)

1. **Um arquivo, um dono por onda.** Nunca dois agentes na mesma rota/arquivo na mesma onda. `app/src/routes/mapa/index.tsx` é do Antigravity durante T1.2; ninguém mais mexe.
2. **Migrations são território do Claude Code.** Antigravity e Codex podem PROPOR SQL no PR (arquivo em `docs/sql-propostas/`), mas quem numera (047+), aplica e versiona é o Claude Code. Evita colisão de numeração e RLS mal feito.
3. **Uma branch por tarefa:** `t<numero>-<slug>` (ex.: `t1.2-mapa-camadas-v1`). PR pequeno, uma tarefa por PR.
4. **Todo PR passa pelo Claude Code antes do merge** (checklist: princípios P1-P6 do plano, tsc limpo, evidência de execução real).
5. **Nenhum agente inventa dado.** Se a tarefa depende de dado que não existe no banco, o agente PARA e reporta — não cria mock (princípio P2).
6. **Credencial:** qualquer agente que encontrar chave/senha em código PARA e reporta. Nunca commitar `.env`.

## 3. Ondas de execução

### ONDA 0 — Fundação (bloqueia tudo; 1 dia)
| Tarefa | Dono | Nota |
|---|---|---|
| T0.1 Rotacionar senha Postgres | **THEO** | Supabase → Settings → Database → Reset password → colar em `app/scripts/data/.env` |
| (F2 antecipada) Criar token Meta Ad Library | **THEO** | developers.facebook.com — verificação de identidade demora dias, iniciar já |
| T0.2 Limpar scripts legados da raiz | Claude Code | |
| T0.3 Aplicar migrations 045 + 046 | Claude Code | Checar `status_cargo='validado'` antes |
| T0.4 Deploy `calcular-scores-v1` + teste real | Claude Code | |
| T0.5 Commit + PR fase 0 | Claude Code | |

### ONDA 1 — Motor visível + módulos puros (paralela; 2-4 dias)
| Tarefa | Dono | Depende de |
|---|---|---|
| T1.1 Backtest v1 (RJ/SP/MG) → `docs/BACKTEST_V1_RESULTS.md` | Claude Code | T0.3 |
| T1.4 Diretor IA territorial (pipeline completo) | Claude Code | T0.4 |
| T1.2 Camadas do motor v1 no mapa tático | Antigravity | T0.4 (snapshots no banco) |
| T1.3 Comparador v0×v1 na War Room | Antigravity | T0.4 |
| T2.3 Simulador CVP (`app/src/lib/cvp.ts` + testes + rota simulador) | Codex | T0.4 |
| T2.5 `sync_trends.py` (Google Trends → tabela) | Codex | nada (propõe SQL da tabela) |

### ONDA 2 — Tráfego pago + ingestão (paralela; 3-5 dias)
| Tarefa | Dono | Depende de |
|---|---|---|
| T2.1 Coletor Meta Ad Library (edge function + spec de tabela) | Codex | token do Theo |
| T2.2 Tela "Radar de Gastos" (rota concorrencia) | Antigravity | T2.1 com dados |
| T1.5 Dimensão temática do IAT (SQL + calcular-scores-v1) | Claude Code | T3.3 parcial |
| T3.3 Edge function `sync-news` agendada + dedup pgvector | Claude Code | T0.3 |
| T2.4 Gerador de brief de mídia (estender gerar-estrategia-midia) | Claude Code | T1.1 aprovado |

### ONDA 3 — Rua e mensagem (paralela; 3-4 dias)
| Tarefa | Dono | Depende de |
|---|---|---|
| T3.1a Edge function `gerar-roteiro-rua` (PostGIS + seleção determinística) | Claude Code | F1 |
| T3.1b UI do Planejador de Rua (rota execucao, mapa com rota, print CSS) | Antigravity | T3.1a |
| T3.2 Narrativa por território com marcação FATO/ESTIMATIVA/HIPÓTESE | Codex | F1 |
| T4.1 Painel "Fontes Conectadas" | Antigravity | T1.4 (coverage service) |

### ONDA 4 — Escala
| Tarefa | Dono |
|---|---|
| T4.2 Importação nacional (24 UFs, uma a uma, golden queries como gate) | Codex (roda script) com supervisão Claude Code |
| T4.3 Conexão de contas reais Meta/Instagram (OAuth, premium) | Claude Code (segurança de token) + Antigravity (UI) |

## 4. Prompts de kickoff (colar em cada ferramenta)

### Antigravity — T1.2 (exemplo; adaptar o ID para as demais)
```
Leia docs/PLANO_EXECUCAO_AGENTES.md (princípios P1-P6 e a tarefa T1.2) e
docs/DIVISAO_AGENTES.md (regras de convivência). Execute APENAS a T1.2:
camadas do Motor v1 no mapa tático (app/src/routes/mapa/index.tsx, extraindo
componentes novos para app/src/components/mapa/). Dados: score_snapshots do
modelo territorial_v1 (componentes_json tem lat/lon). Estado vazio honesto:
sem snapshot → CTA para calcular, nunca dado fake. Não toque em
supabase/migrations nem em edge functions. Branch t1.2-mapa-camadas-v1.
Ao terminar: tsc limpo, screenshot do mapa com dados reais, abrir PR e parar.
```

### Codex — T2.3 (exemplo)
```
Leia docs/PLANO_EXECUCAO_AGENTES.md (princípios P1-P6 e a tarefa T2.3) e
docs/DIVISAO_AGENTES.md. Execute APENAS a T2.3: módulo app/src/lib/cvp.ts
(função pura, sem I/O) implementando o CVP da docs/MODEL_V1_SPEC.md §CVP com
3 cenários e parâmetros em constante CVP_PARAMS_HIPOTESE documentada como
hipótese; testes unitários dos 3 cenários; integração na rota
app/src/routes/simulador/index.tsx lendo score_snapshots para a alocação
default por município. Não toque em migrations nem edge functions.
Branch t2.3-simulador-cvp. Ao terminar: testes verdes, tsc limpo, PR e parar.
```

### Claude Code — kickoff de onda
```
Leia docs/PLANO_EXECUCAO_AGENTES.md e docs/DIVISAO_AGENTES.md. Você é o
orquestrador. Execute as tarefas da onda atual atribuídas a "Claude Code" na
ordem de dependência, revise os PRs abertos por Antigravity e Codex contra os
princípios P1-P6 antes de mergear, e atualize o status das tarefas no final
do PLANO_EXECUCAO_AGENTES.md (marcar ✅ com data e evidência).
```

## 5. Sincronização diária (ritual de 5 min do Theo)

1. Abrir os PRs pendentes → pedir review ao Claude Code ("revise os PRs abertos contra o plano").
2. Conferir no plano quais tarefas da onda estão ✅.
3. Liberar a onda seguinte quando os bloqueadores dela estiverem mergeados.
4. Qualquer conflito entre agentes → quem resolve é o Claude Code (rebase, não merge manual).
