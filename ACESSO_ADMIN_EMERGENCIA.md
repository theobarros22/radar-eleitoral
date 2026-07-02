# ACESSO ADMINISTRATIVO DE EMERGENCIA

O utilitario cria ou redefine o administrador, confirma o e-mail e promove o
usuario para `superadmin`.

Nenhuma senha ou chave administrativa e gravada em arquivo.

## Executar

No PowerShell:

```powershell
cd "C:\Users\Theo Barros\Claude\Projects\RADAR ELEITORAL\app"
powershell -ExecutionPolicy Bypass -File ".\scripts\create-superadmin.ps1"
```

O terminal solicitará de forma oculta:

1. Chave `service_role` do projeto Supabase.
2. Nova senha forte.
3. Confirmacao da nova senha.

A chave `service_role` fica em:

`Supabase > Project Settings > API Keys > service_role`

## Acesso

```text
https://radareleitoral.ia.br/adm
```

Usar a aba `Entrar`.
