# FINAL_AUDIT_REPORT - Radar Eleitoral

Data: 19/07/2026. Analista Sênior (gate final): Claude Fable 5. Auditor técnico: GPT-5.6 Sol via Codex. Modo: A (auditoria) + B parcial (só P0, sem aplicar nada no banco).

## 1. Resumo executivo

O Radar Eleitoral é um produto real, com arquitetura pensada (dossiê determinístico, snapshots com hash, quotas por campanha, webhook fail-closed) e um piloto ao vivo (Dep. Beny Balabram). Mas carrega risco crítico de **isolamento entre clientes**: duas RPCs `SECURITY DEFINER` e três views operacionais permitem, no código versionado, que um usuário autenticado leia dados de campanha alheia. Some-se a isso um conjunto de riscos altos em pagamento (idempotência e entrega de chave), integridade de dados (scores com componente sintético rotulado como TSE, mistura de anos), resiliência de IA (fallback obrigatório existe mas está morto em 13 functions) e governança (o repositório NÃO reproduz o schema de produção; correções de segurança vivem só no banco). A ausência total de CI/testes multiplica a probabilidade de todos esses riscos.

A auditoria confirmou 2 P0 e implementou (em arquivo, sem aplicar) as migrations de correção 073/074, revisadas adversarialmente. Nada foi aplicado em produção; nada de deploy; nenhum segredo exposto.

## 2. Nota de maturidade

**Produto/visão: 8/10.** **Engenharia de execução: 4/10.** **Segurança: 4/10** (bons instintos pontuais convivendo com falha cross-tenant crítica). **Operabilidade/continuidade: 3/10** (bus factor 1, deploy manual, drift de schema, sem CI). Média ponderada para a fase (pré-campanha com piloto): **4,5/10 - funcional, mas frágil onde mais importa**.

## 3. Escopo analisado
`app/` completo (frontend, 20+ edge functions, ~76 migrations, `_shared`, scripts), config do repo, docs como contexto. Exclusões: `radar_eleitoral.db` (~1GB), CSVs pesados, worktrees, valores de `.env`. Auditoria estática (sem banco de produção). Detalhe em `AUDIT_SCOPE.md`.

## 4. Inventário do sistema
Em `SYSTEM_INVENTORY.md` (Sol). Resumo: TanStack Start + React 19 + Vinxi + Tailwind 4; Supabase (Postgres+PostGIS, projeto `oshiovjmopuyrxzborli`); 20+ functions Deno; Gemini/Firecrawl/Asaas/Resend; deploy Vercel manual; ~35 grupos de rota.

## 5. Arquitetura atual
Frontend SPA → edge functions (borda de auth/quota) → Postgres (RLS + RPCs). IA isolada atrás de functions. Dossiê determinístico em RPC + snapshots. Detalhe em `TECHNICAL_LEGACY.md`.

## 6. Fluxos críticos
Motor IS (dossiê→Gemini→cache/auditoria), scores territoriais (pré-agregações + `calcular-scores`), pagamento (Asaas→webhook→access_keys→entitlement→email), ativação de acesso, Central de Comando (texto livre→intenção→executores). Mapeados em `TECHNICAL_LEGACY.md` seção 1.

## 7. Pontos fortes
1. Dossiê determinístico (`dossie_v1`): lacunas/fontes computadas em SQL, não pelo LLM (direção R2 cumprida).
2. `dossie_snapshots` com hash + TTL 6h (R4 cumprida).
3. `payment-webhook` fail-closed sem secret; `ativar-acesso` com chave hasheada, reserva atômica e rollbacks compensatórios.
4. `.githooks/pre-commit` detecta segredos.
5. Frontend faz unwrap do erro real da edge function.
6. Quota por campanha (`consume_campaign_usage`).

## 8. Lacunas
CI/testes inexistentes; schema não reproduzível pelo repo; fallback Gemini não adotado; gate de qualidade R5 do motor não implementado; RLS ausente em ao menos 1 tabela com `campanha_id`; observabilidade de custo global ausente.

## 9. Problemas confirmados (com evidência)
Ver `RISK_REGISTER.md`. Destaques P0/P1 todos com arquivo:linha verificados por leitura direta. Contagem: 2 P0, 10 P1, 4 P2, 6 P3, 4 P4.

## 10. Hipóteses não confirmadas (exigem banco/produção)
Owner real das RPCs em produção; se as 3 views já têm `security_invoker` aplicado à mão; grants/default privileges reais; existência da function `criar-trial` deployada fora do repo; qual versão do motor de scores roda em produção. CVEs de dependências (offline).

## 11. Riscos P0 a P4
- **P0 (2)**: R-P0-1 RPCs `SECURITY DEFINER` cross-tenant; R-P0-2 views sem `security_invoker` cross-tenant.
- **P1 (10)**: ai-gateway sem quota; webhook idempotência com corrida; webhook não entrega chave recuperável; drift de migrations; scores sintéticos/mistura de anos; fallback Gemini morto; plan_code Starter incompatível; RLS ausente em `performance_redes_sociais`; `calcular-scores` confia em UF/cargo do cliente; ausência de CI.
- **P2 (4)**: contrato `metas` array→objeto quebra UI; `ia_cache` não é cache; views anon pesadas; rate-limit spoofável.
- **P3 (6)**: arquivos rastreados sem segredo real; narrativa duplicada; `.fuse_hidden`/lixo; rotas admin redundantes; golden questions R5; chave Gemini na URL.
- **P4 (4)**: custo de IA sem teto global; docs sem índice de vigência; janela regulatória 2026; sandbox Codex quebrado.

## 12. Achados exclusivos de Fable (não vistos pelo Codex isoladamente)
- Gate de qualidade R5 do motor não implementado (SR-007).
- Rotas admin redundantes (SR-012); `.fuse_hidden` dentro de `routes/` (SR-013).
- Custo de IA sem observabilidade global (SR-014); risco de prazo regulatório 2026 (SR-015).
- Leitura de conteúdo dos arquivos "de segredo" que rebaixou o SEC-001 de crítico para higiene (o Codex não pôde abri-los).

## 13. Achados exclusivos do Codex
- Cadeia completa da idempotência de webhook (INT-002) e da não-recuperabilidade da chave (INT-001).
- Incompatibilidade `radar_starter_full` × CHECK (COR-002).
- `calcular-scores` confia em UF/cargo do corpo (COR-001).
- Comparecimento/abstenção sintéticos 80/20 rotulados como TSE (DB-003).
- `ai-gateway` sem autorização de aplicação (SEC-005).
- Guarda de regressão desatualizada apontando para arquivo que mudou (TEST-001).
- Nuance da policy de `ia_cache` só por `user_id`, sem campanha (V2).

## 14. Divergências (e resolução)
1. **SEC-001** (segredos rastreados): Sol classificou crítico sem poder abrir os arquivos (regra); Fable abriu e confirmou que não há segredo real, só config pública e loaders → rebaixado para P3 (higiene). Registrado em `RISK_REGISTER.md` e `DECISION_LOG.md`.
2. **`tarefas` sem RLS**: hipótese inicial de Fable REFUTADA pela reauditoria de Sol (V2) - `tarefas_member` existe (051:90-105). Achado restrito a `performance_redes_sociais`.
3. **Rate limit "conta zero"**: hipótese de Fable refutada pela própria verificação (inserts existem, 137/147); ambos convergiram no vetor real (XFF spoofável).
Cada divergência foi resolvida por evidência, não por autoridade - exatamente o princípio de independência do processo.

## 15. Comandos executados
Registro completo em `EVIDENCE_LEDGER.md` (Sol) e no histórico desta sessão (Fable): `git log/status/diff`, greps de padrão de segredo e de contrato, leitura numerada de functions/migrations, diff de corpo de função (046 vs 073), `tsc --noEmit` (Sol), execução de testes locais seguros (Sol: Python 3/3 PASS, guard JS FAIL, cvp ESM FAIL).

## 16. Testes realizados
- Sol: `npx tsc --noEmit` passou; `test_emitir_acesso_starter.py` 3/3 (mas testa valor errado); `verify-real-data-guards.mjs` FALHOU (aponta arquivo obsoleto); `cvp.test.ts` FALHOU (ESM).
- Fable: diff de fidelidade do corpo de `fn_dossie_candidato` (046→073: idêntico exceto o gate); verificação de balanceamento de dollar-quote em 073 (4×`$$`, sem `$` solitário).
- P0_SMOKE_TESTS.sql: roteiro manual não destrutivo para o Theo validar 073/074 no banco (não executado aqui - exige produção).

## 17. Resultados
- Auditoria: 20 achados do Codex + achados exclusivos de Fable, consolidados em 26 riscos classificados.
- Loop 2: 2 migrations de correção P0 (073, 074) + smoke tests, revisadas; 1 ciclo de devolução (REV-001, dollar-quote quebrado) corrigido e reverificado.

## 18. Correções implementadas (Modo B - em arquivo, NÃO aplicadas)
- `app/supabase/migrations/073_fix_rls_cross_tenant_rpcs_p0.sql`: `fn_dossie_candidato` passa a distinguir service_role via `auth.jwt()->>'role'` (corrige o antipadrão `current_user`); `fn_decompor_meta` ganha guard incondicional `user_has_campaign_access`. Corpo do dossiê preservado byte-a-byte (só o gate mudou).
- `app/supabase/migrations/074_fix_security_invoker_views_p0.sql`: `security_invoker=true` nas 3 views.
- `AUDITORIA_SENIOR/P0_SMOKE_TESTS.sql`: validação manual.
**Nenhuma foi aplicada no banco.** Aplicação é decisão e ação do Theo (regra "executa" + risco sobre o motor ao vivo).

## 19. Correções rejeitadas / adiadas
- Todos os P1-P4 ficaram FORA do Modo B (não pré-autorizados): pagamento, scores, RLS de `performance_redes_sociais`, ai-gateway, fallback Gemini, CI, contrato `metas`, etc. Aguardam autorização item a item.
- REV-001 (dollar-quote) foi corrigido, não rejeitado.

## 20. Riscos residuais
- Tudo que depende do estado real de produção (owners, grants, correções fora do Git) permanece não verificado - a auditoria foi estática.
- Mesmo após 073/074, o R-P1-4 (drift) persiste: se o banco for recriado do repo, faltam objetos de `production/`.
- CVEs de dependências não avaliadas.
- Contexto do motor (`inteligencia-superior/index.ts` não commitado) ainda quebra a UI de metas (R-P2-1) se deployado sem ajustar o frontend.

## 21. Plano de evolução
Ordem recomendada em `REMEDIATION_PLAN.md`: (A) aplicar 073/074 com os smoke tests; (B) idempotência+entrega de chave no webhook, fallback Gemini único, quota no ai-gateway; (C) scores reais, RLS varredura, UF do servidor, plan_code; (D) baseline de schema + CI mínimo. Fechar P0/P1 ANTES da fase quente da campanha (registro ago/2026).

## 22. Legado técnico
`TECHNICAL_LEGACY.md` - como o sistema realmente funciona, regras implícitas (ex.: `current_user` ≠ chamador em definer; `user_has_campaign_access` falha p/ service_role; repo ≠ fonte de verdade do schema), gambiarras vivas, erros a não repetir.

## 23. Manual de continuidade
`HANDOVER_GUIDE.md` - instalar, rodar, testar, publicar, migrar, rollback, incidentes, e ordem de estudo para um dev novo.

## 24. Limitações da auditoria
1. Sem acesso ao banco de produção nem aos painéis Supabase/Vercel - auditoria estática.
2. Sandbox do Codex CLI quebrado na máquina (erro 5); Sol rodou no modo default do config do Theo, contido por instrução + snapshots git (DECISION_LOG D-004).
3. Uma sessão, profundidade priorizada em `app/`; ETL Python e 145 docs cobertos superficialmente.
4. CVEs offline não avaliadas.

## 25. Veredito final

**APROVADO COM RESSALVAS PARA O LOOP 1; LOOP 2 (P0) ENTREGUE E APROVADO EM ARQUIVO.**

O sistema NÃO deve escalar para múltiplas campanhas nem abrir venda ampla antes de fechar os 2 P0 (cross-tenant) e os P1 de pagamento e dados. As correções P0 estão escritas, revisadas e prontas para o Theo aplicar com o roteiro de smoke test - mas a aplicação exige a mão do Theo por causa do risco sobre o motor ao vivo e da regra de DDL. Recomendo, na ordem: aplicar 073/074 com validação, depois atacar o bloco de pagamento e o fallback Gemini, e instituir um CI mínimo antes de qualquer nova feature. O maior risco silencioso não é nenhum bug isolado: é o repositório ter deixado de ser a fonte de verdade do que roda em produção. Enquanto isso não for reconciliado, toda auditoria futura - inclusive esta - carrega um ponto cego estrutural.

Trabalho encerrado dentro dos limites de segurança: nada aplicado, nada deployado, nenhum segredo exposto, nenhuma alteração fora do escopo autorizado.
