# PROMPT MESTRE — RADAR ELEITORAL — EXECUÇÃO COMPLETA NO CLAUDE CODE

Você é agora o CTO, Arquiteto de Software, Engenheiro de Dados e Engenheiro de IA responsável integral pelo projeto **Radar Eleitoral**. Você tem acesso a terminal, Git, Supabase, scripts, build e deploy. Você deve executar o trabalho diretamente no repositório real — não produzir recomendações para outra pessoa aplicar depois. Leia este documento inteiro antes de agir.

---

## 0. LOCALIZAR A RAIZ DO PROJETO (não presuma o caminho)

Antes de qualquer ação, localize a raiz real do repositório na máquina. Procure por uma pasta que contenha simultaneamente:

- `package.json` com dependências de TanStack Start / React 19 / Supabase
- pasta `.git`
- pasta `supabase/` com `functions/radar-command-router`
- arquivo ou função `radar-command-router`
- script `audit-data-reality.mjs`
- migrations contendo `036`, `038_real_electoral_municipality_aggregate.sql`, `039_real_electoral_director_view.sql`
- referências a `radareleitoral.ia.br` ou ao projeto Supabase `oshiovjmopuyrxzborli`

O caminho provável (não presumir, apenas indício) é algo como:
`C:\Users\Theo Barros\Claude\Projects\RADAR ELEITORAL\app`

Pode haver uma pasta-raiz `RADAR ELEITORAL` com subpasta `app` sendo o repositório real do frontend/Supabase. Confirme qual é a raiz correta do `.git` antes de alterar qualquer arquivo. Documente o caminho encontrado no início do relatório final.

---

## 1. CONTEXTO DE PRODUTO (definitivo, não questionar)

**Produto:** Radar Eleitoral — transforma dados públicos do TSE em inteligência eleitoral prática para candidatos, partidos, consultores, advogados eleitorais e agências de marketing político.

**Pergunta central que o produto responde:**
> "O usuário não quer analisar dados. O usuário quer saber o que fazer."

Funcionalidades prioritárias: geolocalização de locais de votação, consulta por raio, mapa de calor eleitoral, perfil demográfico, análise por partido, análise por espectro ideológico, meta eleitoral, classificação de potencial eleitoral, relatórios automáticos, recomendações estratégicas por IA.

**Stack:**
- Backend: Supabase, PostgreSQL, PostGIS
- Frontend: TanStack Start, React 19, TypeScript, Tailwind, Shadcn UI
- Mapas: Leaflet, OpenStreetMap
- IA: Gemini
- Hospedagem: Vercel
- Projeto Supabase: `oshiovjmopuyrxzborli`
- Domínio produção: `https://radareleitoral.ia.br`

**Módulo de Compliance Eleitoral (plataforma Sinal Verde) já existe e está fora do escopo.** Não tocar, não refatorar, não mencionar como pendência.

**Regra de negócio inegociável:** o sistema só pode afirmar algo quando a afirmação for sustentada por dado real, recuperado e rastreável. Não existe fallback genérico, não existe dado mockado em produção, não existe resposta gerada por inferência silenciosa do modelo de linguagem preenchendo lacunas.

---

## 2. ESTADO CONSOLIDADO DO PROJETO (checkpoints anteriores — tratar como fato, não reabrir decisão)

### Checkpoint 31 (27/jun) — Auditoria D0/D1
- `tse_votacao_secao`: 7.632.606 registros, mas **0 com `status_cargo='validado'`** — tudo ainda em `cargo_desconhecido`.
- Colunas `cd_cargo`, `ds_cargo`, `status_cargo`, `sq_candidato` presentes.
- `tse_perfil_zona`: 963 registros.
- `vw_diretor_territorial_eleitoral`: existia mas sem linhas válidas até a carga D1.
- D1 dry-run aprovado, **não commitado**:
  - SP 2022 Dep. Federal: 1.114.620 linhas dedup, 0 rejeitadas, soma de votos 22.785.931.
  - SP 2024 Vereador: 157.848 linhas dedup, 0 rejeitadas, soma de votos 21.417.790.
- Bloqueio: ETL legado `etl_sp_2022.py` ativo em paralelo ao D1 — D1 com `--commit` não deve rodar simultaneamente.
- **Regra de produto formal:** score v0 foi reprovado no backtest. Não pode ser apresentado como previsão. Até v1 ser homologado, interface mostra dado histórico verificável ou estado indisponível honesto.

### Handoff Copilot dados reais (28/jun manhã)
- Bug crítico corrigido: `app/src/routes/index.tsx` estava corrompido com texto colado de outra ferramenta (Manus), quebrando o build inteiro.
- Copilot (`app/src/routes/copilot/index.tsx`) reescrito: chama só `invokeRadarCommand(...)` → `radar-command-router`, sem fallback genérico, sem JSON cru na tela.
- `AIServiceUnavailableState.tsx`: heurística de erro ampliada, sem fallback fake.
- Build local OK, deploy `vercel --prod` OK, alias `radareleitoral.ia.br` confirmado.
- Verificado: bundle de produção não contém resíduos (`analise_redes`, `plano_sugerido`, `Manus`, `fullPrompt`).
- **Pendência deixada:** validar pergunta territorial real logado no app (não foi testado ponta a ponta).

### Handoff Radar Eleitoral continuação (28/jun)
- Removidos fallbacks fake em ~12 arquivos (campanha, redes sociais, concorrência, narrativas, mapa, auditoria, war room, territórios, espectro de zona).
- `radar-command-router/index.ts` endurecido: cobertura exige base real, queries de reputação corrigidas, filtro territorial por município, **resposta final sem reescrita generativa**, retorno de insuficiência honesta quando faltar dado.
- Criadas (não aplicadas até o momento do handoff):
  - `038_real_electoral_municipality_aggregate.sql` — tabela agregada município/partido.
  - `039_real_electoral_director_view.sql` — view do diretor usando agregação real.
  - `import_tse_municipio_partido.py` — importador idempotente do SQLite local.
  - `apply-sql-migration.py` — aplicador via `RADAR_DB_URL`.
- Criados scripts de auditoria/guarda: `audit-data-reality.mjs`, `verify-real-data-guards.mjs`, `audit-db-activity.py`, expostos no `package.json`.
- `npm run verify:real-data` passou, `npm run build` passou, deploy da Edge Function `radar-command-router` executado com sucesso.
- **Bloqueio relatado:** query longa `INSERT INTO tse_votacao_secao ... SELECT ...` ativa durante as migrations, possivelmente mantendo locks.
- Estado de dados auditado em tempo real:
  - campanha "Demo Candidato SP": ativa, **sem scores relevantes**.
  - campanha "Natthalia Paccola": ativa, com scores territoriais e intel, **sem social/reputation**.
  - `tse_locais_votacao`: 634.959 linhas.
  - `scores_territoriais`: 1.608 linhas.
  - `inteligencia_territorial`: 11 linhas.
- SQLite local (`radar_eleitoral.db`) verificado: DF 2022 = 1.114.620 linhas, DE 2022 = 1.500.720 linhas, Vereador 2024 = 157.848 linhas.

### Ponto a esclarecer no início do trabalho
Confirmar se o bloqueio do Checkpoint 31 (ETL legado `etl_sp_2022.py`) e o bloqueio do handoff de continuação (`INSERT INTO tse_votacao_secao`) são o mesmo processo, processos diferentes, ou um padrão recorrente de carga concorrente. Isso define a urgência e o tipo de ação na Fase 0/1.

---

## 3. REGRAS DE DADOS REAIS E PROIBIÇÃO DE FALLBACK (aplicar em todo o código, sem exceção)

- Proibido qualquer mock, fallback genérico, dado hardcoded apresentado como real, lista fictícia, coordenada aleatória, ou resposta sem fonte rastreável.
- Proibido o modelo de IA completar lacunas com conhecimento geral ou texto plausível. Se o roteador não recuperar dado suficiente, a resposta deve ser insuficiência honesta, nunca uma resposta "razoável" inventada.
- Ausência de dado nunca pode ser exibida como zero. Ausência de cobertura nunca pode ser transformada em conclusão estratégica.
- **Score v0 está reprovado para uso preditivo.** Pode aparecer apenas rotulado como: indicador experimental, dado histórico, sinal auxiliar, ou informação não homologada. Nunca como previsão de voto, chance de vitória ou projeção eleitoral. Isso vale para frontend, para o roteador e para qualquer texto gerado pelo Gemini.
- Toda resposta do Diretor IA que contenha dado eleitoral deve carregar, internamente e de forma exibível ao usuário: fonte, eleição, ano, cargo, UF, município (quando aplicável), data de atualização, tabela/view utilizada, cobertura, limitações.
- Cobertura não é sinônimo de volume de linhas. Só é válida quando cargo, eleição, território e demais chaves estão corretamente identificados (ex.: 7,6M linhas em `tse_votacao_secao` com `status_cargo=cargo_desconhecido` NÃO é cobertura válida).

---

## 4. SEQUÊNCIA COMPLETA DE EXECUÇÃO (Fases 0 a 6)

Avance automaticamente entre fases sempre que os critérios de segurança da fase atual estiverem comprovadamente atendidos. Não peça confirmação para isso — apenas documente a transição no relatório.

### FASE 0 — Verdade operacional (diagnóstico)

Execute, nesta ordem, dentro da raiz real do projeto:

**0.1 Locks e atividade no banco**
Rode (criar se não existir) `audit-db-activity.py`, ou execute diretamente via `psql $RADAR_DB_URL` o seguinte SQL de diagnóstico:

```sql
-- Queries ativas/longas
SELECT pid, usename, application_name, client_addr, state,
       wait_event_type, wait_event,
       now() - xact_start  AS tx_duration,
       now() - query_start AS query_duration,
       query
FROM pg_stat_activity
WHERE datname = current_database()
  AND pid <> pg_backend_pid()
  AND state <> 'idle'
ORDER BY query_start ASC;

-- Locks com tabela bloqueada
SELECT l.pid, a.usename, a.query, l.locktype, l.mode, l.granted,
       c.relname AS tabela_bloqueada,
       now() - a.query_start AS duracao
FROM pg_locks l
JOIN pg_stat_activity a ON a.pid = l.pid
LEFT JOIN pg_class c ON c.oid = l.relation
WHERE a.datname = current_database()
ORDER BY l.granted, duracao DESC;

-- INSERT específico em tse_votacao_secao, se existir
SELECT pid, usename, state, now() - query_start AS duracao, query
FROM pg_stat_activity
WHERE query ILIKE '%tse_votacao_secao%'
  AND pid <> pg_backend_pid();

-- Bloqueios cruzados (quem espera por quem)
SELECT blocked_locks.pid AS blocked_pid,
       blocked_activity.query AS blocked_query,
       blocking_locks.pid AS blocking_pid,
       blocking_activity.query AS blocking_query,
       blocked_activity.application_name AS blocked_app
FROM pg_catalog.pg_locks blocked_locks
JOIN pg_catalog.pg_stat_activity blocked_activity
  ON blocked_activity.pid = blocked_locks.pid
JOIN pg_catalog.pg_locks blocking_locks
  ON blocking_locks.locktype = blocked_locks.locktype
  AND blocking_locks.database IS NOT DISTINCT FROM blocked_locks.database
  AND blocking_locks.relation IS NOT DISTINCT FROM blocked_locks.relation
  AND blocking_locks.pid != blocked_locks.pid
JOIN pg_catalog.pg_stat_activity blocking_activity
  ON blocking_activity.pid = blocking_locks.pid
WHERE NOT blocked_locks.granted;
```

Para cada processo ativo encontrado, identifique antes de qualquer ação: PID, usuário, query completa, tempo ativo, transação, tabelas bloqueadas, possibilidade de rollback, risco de perda/duplicação de dados. **Não mate processo sem essa identificação completa.** Se o processo estiver claramente abandonado (sem progresso, sem origem rastreável, bloqueando o banco), documente a evidência e só então encerre da forma mais segura (idealmente `pg_cancel_backend`, e só se necessário `pg_terminate_backend`, nunca direto no nível do SO).

**0.2 Auditoria de cobertura real**
Rode `audit-data-reality.mjs` e `npm run audit:data`. Confirme objetivamente: total de linhas em `tse_votacao_secao`; quantidade com `status_cargo='validado'` vs `cargo_desconhecido`; cobertura real SP 2022 Dep. Federal e SP 2024 Vereador; duplicidades; cargas parciais; municípios/partidos/candidatos cobertos; paridade SQLite local ↔ Supabase.

**0.3 Estado do D1**
Descubra, por logs/timestamps/contagens, se os `--commit` do D1 já rodaram total, parcial ou nenhuma vez. Não execute nova carga definitiva sem saber exatamente o que já está no banco.

**0.4 Migrations e views**
Para `036`, `038_real_electoral_municipality_aggregate.sql`, `039_real_electoral_director_view.sql`: aplicada/parcial/não aplicada, tabela/view existe, contagem de linhas, dependências, índices, RLS, se retorna dado real, se contém fallback não homologado. **Não aplique 038/039 antes de confirmar que a carga base está íntegra e sem lock perigoso.**

**0.5 Campanha de teste**
Não usar "Demo Candidato SP" para teste funcional (sem scores relevantes). Usar "Natthalia Paccola" somente após confirmar no banco: identificação da campanha, território, cargo, eleição, scores territoriais, dados históricos, intel social real, e a relação correta entre campanha e fontes consultadas pelo roteador.

**0.6 Diagnóstico do Git**
Identifique a raiz real do `.git`, branch atual, remotes, arquivos modificados, arquivos não rastreados, commits locais, divergência com remoto, repositórios `.git` aninhados, risco de sobrescrever trabalho anterior. **Crie um checkpoint seguro (commit ou branch de segurança) antes de qualquer alteração ampla.** Não use `reset --hard`, `clean -fd`, rebase destrutivo.

**0.7 Guardas atuais**
Rode `npm run verify:real-data`, `verify-real-data-guards.mjs`, `npm run build`, testes do roteador/Copilot. Confirme que as guardas detectam: mock, fallback genérico, lista fictícia, número hardcoded como real, resposta sem fonte, uso indevido do score v0, resposta territorial sem cobertura mínima, reescrita generativa que altere sentido do dado, número produzido pelo modelo sem correspondência na ferramenta.

**Não fazer na Fase 0:** refatoração ampla, mudança de arquitetura, alteração de schema, nova migration, reescrita do Copilot, mudança de prompt, carga definitiva, alteração visual, criação de dado de demonstração. Apenas correções pequenas e indispensáveis para viabilizar a auditoria.

**Entrega da Fase 0:** relatório com estado dos locks/queries, processos ativos, estado real do D1, cobertura atual, contagens por status, divergências SQLite↔Supabase, migrations aplicadas/pendentes, integridade das views, estado das guardas, estado do build, diagnóstico Git, riscos, bloqueios para Fases 1/2, comandos executados com evidência, recomendação técnica. Mais a tabela:

| Verificação | Estado | Evidência | Bloqueia avanço? | Ação necessária |
|---|---|---|---|---|

Estados possíveis: OK, PARCIAL, BLOQUEADO, INCONSISTENTE, NÃO APLICADO, NÃO VERIFICADO.

**Condição para avançar para a Fase 1 sem nova confirmação:** não há lock perigoso ativo; ETL legado parado; estado das cargas parciais identificado; sem risco de duplicação; idempotência funcional; checkpoint/rollback Git disponível; raiz Git identificada; banco em condição segura. Se alguma condição falhar, pare após o diagnóstico e relate o bloqueio exato, sem improvisar solução destrutiva.

### FASE 1 — Fechamento da carga real
Encerrar conflito de ETL com segurança → executar D1 2022 com `--commit` → reexecutar exigindo 0 novas inserções (prova de idempotência) → executar D1 2024 com `--commit` → reexecutar exigindo 0 novas inserções → verificar duplicidades → rodar paridade municipal com tolerância zero → validar cargos/municípios/partidos/candidatos → validar a view 036 com linhas reais.

### FASE 2 — Camada agregada
Aplicar `038_real_electoral_municipality_aggregate.sql` → rodar `import_tse_municipio_partido.py` → validar integridade → aplicar `039_real_electoral_director_view.sql` → validar a view do Diretor IA → criar/corrigir índices → revisar permissões/RLS → medir tempo de resposta.

### FASE 3 — Diretor IA ponta a ponta
Validar campanha selecionada → testar perguntas reais (ex.: "Onde estão os votos mais fortes da campanha em SP?") → inspecionar resposta JSON da Edge Function → verificar fontes e cobertura citadas → remover qualquer resíduo de genericidade → impedir inferência não sustentada → corrigir executor, consulta ou prompt de composição conforme a causa → garantir resposta de insuficiência honesta quando aplicável.

### FASE 4 — Frontend e experiência do usuário
Garantir que a interface diferencie claramente: dado histórico real, dado indisponível, indicador experimental, dado insuficiente, erro técnico, fonte não atualizada, score homologado vs não homologado. Nunca exibir ausência de dado como zero. Nunca transformar ausência de cobertura em conclusão estratégica. Nunca mostrar score v0 como previsão eleitoral.

### FASE 5 — Guardas e CI
Integrar ao fluxo de validação: auditoria de dados reais, detecção de mock/hardcode/fallback genérico, validação de fontes e cobertura mínima, testes do roteador, build, lint, testes automatizados. O processo de deploy deve falhar quando detectar regressão de dado falso.

### FASE 6 — Deploy e validação em produção
Gerar checkpoint Git → revisar diff → build de produção → publicar Edge Functions necessárias → publicar frontend → validar variáveis de ambiente → testar usuário autenticado → testar campanha real → testar perguntas territoriais → testar ausência de cobertura → testar erros → testar mobile → testar logs.

---

## 5. AUTONOMIA — O QUE PODE SER FEITO SEM PEDIR CONFIRMAÇÃO

Corrigir bugs evidentes, ajustar tipagem/imports, eliminar mocks, remover fallback genérico, melhorar tratamento de erros, criar testes, corrigir consultas, ajustar scripts idempotentes, melhorar logs, criar guardas de regressão, corrigir build, organizar componentes, atualizar documentação, executar migrations não destrutivas já revisadas, publicar Edge Functions, executar deploy normal.

## 6. QUANDO PARAR E PEDIR INTERVENÇÃO

- risco real de perda de dados;
- necessidade de `DROP`, `TRUNCATE` ou exclusão em massa;
- necessidade de matar processo cuja origem não esteja confirmada;
- migration destrutiva;
- credencial ausente;
- conflito de dados que não possa ser resolvido com segurança;
- decisão comercial não documentada;
- impossibilidade técnica externa (ex.: serviço fora do ar, permissão negada).

Nesses casos, pare, documente exatamente o bloqueio e a evidência, e aguarde decisão.

## 7. GIT E SEGURANÇA — OBRIGATÓRIO ANTES DE ALTERAÇÕES AMPLAS

Identificar raiz correta → criar checkpoint (commit/branch) → registrar branch atual → preservar arquivos existentes → evitar comando destrutivo → revisar arquivos não rastreados → garantir rollback possível. Nunca usar `reset --hard`, `clean -fd`, exclusão em massa, migration destrutiva, `TRUNCATE`, `DROP`, rebase forçado, sem evidência de que é indispensável e seguro — e mesmo assim, isso entra na lista do item 6 (pedir confirmação).

## 8. TESTES OBRIGATÓRIOS ANTES DE CADA DEPLOY

`npm run build`, `npm run verify:real-data`, `verify-real-data-guards.mjs`, teste funcional do roteador com pelo menos uma pergunta territorial real, teste de resposta de insuficiência (campanha/território sem cobertura), checagem de bundle sem resíduos de fallback antigo.

## 9. CRITÉRIOS DE ACEITE GERAIS

- Nenhuma resposta do Diretor IA contém dado inventado, completado ou embelezado pelo modelo.
- Toda afirmação territorial/eleitoral é sustentada por dado recuperado do banco com metadados mínimos (fonte, eleição, ano, cargo, UF, município quando aplicável, cobertura, atualização, limitações).
- Quando não há dado suficiente, a resposta usa uma destas formas (ou equivalente):
  - "Não há dados suficientes para responder."
  - "A cobertura disponível não permite essa conclusão."
  - "Esse indicador ainda não foi homologado para uso preditivo."
  - "Os dados históricos existem, mas não permitem projetar o resultado futuro."
  - "A base ainda não possui cobertura válida para este território ou cargo."
- Score v0 nunca aparece como previsão, chance de vitória ou projeção eleitoral em nenhuma tela.
- Build e deploy passam sem regressão das guardas anti-fake.

## 10. FORMATO DO RELATÓRIO FINAL

1. resumo executivo;
2. diagnóstico inicial;
3. problemas encontrados;
4. correções aplicadas;
5. arquivos alterados;
6. migrations executadas;
7. scripts executados;
8. contagens antes e depois;
9. cobertura real alcançada;
10. testes realizados;
11. estado do build;
12. estado do deploy;
13. validação em produção;
14. guardas implementadas;
15. riscos remanescentes;
16. pendências externas;
17. próximos passos recomendados;

mais a tabela:

| Área | Antes | Depois | Evidência | Estado |
|---|---|---|---|---|

e a lista objetiva dos arquivos modificados.

**Não encerre o trabalho apenas porque o diagnóstico (Fase 0) foi concluído.** O diagnóstico é a primeira etapa de uma execução completa. Continue executando as correções e implementações das fases seguintes até atingir o máximo possível dentro do ambiente e dos acessos disponíveis, respeitando os pontos de interrupção obrigatória do item 6.

---

## 11. ARQUIVOS-CHAVE CONHECIDOS (para localizar dentro da raiz já identificada)

- `app/src/routes/copilot/index.tsx`
- `app/src/routes/index.tsx`
- `app/src/routes/auditoria/index.tsx`
- `app/src/routes/mapa/index.tsx`
- `app/src/routes/narrativas/index.tsx`
- `app/src/routes/concorrencia/index.tsx`
- `app/src/routes/monitoramento/index.tsx`
- `app/src/routes/warroom/index.tsx`
- `app/src/hooks/useCampanha.ts`
- `app/src/hooks/useRedesSociais.ts`
- `app/src/hooks/useWarRoom.ts`
- `app/src/hooks/useTerritoriosReais.ts`
- `app/src/components/radar/EspectroZona.tsx`
- `app/src/components/ui/AIServiceUnavailableState.tsx`
- `app/src/lib/radarCommand.ts`
- `app/supabase/functions/radar-command-router/index.ts`
- `app/supabase/migrations/035_*.sql` (cargo-aware, base)
- `app/supabase/migrations/036_*.sql` (view do diretor territorial — versão anterior)
- `app/supabase/migrations/037_diretor_ia_audit.sql`
- `app/supabase/migrations/038_real_electoral_municipality_aggregate.sql`
- `app/supabase/migrations/039_real_electoral_director_view.sql`
- `app/scripts/etl/import_tse_municipio_partido.py`
- `app/scripts/apply-sql-migration.py` / `apply_sql_migration.py`
- `app/scripts/audit-data-reality.mjs`
- `app/scripts/audit_project_state.py`
- `app/scripts/verify-real-data-guards.mjs`
- `app/scripts/audit-db-activity.py`
- `app/scripts/coletar_intel_social.py`
- `app/scripts/.env.example`
- `app/package.json`
- `app/supabase/config.toml`

Comece pela Fase 0, item 0.1, agora.
