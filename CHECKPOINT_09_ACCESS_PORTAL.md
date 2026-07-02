# CHECKPOINT 09 — Portal de Acesso

Data: 2026-06-14

## Concluído

- `/login` redesenhado conforme referência de portal.
- Fluxo obrigatório Página de Vendas → Portal → Radar.
- Abas Entrar e Ativar acesso.
- Recuperação e redefinição de senha completas.
- Chaves de acesso armazenadas somente como SHA-256.
- Chaves com expiração e uso único.
- Limite de tentativas por IP.
- Cadastro público livre continua bloqueado.
- Script para gerar chave de cliente.
- TypeScript, build e bundle de segurança aprovados.

## Antigravity deve executar

1. Sincronizar com `D:\PROJETO RADAR ELEITORAL`.
2. Aplicar `008_access_gateway.sql`.
3. Publicar `ativar-acesso --no-verify-jwt`.
4. Atualizar CTAs da página de vendas com os links documentados.
5. Publicar novo deploy Vercel.
6. Testar ativação com chave real e tentativa de reutilização.
