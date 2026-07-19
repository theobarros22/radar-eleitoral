# REMEDIATION_PLAN - Plano priorizado de correção

Data: 19/07/2026. Ordem por risco × esforço. Coluna "Autorização": marca o que o Theo precisa liberar. Regra do repo: nenhuma DDL/policy/grant aplicada no banco sem "executa" do Theo - toda correção de banco vira ARQUIVO de migration; a aplicação é do Theo.

Nota sobre Modo B: o Theo pré-autorizou correção de P0 CONFIRMADOS. Dos 2 P0, ambos são de banco (DDL) - portanto a correção que o Codex pode implementar agora é ESCREVER a migration nova (arquivo), NÃO aplicá-la. A aplicação em produção fica com o Theo. Correções de código de function/frontend (P1/P2) só entram em Modo B com autorização adicional item a item.

---

## Ordem de execução recomendada

### Bloco A - P0 cross-tenant (fazer primeiro; são vazamento de dado entre clientes)

**A1. R-P0-1 - Corrigir checagem de acesso nas RPCs SECURITY DEFINER**
- Problema: `fn_dossie_candidato` pula o check quando `current_user` é o owner (postgres); `fn_decompor_meta` não tem check nenhum. Ambas concedidas a `authenticated`.
- Solução imediata (arquivo de migration novo): reescrever ambas trocando o gate por `if not public.user_has_campaign_access(p_campanha_id) then raise exception ...` INCONDICIONAL para authenticated. O caminho service_role (edge function via `adminClient`) continua funcionando porque `user_has_campaign_access` deve retornar true para service_role OU porque a function passa a exigir acesso e o service_role é tratado à parte. Verificar a implementação de `user_has_campaign_access` antes de escrever (garantir que service_role não seja bloqueado).
- Solução definitiva: revisar TODAS as functions `security definer` do repo com o mesmo antipadrão `current_user`; padronizar helper de autorização.
- Dependências: ler `user_has_campaign_access` (qual migration define) para não quebrar o fluxo do dossiê.
- Esforço: baixo (2 functions). Risco da mudança: MÉDIO (se `user_has_campaign_access` não cobrir service_role, quebra a edge function `inteligencia-superior` em produção) - por isso NÃO aplicar sem teste.
- Testes: fixture com usuário A + campanha B → ambas RPCs devem lançar exceção; service_role deve continuar gerando dossiê.
- Critério de aceite: chamada cross-tenant negada; caminho service_role intacto.
- Autorização: **P0 pré-autorizado para ESCRITA do arquivo de migration. Aplicação em produção = Theo** (regra "executa" + risco de quebrar o motor ao vivo do Beny).

**A2. R-P0-2 - Versionar `security_invoker=true` nas 3 views operacionais**
- Problema: `vw_territorio_abandonado`/`vw_eficiencia_agenda`/`vw_cobertura_lideranca` sem `security_invoker`; correção existe só em produção (fora do Git).
- Solução imediata (migration nova): `alter view public.<view> set (security_invoker = true)` para as 3; revisar grants.
- Dependências: nenhuma (idempotente).
- Esforço: baixo. Risco: BAIXO (se produção já tem, a migration é no-op; se não tem, corrige).
- Testes: JWT de usuário A consultando dados de campanha B via as views → zero linhas.
- Critério de aceite: views respeitam RLS das tabelas base.
- Autorização: **P0 pré-autorizado para escrita do arquivo. Aplicação = Theo** (reconciliar com o hardening manual já em produção para não duplicar/conflitar).

### Bloco B - P1 de pagamento e IA (dinheiro e disponibilidade)

**B1. R-P1-2 + R-P1-3 - Idempotência e entrega de chave no `payment-webhook`**
- Solução imediata: (a) migration com `UNIQUE (provider, provider_event_id)` em `payment_webhook_events` e `UNIQUE (order_id)` em `payment_entitlements`; (b) no código da function, checar `.error` em todos os writes e envolver o bloco pago numa RPC transacional; (c) token de ativação regenerável (não depender da chave clara efêmera).
- Esforço: médio. Risco: MÉDIO (mexer em fluxo de pagamento ao vivo).
- Testes: 2 webhooks idênticos paralelos → 1 entitlement; falha de Resend → retry entrega sem duplicar; fault injection em cada write.
- Critério de aceite: exatamente-uma-vez no acesso; cliente sempre consegue recuperar a chave.
- Autorização: **Theo** (P1, e toca pagamento - não entra em Modo B automático).

**B2. R-P1-6 - Fallback Gemini único em todas as functions**
- Solução: migrar as 13 functions para `_shared/gemini.ts`; deletar cópias inline; concatenar todos os `parts`; trocar chave para header `x-goog-api-key` (resolve R-P3-6 junto).
- Esforço: médio (13 arquivos, padrão repetitivo). Risco: BAIXO-MÉDIO (bem testável localmente).
- Testes: 1º modelo 404 + 2º 200 → sucesso; resposta em 2 parts → concatenada e parseada.
- Critério de aceite: nenhuma function importa URL própria do Gemini; teste de parsing passa.
- Autorização: **Theo** (P1; alto valor, baixo risco - bom primeiro item de um Modo B ampliado).

**B3. R-P1-1 - Autorização e quota no `ai-gateway`**
- Solução: `auth.getUser` + vínculo a campanha + `consumeUsage` + limite de tamanho de prompt.
- Esforço: baixo-médio. Risco: BAIXO. Testes: usuário sem plano/quota → 403/429 sem chamada externa.
- Autorização: **Theo** (P1).

### Bloco C - P1 de integridade de dados e governança

**C1. R-P1-5 - Scores: remover 80/20 sintético e mistura de anos**
- Solução: usar comparecimento/abstenção reais por eleição (ou remover o termo e recalibrar pesos IOC/IAT/risco); filtrar/assinar por `ano_eleicao`; corrigir rótulo `explicacao.fonte` quando houver componente sintético.
- Esforço: médio-alto (mexe na fórmula e na pré-agregação - migration 067 + function). Risco: ALTO (muda números que o cliente já viu; exige recalibração e validação com o Beny).
- Testes: fixture 2 anos + mesmo número/cargo → isolamento; comparecimento conhecido → bate com TSE.
- Autorização: **Theo** (P1; decisão de produto - os scores atuais já foram apresentados).

**C2. R-P1-8 - RLS em `performance_redes_sociais` (+ varredura de tabelas com `campanha_id`)**
- Solução: migration com `enable row level security` + policy `*_member` (mesmo padrão da 051); fechar policy de `ia_cache` por campanha; auditar todas as tabelas com `campanha_id`.
- Esforço: baixo por tabela; médio na varredura. Risco: BAIXO. Testes: matriz owner/membro/outro/anon.
- Autorização: **Theo** (P1, DDL).

**C3. R-P1-9 - `calcular-scores` ignora UF/cargo do corpo**
- Solução: usar só `campanha.sg_uf`/`campanha.cargo`; validar `nr_candidato`.
- Esforço: baixo. Risco: BAIXO. Autorização: **Theo** (P1).

**C4. R-P1-7 - `plan_code` do Starter incompatível com o CHECK**
- Solução: trocar `radar_starter_full` por `radar_starter` no script (ou versionar o novo plano no CHECK + limites); corrigir o teste.
- Esforço: baixo. Risco: BAIXO. Autorização: **Theo** (P1) - decisão: reusar plano existente vs criar novo.

### Bloco D - P1 estrutural (rede de segurança)

**D1. R-P1-4 - Baseline de migrations reproduzível**
- Solução: `supabase db dump` verificado como baseline canônico; incorporar `production/*.sql` ao histórico; timestamp-prefix daqui pra frente; congelar numeração legada.
- Esforço: alto. Risco: MÉDIO. Autorização: **Theo** (projeto à parte; exige acesso ao banco).

**D2. R-P1-10 - CI mínimo + manifesto de deploy**
- Solução: 1 workflow GitHub Actions com `tsc --noEmit` + testes de contrato (planos/webhook/RPC/contrato IS↔frontend); manifesto único de functions derivado de `functions/`; verify simétrico.
- Esforço: médio. Risco: BAIXO (só adiciona gate). Autorização: **Theo** (P1) - alto valor estrutural.

### Bloco E - P2/P3 (higiene e correção de UX)

- **E1. R-P2-1** (contrato `metas`): atualizar `normalizarBlocos`/`stringificarItem` para o novo shape. **BLOQUEIA o deploy do novo `inteligencia-superior/index.ts`** - fazer junto. Esforço baixo, risco baixo. Autorização: **Theo**.
- **E2. R-P2-4** (rate limit IP): último hop/`cf-connecting-ip` + fail-closed. Baixo.
- **E3. R-P2-2** (`ia_cache` não é cache): renomear para auditoria ou chave determinística. Baixo.
- **E4. R-P2-3** (views anon pesadas): revogar anon/materializar. Baixo-médio.
- **E5. R-P3-1** (arquivos rastreados): remover `env.production.radar` do índice, consolidar loader, apagar `_to_delete/`. Baixo. NÃO é urgência de segurança (conteúdo verificado sem segredo).
- **E6. R-P3-2** (narrativa duplicada), **R-P3-3** (`.fuse_hidden`/lixo), **R-P3-4** (rotas admin), **R-P3-5** (golden questions R5): higiene/qualidade. Agrupar.

### Bloco F - P4 (evolução)
- Custo global de IA + observabilidade; índice de vigência de docs; congelamento pré-eleição; sandbox Codex da máquina. Fora do ciclo de correção imediato.

---

## Recomendação do Analista Sênior para o Modo B (Loop 2)

Dos 2 P0 pré-autorizados, ambos são DDL. Minha recomendação:

1. **Codex escreve AGORA** (Modo B, escrita de arquivo apenas) as 2 migrations novas de A1 e A2 + os testes correspondentes, para o Theo revisar o SQL e aplicar quando decidir. NÃO aplicar no banco.
2. **Antes de A1**, é obrigatório ler `user_has_campaign_access` para garantir que a correção não bloqueia o service_role (senão derruba o motor do Beny ao aplicar). Se houver risco, A1 vira "proposta para o Theo revisar", não implementação.
3. Tudo que toca pagamento (B1), fórmula de scores (C1) e produção (D1) fica FORA do Modo B automático - são P1 com risco de negócio, decisão do Theo item a item.
4. R-P1-6 (fallback Gemini) é o melhor candidato a um Modo B ampliado se o Theo quiser: alto valor, baixo risco, totalmente testável local.

O processo PARA aqui (fim do Loop 1) para o Theo decidir o escopo do Loop 2.
