# CHECKPOINT 22 - CORRECAO DO PROJETO SUPABASE NA VERCEL

## Diagnostico

O frontend publicado chamou um projeto Supabase com referencia iniciada por
`yhkw...`, mas o Radar Eleitoral e o Console Mestre estao instalados no projeto:

```text
oshiovjmopuyrxzborli
```

Isso causa:

- login sempre recusado;
- recuperacao de senha enviada pelo projeto errado;
- `service_role` considerada invalida;
- Console Mestre sem acesso aos dados instalados.

## Projeto correto

```text
VITE_SUPABASE_URL=https://oshiovjmopuyrxzborli.supabase.co
```

A `VITE_SUPABASE_ANON_KEY` tambem deve ser copiada desse mesmo projeto.

## Correcao na Vercel

Dentro de `app`:

```powershell
npx vercel env rm VITE_SUPABASE_URL production
npx vercel env add VITE_SUPABASE_URL production

npx vercel env rm VITE_SUPABASE_ANON_KEY production
npx vercel env add VITE_SUPABASE_ANON_KEY production

npx vercel --prod --force
```

Ao adicionar a URL, informar:

```text
https://oshiovjmopuyrxzborli.supabase.co
```

Ao adicionar a anon key, copiar a chave `anon public` do projeto
`oshiovjmopuyrxzborli`.

## Regra

URL, anon key e service_role precisam sempre pertencer ao mesmo projeto
Supabase.
