# Registro de Desenvolvimento

## 2026-06-14 — Deploy isolado do Radar Eleitoral IA

- Criado `app/vercel.json` com fallback SPA para `index.html`.
- Criado `VERCEL_DEPLOY_RADAR.md`.
- Projeto Vercel definido como `radar-eleitoral-ia`, com root em `app`.
- Supabase confirmado: `oshiovjmopuyrxzborli`.
- Removida chamada direta ao Gemini no frontend.
- Criada Edge Function segura `gerar-estrategia-midia`.
- Deploy permanece pendente de autenticação interativa na Vercel e publicação da Edge Function.

## 2026-06-14 — Auditoria de segurança

- Credenciais expostas removidas de código e documentação.
- Edge Functions administrativas protegidas por autenticação.
- Criada migration `007_security_hardening.sql`.
- Adicionados cabeçalhos de segurança na Vercel.
- Build e TypeScript validados.
- Rotação das antigas chaves Gemini e Google Search permanece obrigatória.

## 2026-06-14 — Login e proteção de rotas

- Criada tela `/login` com Supabase Auth.
- Rotas internas protegidas contra acesso sem sessão.
- Logout incluído na sidebar.
- Login e logout integrados à telemetria.
- Build e TypeScript aprovados.

## 2026-06-14 — Campanha ativa real

- Removida campanha hardcoded da sidebar.
- Criado estado global persistente de campanha ativa.
- Configurações permite criar e ativar campanhas.
- Dashboard e Mapa executam varredura no município base da campanha.
- Build, TypeScript e bundle de segurança aprovados.

## 2026-06-14 — Hotfix ClipboardList

- Corrigido erro de produção `ClipboardList is not defined`.
- Rotas da sidebar registradas.
- CTAs públicos direcionados ao portal de acesso.
- Proteção de sessão restaurada para rotas internas.
- TypeScript e build aprovados.

## 2026-06-14 — Portal de acesso comercial

- Fluxo Página de Vendas → Portal → Radar definido.
- Login redesenhado conforme referência.
- Ativação segura por chave única implementada.
- Recuperação e redefinição de senha concluídas.
- Cadastro público livre permanece bloqueado.
- Build, TypeScript e bundle de segurança aprovados.
