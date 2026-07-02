# CHECKPOINT 18 - PORTAL DE AUTENTICACAO E SEGURANCA

Data: 14/06/2026

## Implementado

- Portal publico em `/login` com:
  - login por e-mail e senha;
  - ativacao por chave de uso unico;
  - recuperacao e troca de senha;
  - validacao de senha forte.
- Todas as rotas internas agora exigem sessao autenticada.
- Visitantes sem sessao sao redirecionados para `/login`.
- Usuario autenticado sem campanha autorizada e desconectado.
- Logout auditado via Edge Function.
- Sessao encerrada automaticamente apos 30 minutos de inatividade.
- Chave de ativacao agora exige:
  - produto `radar_eleitoral`;
  - campanha vinculada;
  - papel de acesso definido;
  - validade e uso unico.
- Ativacao cria o usuario e o vincula em `campaign_members`.
- Landing page `/` permanece publica.

## Arquivos principais

- `app/src/entry-client.tsx`
- `app/src/auth/AuthProvider.tsx`
- `app/src/routes/__root.tsx`
- `app/src/routes/login/index.tsx`
- `app/supabase/functions/ativar-acesso/index.ts`
- `app/supabase/production/04_harden_access_gateway.sql`
- `app/scripts/generate-access-key.mjs`

## Validacao

- `npx tsc --noEmit`: aprovado.
- `npm run build`: aprovado.

## Aplicacao em producao

1. Executar no SQL Editor:
   - `app/supabase/production/04_harden_access_gateway.sql`
2. Republicar a funcao:

```powershell
npx supabase functions deploy ativar-acesso --project-ref oshiovjmopuyrxzborli
```

3. Publicar frontend:

```powershell
npx vercel --prod
```

## Gerar chave para cliente

```powershell
node scripts/generate-access-key.mjs cliente@email.com CAMPANHA_UUID coordenador
```

O comando exibe a chave para o cliente e o SQL que salva apenas o hash.
