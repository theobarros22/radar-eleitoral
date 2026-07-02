# CHECKPOINT 23 - CORRECAO AUTOMATICA DA VERCEL

## Objetivo

Alinhar o frontend publicado ao projeto Supabase correto do Radar Eleitoral.

## Executar

```powershell
cd "C:\Users\Theo Barros\Claude\Projects\RADAR ELEITORAL\app"
powershell -ExecutionPolicy Bypass -File ".\scripts\fix-vercel-production.ps1"
```

O script:

1. valida a configuracao local;
2. remove as variaveis incorretas na Vercel;
3. adiciona URL e anon key do projeto `oshiovjmopuyrxzborli`;
4. publica um novo deploy de producao;
5. nao imprime a chave anon durante a execucao.

## Validacao

Abrir:

```text
https://radareleitoral.ia.br/adm
```

Entrar com o superadmin criado no projeto Supabase Radar Eleitoral.
