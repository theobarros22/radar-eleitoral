# AUDIT_PLAN - Plano do Analista Sênior

Data: 19/07/2026. Responsáveis: **Sol** = GPT-5.6 Sol via Codex (inspeção técnica, evidências); **Fable** = Claude Fable 5 (análise arquitetural/estratégica, cruzamento, riscos, aprovação). As análises iniciais são independentes e só se cruzam na Etapa 5.

Nota metodológica: este plano define ONDE olhar e O QUE verificar. Nenhuma conclusão está antecipada; pendências listadas no CLAUDE.md do repo entram como HIPÓTESES a confirmar, não como fatos.

## Dimensões, verificações e critérios

### 1. Inventário (Sol)
- Mapear módulos, rotas, edge functions, migrations, scripts, deps, configs. Saída: `SYSTEM_INVENTORY.md`.
- Critério: cada item do inventário aponta caminho real no repo (nada listado "de memória" dos docs).

### 2. Arquitetura (Fable, com evidência de Sol)
- Reconstruir fluxos: onboarding→campanha→dossiê→IS→frontend; scores; notícias; pagamentos; auth/portal.
- Critério: cada fluxo com pontos de entrada/saída nomeados (arquivo/função).

### 3. Regras de negócio (Fable)
- Conformidade com regras do CLAUDE.md e DIRECAO docs (dossiê v1, gates de qualidade, regra "executa" para DDL, aprendizado pós-eleição em pausa).
- Critério: contradições entre docs e código listadas com referência dupla.

### 4. Código (Sol)
- Edge functions: tratamento de erro, validação de input, timeouts, retries, duplicações (`generate-narrative` vs `gerar-narrativa`), código morto.
- Frontend: hooks/lib críticos (`useInteligencia`, `usePlanGate`, `usePlatformAdmin`, `lib/scores.ts`, `parseAiJson.ts`), tipagem, contratos com o backend.
- Rodar (não destrutivo): `npx tsc --noEmit` no app/ se viável; contagem de `any`/`@ts-ignore`; grep de `console.log` em produção.
- Critério: achados com arquivo:linha e comando reproduzível.

### 5. Banco de dados (Sol; leitura estática)
- Migrations: numeração (duplicatas/gaps), idempotência, DDL destrutivo, índices, RLS habilitado por tabela, policies por papel (`anon`/`authenticated`/`service_role`), GRANTs, SECURITY DEFINER (functions e views), search_path.
- Critério: por tabela sensível (campanhas, pagamentos, usage, snapshots, auth events): existe RLS? existem policies? há GRANT largo pra `anon`?

### 6. Segurança (Sol + Fable)
- `verify_jwt=false` em `ativar-acesso` e `payment-webhook`: qual a compensação (assinatura? token próprio? validação de origem)?
- `admin-console` e rotas admin: como se verifica plataforma-admin (server-side ou só front)?
- Segredos: `git log --all -- app/.env app/.env.local app/env.production.radar radar_secrets.py` (histórico), grep de padrões (`sb_secret[_]`, `AIza`, `sk-`, JWT, URLs postgres) em arquivos rastreados e docs.
- Headers CORS nas functions; validação de input nas bordas; rate limiting; LGPD (dados pessoais em tabelas/logs).
- Critério: cada afirmação de segurança com evidência; suspeita sem prova fica marcada como hipótese.

### 7. Integrações (Sol)
- Gemini (`_shared/gemini.ts` fallback; modelos hardcoded remanescentes?), Firecrawl, Asaas (webhook: validação de autenticidade, idempotência), Resend (ausência de `RESEND_API_KEY` - comportamento), pg_net/cron.
- Critério: para cada integração: autenticação, tratamento de falha, retry, custo/limite.

### 8. Desempenho (Sol)
- Queries das functions (N+1, SELECT sem LIMIT), funções SQL pesadas (`fn_zonas_com_votacao` pós-058/061/063), payloads do dossiê (caps de tokens), bundle do frontend (nível inventário).
- Critério: apontar top ofensores com evidência; sem microbenchmark especulativo.

### 9. Testes (Sol)
- Inventariar a "suíte" real (scripts .mjs, cvp.test.ts, py), o que cobre, o que não roda mais; rodar o que for seguro e local (sem rede/banco de produção).
- Critério: lista do que É executável hoje vs quebrado, com resultado real de execução quando rodado.

### 10. Infraestrutura (Sol + Fable)
- Deploy manual (Vercel da raiz; `.vercel/`, `.vercelignore`), config Supabase (`config.toml`), crons (055), ausência de CI, hooks git.
- Critério: mapa de "como o código chega em produção" com lacunas de controle.

### 11. Experiência do usuário (Fable; nível heurístico)
- Coerência das rotas (~35 grupos), redundâncias (admin/adm/master/command), estados de erro do frontend em falha de function.
- Critério: apontar riscos de UX operacionais (operador não-técnico), sem redesenho.

### 12. Documentação (Fable)
- 89 .md na raiz: o que é fonte de verdade vs histórico vs contraditório; CLAUDE.md vs realidade.
- Critério: lista "confiar / não confiar / conflita com X".

### 13. Continuidade (Fable)
- Dependência de 1 pessoa (Theo), conhecimento em checkpoints dispersos, deploy manual, segredos fora do repo (onde?), bus factor.
- Critério: riscos de continuidade nomeados com mitigação proposta.

### 14. Custos (Fable, nível estimativa)
- Chamadas Gemini por dossiê/varredura (caps), Firecrangel/Firecrawl, Supabase (1GB db local é ETL, mas e o banco remoto?), Vercel.
- Critério: onde há custo sem teto ou sem monitor.

### 15. Riscos futuros (Fable)
- Agenda eleitoral 2026 (marcos legais: registro de candidatura ago/2026, prestação de contas), multiusuário/multi-campanha (isolamento), escala RJ→Brasil.
- Critério: riscos com horizonte temporal.

### 16. Transferência de conhecimento (Fable)
- Produzir DECISION_LOG, TECHNICAL_LEGACY, HANDOVER_GUIDE, FINAL_AUDIT_REPORT.
- Critério: um dev novo consegue instalar, rodar, testar e publicar só com o HANDOVER_GUIDE.

## Sequência

1. Sol: inspeção independente (dimensões 1, 4, 5, 6, 7, 8, 9, 10) → 3 relatórios.
2. Fable (em paralelo): dimensões 2, 3, 11, 12, 13, 14, 15 → SENIOR_FINDINGS.md.
3. Cruzamento (Etapa 5) → reauditoria direcionada (Etapa 6, máx 2 rodadas).
4. RISK_REGISTER (Etapa 7) → REMEDIATION_PLAN (Etapa 8).
5. Loop 2 apenas para P0 confirmados (autorização prévia do Theo registrada em 19/07).
6. Transferência de conhecimento + FINAL_AUDIT_REPORT.

## Critérios de parada / escalação

- Achado exigindo ação em produção → parar e apresentar ao Theo.
- 2 rodadas de reauditoria sem evidência conclusiva → marcar "não verificável".
- Qualquer suspeita de segredo exposto no histórico git → P0 imediato, reportar sem colar o valor.
