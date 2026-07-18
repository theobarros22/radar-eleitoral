# PLANO DE EXECUÇÃO DEFINITIVO — 17/07/2026 (noite)

Consolida TODOS os problemas abertos verificados ao vivo nesta sessão, com solução definitiva, executor e ordem. Regra: cada entrega validada com evidência por outro agente (CLAUDE.md, coordenação multi-agente).

## Diagnóstico consolidado (tudo verificado, nada de checkpoint velho)

| # | Problema | Gravidade | Causa raiz confirmada |
|---|----------|-----------|----------------------|
| P0-1 | `calcular-scores` não roda pra RJ — retorna `ok:true, zonas_calculadas:0` | P0 | `fn_zonas_com_votacao` sem pré-agregação (JOIN + subquery correlacionada em 10,2M linhas, timeout >25s) + edge function ignora `error` da RPC (mesma classe do bug morto nas outras 11 functions) |
| P0-2 | Scores do Beny congelados em 13/07, motor antigo (`v0_det_rj_2022`), pré-reimport | P0 | Consequência direta do P0-1 — sem correção, NENHUMA campanha RJ atualiza scores |
| P1-1 | `varrer-noticias` resolve município errado (Maricá em vez de Niterói) | P1 | `municipios_correspondencia` com RLS ativo e ZERO policies — bloqueia leitura autenticada pra todo mundo, fallback "Maricá" dispara sempre |
| P1-2 | `varrer-noticias` duplica notícias a cada execução | P1 | INSERT sem dedup (15 registros, com repetidos, em 2 execuções) — sem unique index em (campanha_id, url_fonte) |
| P1-3 | `site_url`/`webauthn` em `http://localhost:3000` | P1 | Config Auth nunca atualizada pós-deploy — pode quebrar link de confirmação/recovery e passkey em produção |
| P2-1 | Erro console `useSocioeconomico: "Município IBGE não encontrado"` | P2 | Não investigado — painel socioeconômico com badge "AGUARDANDO DADOS (CODEX)" |
| P2-2 | `LiveClock` re-renderiza árvore React a cada 100ms-1s | P2 | Diagnóstico do Antigravity, correto — setInterval com setState |
| P2-3 | ETL sem auditoria: `importar_carga_pesada.py` não grava `etl_runs`/`etl_run_id` | P2 | Constatado hoje: impossível datar o reimport pelo banco |
| P3-1 | Extensões postgis/pg_net/vector no schema `public` | P3 | Cosmético, advisor reclama |
| P3-2 | `dim_vagas_eletivas` sem cargo 8 (DF) | P3 | Só importa se houver campanha no DF |

## Solução definitiva e executores

### FRENTE CLAUDE (banco/segurança/functions — REQUER "EXECUTA" DO THEO, regra 2)

**M-058 `resumo_zonas_votacao_uf_cargo`** (P0-1): tabela pré-agregada de votos por zona/candidato/partido/espectro (mesmo padrão das migrations 053/054 que levaram fn_viabilidade de 18s→20ms). Reescrever `fn_zonas_com_votacao` pra ler da pré-agregação. Meta: <500ms.
**M-059 policy `municipios_correspondencia`** (P1-1): `CREATE POLICY sel_authenticated ON municipios_correspondencia FOR SELECT TO authenticated USING (true)` — tabela de correspondência de códigos, sem dado sensível.
**M-060 unique index dedup** (P1-2): `CREATE UNIQUE INDEX ... ON inteligencia_territorial (campanha_id, url_fonte) WHERE ativo` + trocar INSERT por UPSERT no `varrer-noticias`.
**Edge functions** (P0-1): `calcular-scores` — trocar `const {data} = rpc(...)` por checagem de `error` via `_shared/db.ts` (`mustData`), redeploy. `varrer-noticias` — upsert em vez de insert, redeploy.
**Sequência de validação pós-fix**: rodar `varrer-noticias` (deve voltar Niterói), rodar `calcular-scores` (deve voltar 92+ zonas, modelo `territorial_v0`), comparar scores novos vs. 13/07, rodar advisors (regra 4), registrar em HANDOFF.

### FRENTE CODEX (dispatch direto por Claude via codex exec, revisão obrigatória)

**C-1** (P2-3): adicionar logging de `etl_runs` + `etl_run_id` no `importar_carga_pesada.py` (não roda import nenhum, só corrige o script pro futuro).
**C-2** (P3-1): `ALTER EXTENSION ... SET SCHEMA extensions` — SÓ DEPOIS das migrations M-058/059/060 do Claude (evitar DDL concorrente).
**C-3** (P3-2): cargo 8 DF em `dim_vagas_eletivas`, validado contra fonte oficial.
**C-4** (P1-3, condicionado à confirmação do Theo): PATCH via Management API de `site_url` → `https://radareleitoral.ia.br` e webauthn rp_id/origins. Mudança de config de conta — precisa de aprovação explícita do Theo com o valor exato.

### FRENTE ANTIGRAVITY (via chat, já em andamento)

**A-1** (P2-2): refatorar `LiveClock` pra `useRef`+`innerText` (plano dele, já aprovado por Claude).
**A-2** (P2-1): investigar `useSocioeconomico` — de onde vem o "Município IBGE não encontrado", se é dado faltante (esperando Codex) ou lookup errado.
**A-3**: validação visual final pós-recálculo de scores (números novos nas telas de território) — só depois da frente Claude terminar.

### FRENTE THEO (decisões que não são técnicas)

**T-1**: Confirmar valor de `site_url` (`https://radareleitoral.ia.br`?) pra liberar C-4.
**T-2**: CAPTCHA liga ou não (recomendação Claude: ligar Turnstile antes do launch, campo já existe na config).
**T-3**: `RESEND_API_KEY` (e-mail de trial continua mudo sem isso).
**T-4**: Campanha Natthalia — apagar de vez ou manter arquivada.

## Ordem de execução

1. Claude: M-058 → M-059 → M-060 → redeploy 2 functions → validação ponta a ponta → advisors.
2. Codex (paralelo ao passo 1, sem DDL): C-1. Depois do passo 1: C-2, C-3.
3. Antigravity (paralelo): A-1, A-2. Depois do passo 1: A-3.
4. Theo: T-1 a T-4 quando quiser — C-4 destrava com T-1.

## Critério de "pronto"

- `calcular-scores` retorna >0 zonas com `territorial_v0` e scores do Beny com `calculado_em` de hoje.
- `varrer-noticias` salva notícias de NITERÓI sem duplicar em execução repetida.
- Advisors sem ERROR novo.
- Telas de território mostrando dado recalculado (validação Antigravity).
