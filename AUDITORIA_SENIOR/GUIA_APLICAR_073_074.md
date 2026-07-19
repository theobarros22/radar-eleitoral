# Guia passo-a-passo: aplicar as migrations 073 e 074 (P0 cross-tenant)

Para o Theo. Isto corrige o vazamento de dado entre campanhas. Enquanto você opera sozinho com uma campanha, não é urgente - mas é o primeiro item obrigatório ANTES de cadastrar um segundo cliente ou dar acesso à equipe do Beny. Leva ~10 minutos.

IMPORTANTE: nada aqui apaga dado. As migrations só recriam 2 funções e ajustam 3 views. Mesmo assim, faça no horário de menor uso.

## Antes de começar
- Tenha em mãos: acesso ao painel do Supabase (projeto `oshiovjmopuyrxzborli`, conta vollareintelligence@gmail.com).
- Um UUID de um usuário de teste que NÃO seja dono nem membro da campanha do Beny (para o passo de validação 2/3). Se não tiver, pode pular os testes 2A/2B/3 e validar só o teste 1 (que o motor continua funcionando).

## Passo 1 - Aplicar a 073 (corrige as 2 funções)
1. No painel do Supabase, menu lateral → **SQL Editor** → **New query**.
2. Abra o arquivo `app/supabase/migrations/073_fix_rls_cross_tenant_rpcs_p0.sql` no seu editor de código, selecione TUDO (Ctrl+A) e copie.
3. Cole no SQL Editor do Supabase.
4. Clique em **Run** (ou Ctrl+Enter).
5. Esperado: "Success. No rows returned". Se der erro, PARE e me mande a mensagem exata - não tente adivinhar.

## Passo 2 - Aplicar a 074 (corrige as 3 views)
1. New query de novo.
2. Copie todo o conteúdo de `app/supabase/migrations/074_fix_security_invoker_views_p0.sql`.
3. Cole e **Run**.
4. Esperado: "Success". (Se as views já tinham a correção aplicada à mão em 17/07, roda igual sem erro - é no-op.)

## Passo 3 - Validar (opcional mas recomendado)
1. Abra `AUDITORIA_SENIOR/P0_SMOKE_TESTS.sql`.
2. Rode o **bloco 1** primeiro (service_role): tem que voltar um JSON grande (o dossiê do Beny). Isso prova que o MOTOR CONTINUA FUNCIONANDO - é o teste mais importante.
3. Se você tiver o UUID do usuário de teste: substitua `UUID_USUARIO_SEM_ACESSO` pelo UUID real nos blocos 2A, 2B e 3, e rode um de cada vez. Esperado: nas mensagens (aba Messages) aparecer "PASS: ... bloqueou acesso" e no bloco 3 `linhas_visiveis = 0`.
4. Cada bloco tem `begin ... rollback`, então NADA é gravado - pode rodar à vontade.

## Se algo der errado
- O rollback está comentado no topo da própria 073 (recriar as funções pelo bloco original das migrations 046 e 054). Me chame antes de reverter à mão.
- O teste 1 (motor) é o crítico: se ele voltar erro em vez do dossiê, a correção bloqueou o service_role sem querer - me avise que eu ajusto na hora (é o cenário que a migration foi desenhada para evitar, mas melhor confirmar).

## Depois de aplicar
- Rode `get_advisors` no Supabase (ou me peça) para conferir que não sobrou alerta de segurança.
- Me avise que aplicou, pra eu registrar no DECISION_LOG que saiu de "proposto" para "aplicado em produção".
