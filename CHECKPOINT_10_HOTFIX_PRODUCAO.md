# CHECKPOINT 10 — Hotfix de Produção

Data: 2026-06-14

## Erro corrigido

```text
ClipboardList is not defined
```

## Alterações

- `ClipboardList` substituído por `ListChecks`.
- Árvore de rotas regenerada.
- Criadas rotas anunciadas pela sidebar: diagnóstico, concorrência, simulador, copilot e onboarding.
- Página de vendas permanece pública.
- Todos os CTAs públicos agora direcionam para `/login`.
- `/login` permanece público e sem sidebar.
- Todas as rotas internas exigem sessão autenticada.

## Validação

- TypeScript aprovado.
- Build de produção aprovado.
- Bundle sem credenciais privadas.

## Publicar

```powershell
Set-Location "D:\PROJETO RADAR ELEITORAL\app"
npx vercel --prod
```

Após publicar, testar:

```text
https://radareleitoral.ia.br
https://radareleitoral.ia.br/login
https://radareleitoral.ia.br/warroom
```
