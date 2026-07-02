# INSTRUÇÕES ANTIGRAVITY — Ciclo A (Execução)

**Divisão de trabalho.** Claude (arquiteto) entregou: auditoria, migrations, harness de backtest e specs. **Você (Antigravity) executa** o que precisa de credenciais de service-role, ETL e dados reais. Não invente números. Não aplique nada em produção sem o Theo aprovar o SQL.

---

## TAREFA 1 — Carregar SP 2022 (PRÉ-REQUISITO do backtest)
Sem isso o backtest tem vazamento de alvo e é inválido (ver `BACKTEST_PLAN.md` §1).

Carregar para `tse_votacao_secao` (partição 2022), `tse_perfil_eleitorado`, `tse_locais_votacao`:
- Votação por seção — **Deputado Federal SP 2022** (e demais cargos se viável).
- Perfil do eleitorado SP 2022.
- Locais de votação SP 2022 (com coordenadas quando houver).
Fonte: dadosabertos.tse.jus.br. Reaproveitar o padrão de `app/scripts/etl_mg_2024.py`.
Registrar a carga em `etl_runs` (quando a Fase 16 existir; por ora, log em arquivo).

**Saída esperada:** confirmar `SELECT COUNT(*) FROM tse_votacao_secao WHERE sg_uf='SP' AND ano_eleicao=2022;` > 0.

## TAREFA 2 — Aplicar migrations 031, 032, 033 (staging → prod)
Ordem: 031 → 032 → 033. **Apresentar o SQL ao Theo antes de prod** (regra 11).
- 031: versionamento (`modelos_score`, `score_execucoes`, `score_snapshots`, `score_evidencias`).
- 032: tabelas de backtest.
- 033: congela v0, rotula scores como `territorial_v0`, marca recomendações da 030 como `origem='manual'`.
Nenhuma é destrutiva. 033 não altera valores de score — só etiqueta. Validar com os `SELECT` de verificação no fim de cada arquivo.

## TAREFA 3 — Definir o alvo do backtest
- `share_bloco`: já implementado no script.
- `candidato_real` (recomendado complementar): extrair de `tse_candidatos`/`tse_votacao_secao` um(a) candidato(a) real a **Dep. Federal SP 2024** de partido do bloco de afinidade, com votação distribuída. Anotar `nr_candidato`.

## TAREFA 4 — Rodar o backtest
```bash
cd app/scripts/backtest
export RADAR_DB_URL="postgresql://postgres:<SENHA>@db.oshiovjmopuyrxzborli.supabase.co:5432/postgres"
pip install --break-system-packages psycopg2-binary numpy scipy pandas
# dry-run primeiro:
python run_backtest.py --uf SP --ano-alvo 2024 --ano-treino 2022 --alvo share_bloco
# se ok, persistir:
python run_backtest.py --uf SP --ano-alvo 2024 --ano-treino 2022 --alvo share_bloco --persistir
```
O script **recusa rodar** se SP 2022 não estiver carregado (proteção anti-leakage). Não burlar.
**Nunca commitar `RADAR_DB_URL` nem a senha.**

## TAREFA 5 — Preencher `docs/BACKTEST_V0_RESULTS.md`
Copiar os números reais da execução para o template. Preencher seções 1–7, incluindo:
- a tabela de ganho do v0 sobre baselines (a métrica que decide tudo);
- os 10 municípios com maior erro de posição + hipótese;
- o veredito (`APROVADO` / `COM RESSALVAS` / `REPROVADO`).

## TAREFA 6 — Reportar ao Theo (não iniciar Ciclo B)
Entregar: arquivos/migrations/tabelas criados, métricas, onde o v0 erra, limitações, e recomendação objetiva sobre a viabilidade do v1.

---

### O que NÃO fazer
- Não rodar backtest sem SP 2022 (vazamento).
- Não reportar resultado in-sample como acurácia.
- Não aplicar migrations direto em prod sem aprovação do SQL.
- Não apagar scores nem recomendações manuais.
- Não expor `RADAR_DB_URL` / senha / service key.
- Não ativar `territorial_v1` (ainda não existe).
