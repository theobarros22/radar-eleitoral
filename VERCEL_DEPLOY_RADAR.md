# Deploy Vercel — Radar Eleitoral IA

## Projeto

- Nome: `radar-eleitoral-ia`
- Root Directory: `app`
- Framework: Vite
- Build Command: `npm run build`
- Output Directory: `dist`
- Domínio final: `radareleitoral.ia.br`

## Variáveis públicas

Configurar em Production e Preview:

```text
VITE_SUPABASE_URL=https://oshiovjmopuyrxzborli.supabase.co
VITE_SUPABASE_ANON_KEY=<publishable key do projeto>
```

Nunca configurar no frontend:

```text
GEMINI_API_KEY
SUPABASE_SERVICE_ROLE_KEY
```

Essas chaves devem ficar somente nos Secrets das Edge Functions do Supabase.

## Publicação via CLI

Executar na raiz do projeto:

```powershell
npx vercel login
npx vercel
npx vercel --prod
```

Durante a criação:

```text
Link to an existing project? No
Project name: radar-eleitoral-ia
Code directory: app
```

## Edge Function obrigatória

Antes de liberar a tela Performance:

```powershell
Set-Location app
supabase functions deploy gerar-estrategia-midia
```

Configurar `GEMINI_API_KEY` nos Secrets do projeto Supabase.

## Domínio

1. Adicionar `radareleitoral.ia.br` em Vercel > Settings > Domains.
2. Criar no Registro.br o CNAME informado pela Vercel.
3. Validar `/dashboard`, `/warroom`, `/mapa` e `/performance` por acesso direto.

## Checklist

- [ ] `npm run build` concluído
- [ ] Variáveis públicas configuradas em Production e Preview
- [ ] Nenhuma chave privada no frontend ou documentação
- [ ] Edge Function `gerar-estrategia-midia` publicada
- [ ] Rotas internas carregam após atualização da página
- [ ] Domínio e HTTPS ativos
