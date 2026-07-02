# CHECKPOINT 21 - RECUPERACAO DE SENHA EM PRODUCAO

Data: 15/06/2026

## Correcao implementada

- O portal detecta o evento `PASSWORD_RECOVERY`.
- Links de recuperacao encaminham automaticamente para `/login?mode=reset`.
- Depois de trocar a senha:
  - superadmin segue para `/master`;
  - usuario comum segue para `/dashboard`.

## Configuracao obrigatoria no Supabase

Em `Authentication > URL Configuration`:

```text
Site URL:
https://radareleitoral.ia.br

Redirect URLs:
https://radareleitoral.ia.br/**
https://radareleitoral.ia.br/login?mode=reset
http://localhost:3000/**
```

Depois de salvar, enviar um novo e-mail de recuperacao. Links antigos que apontam
para localhost nao devem ser reutilizados.

## Seguranca

Tokens de recuperacao exibidos em capturas devem ser considerados expostos.
Gerar novo link invalida o fluxo anterior.
