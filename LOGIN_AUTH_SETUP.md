# Login e Autenticação — Radar Eleitoral

## Implementado

- Login com e-mail e senha via Supabase Auth.
- `/login` como única rota pública.
- Redirecionamento automático para login ao acessar rotas internas sem sessão.
- Retorno para a página originalmente solicitada após autenticação.
- Logout disponível no rodapé da sidebar.
- Login e logout enviados para `audit_logs` pela Edge Function `registrar-auth-event`.
- Cadastro público desabilitado no frontend.

## Configuração Supabase

Em Authentication > URL Configuration:

```text
Site URL: https://radareleitoral.ia.br
Redirect URLs:
http://localhost:3000/**
https://radar-eleitoral-ia.vercel.app/**
https://radareleitoral.ia.br/**
https://radareleitoral.ia.br/login?mode=reset
```

Nunca use `localhost` como Site URL em producao. Depois de alterar a configuracao,
gere um novo e-mail de recuperacao; links anteriores continuam apontando para a
URL antiga.

Em Authentication > Users, criar ou convidar manualmente os operadores autorizados.

## Publicar telemetria de autenticação

```powershell
Set-Location app
supabase functions deploy registrar-auth-event
```

## Teste

1. Abrir `/dashboard` sem sessão.
2. Confirmar redirecionamento para `/login`.
3. Entrar com usuário autorizado.
4. Confirmar retorno ao dashboard.
5. Clicar em sair na sidebar.
6. Confirmar registro de `login` e `logout` em `audit_logs`.
