# PEDIDO 03 — SALA MASTER (rota /master)

Solicitante: Theo. Backend: PRONTO (migração `platform_admin_master_access`, aplicada 10/07/2026).
Este pedido é 100% frontend. NÃO alterar nada no banco — RLS/funções já estão prontas e são intocáveis.

## O que o Theo quer

Painel central escondido onde ele vê TODOS os candidatos cadastrados e opera qualquer um:

1. Acessível SOMENTE digitando a URL `/master` (nenhum link/menu visível no app normal).
2. `/master` abre tela de login (pode reusar a tela de login existente, com redirect de volta pra /master).
3. Logado, se a conta for platform admin → painel master: cards dos candidatos (nome, cargo, cidade/UF, partido, status).
4. Clicou num candidato → `selectCampanha(id)` (já existe no CampaignProvider) + navega pro dashboard. O Radar inteiro passa a operar aquele candidato.
5. Botão fixo "← Painel Master" visível só pra admin, pra voltar e trocar de candidato.
6. Se a conta logada NÃO for admin → redirect silencioso pra rota normal do app (sem mensagem de erro que revele a existência da sala).

## Regra absoluta

Para clientes normais NADA muda: mesmas telas, mesmas permissões, mesma navegação. A sala master é invisível pra quem não é admin.

## O que o backend já entrega (não recriar)

- `platform_admins` + `is_platform_admin()` (RPC, executável por `authenticated`): retorna true/false pra conta logada. Usar isso como guard da rota.
- RLS: conta admin já enxerga todas as campanhas no `select` normal de `campanhas` — o CampaignProvider atual, sem mudança, já vai listar todas pra ela.
- `user_has_campaign_access` / `user_campaign_role`: admin tem acesso e papel 'admin' em qualquer campanha — todas as telas por campanha já funcionam.
- Conta master do Theo: theobarrosfotografo@gmail.com (superadmin ativo).

## Aceite

- [ ] /master com login e guard is_platform_admin
- [ ] Painel lista todas as campanhas pra conta master
- [ ] Clique → radar do candidato completo → botão voltar
- [ ] Conta de cliente comum: não vê /master, não vê botão, app idêntico ao atual
