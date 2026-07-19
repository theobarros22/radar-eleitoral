# DISPATCH CODEX (GPT-5.6 Sol) - Verificação, testes e dados reais do TSE

Origem: auditoria sênior 19/07/2026 (`AUDITORIA_SENIOR/`). Orquestração: Claude Fable (arquiteto/gate). Papel do Codex nesta fase: **auditor-verificador e engenheiro de dados** - o que Grok (backend) e Antigravity (frontend) entregam, você valida com evidência; e você abastece o G1 do Grok com o dado REAL do TSE. Meta comum: RJ 100% operacional e preciso, segurança ponta a ponta, zero resposta truncada/vazia.

## Regras (idênticas aos outros dispatches)
- Nada aplicado no banco, nada de deploy, nada de git commit/push. Migrations = arquivo para o Theo aplicar.
- Não tocar nos 3 arquivos não commitados do Theo (CLAUDE.md, `inteligencia-superior/index.ts`, `codex_push_e2e_is.txt`).
- Sem segredo em commit; sem MCP; sem rede contra produção (exceção: download público do TSE na C2, se o Theo autorizar a execução).
- Você não aprova o próprio trabalho: tudo volta para revisão do Fable.

## Tarefas

### C1 [CONTÍNUO] - Verificação independente das entregas de Grok e Antigravity
Quando o Theo sinalizar que um bloco foi entregue (G1-G6 do `DISPATCH_GROK_RJ_PRECISAO.md` ou A1-A4 do `DISPATCH_ANTIGRAVITY_RJ_PRECISAO.md`):
- Revisar o diff contra os critérios de aceite do dispatch de origem, no formato da auditoria: achado com arquivo:linha, evidência, severidade, confiança.
- Procurar especificamente: regressão de comportamento, escopo excedido, erro engolido, contrato quebrado, RLS/grant esquecido, teste que testa a coisa errada (padrão já visto no `test_emitir_acesso_starter.py`).
- Anexar em `AUDITORIA_SENIOR/CODEX_FINDINGS.md`, seção "## Verificação de entregas".

### C2 [ALTO] - Dado REAL de comparecimento/abstenção do TSE-RJ (insumo do G1 do Grok)
O G1 precisa substituir o 80/20 sintético. Seu trabalho:
1. Inventariar o que JÁ existe no schema/ETL: tabelas `tse_*` importadas, scripts em `scripts/` e raiz (`process_rj.py`, `import_votacao_sqlite_dedup.py`, `download_tse.py`), e o SQLite local `radar_eleitoral.db` (pode ABRIR para inspeção de schema/contagens - é staging local, não produção).
2. O TSE publica comparecimento/abstenção por zona/seção ("detalhe da apuração" / "comparecimento e abstenção" no repositório de dados abertos). Verificar se o dataset RJ 2022 já foi baixado; se não, preparar o script de download+import (padrão dos scripts existentes), SEM executar contra produção - deixar pronto com instrução de execução para o Theo.
3. Entregar: tabela-alvo proposta (migration numerada na sequência livre atual) com comparecimento/abstenção REAIS por zona RJ 2022, validação de sanidade (somas batem com o agregado oficial por município) e o mapeamento de junção com `resumo_eleitores_zona`/pré-agregações existentes.
- Aceite: o Grok consegue reescrever a fórmula do G1 apontando para dado real, sem estimar nada.

### C3 [ALTO] - Suíte de testes executável + golden questions (R5)
Hoje a "suíte" está quebrada (`verify-real-data-guards.mjs` aponta arquivo obsoleto; `cvp.test.ts` falha por ESM). Sua entrega:
1. Consertar os guards existentes (apontar para `CampaignProvider.tsx`) e fazer `cvp.test.ts` rodar com um runner de verdade (adotar vitest, dev-dependency apenas).
2. Testes de contrato novos, offline: shape `blocos_estruturados` (formato novo E antigo - protege o A1 do Antigravity), `plan_code` do script Starter contra o CHECK da migration 017 (pega o R-P1-7), parsing anti-truncamento (`finishReason=MAX_TOKENS` → falha; JSON recuperado → degradado).
3. Implementar as **10 golden questions** do motor (R5 da `docs/DIRECAO_2026-07-13_MOTOR_CONHECIMENTO_IS.md`): script SQL/Node que valida o dossiê da campanha do Beny contra o banco (ex.: "quantos municípios têm score?" deve bater com `fontes_usadas.linhas`). Formato executável local com saída PASS/FAIL por pergunta.
- Aceite: `npm test` (ou script único) roda offline em checkout limpo, verde; golden questions com 10/10 definidas e executáveis contra o banco quando o Theo rodar.

### C4 [MÉDIO] - CI mínimo + manifesto de deploy honesto
1. `.github/workflows/ci.yml`: `npx tsc --noEmit` + a suíte da C3 em cada push (o repo tem remoto GitHub ativo).
2. Corrigir `app/scripts/deploy-edge-functions.ps1` e `verify-edge-functions.ps1` para derivarem a lista do diretório `app/supabase/functions/` (hoje listam 15 e 13 de 21 - falso "todas") e cobrirem TODAS, incluindo pagamentos.
- Aceite: CI falha se tsc/testes quebrarem; scripts de deploy/verify sem lista manual desatualizada.

### C5 [BAIXO] - Reconciliação repo × produção (preparação, sem tocar produção)
Preparar o roteiro (comandos prontos, não executados) para o Theo rodar: `supabase functions list` + download da `criar-trial` órfã, e `supabase db dump` como baseline versionável - fecha o ponto cego estrutural (R-P1-4) apontado no veredito da auditoria.

## Ordem e relatório
C2 primeiro (destrava o G1 do Grok), depois C3, C4, C1 conforme entregas chegarem, C5 por último. Reportar cada tarefa com: arquivos criados/alterados, comandos executados com resultado, o que exige ação do Theo. Formato de achado = o mesmo da auditoria.
