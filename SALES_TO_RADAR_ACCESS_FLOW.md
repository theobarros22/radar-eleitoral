# Fluxo Página de Vendas → Radar Eleitoral

## Links oficiais

Botão **Entrar** da página de vendas:

```text
https://radareleitoral.ia.br/login
```

Botão **Contratar / Ativar acesso** após pagamento:

```text
https://radareleitoral.ia.br/login?mode=activate
```

Nenhum botão da página de vendas deve apontar diretamente para `/dashboard`, `/mapa` ou outra rota interna.

## Fluxo

1. Visitante acessa a página de vendas.
2. Cliente existente clica em **Entrar**.
3. Novo cliente recebe uma chave única após contratação.
4. Novo cliente acessa **Ativar acesso**, informa chave, e-mail e senha.
5. A chave é validada, expira e só pode ser utilizada uma vez.
6. Após autenticação, o usuário entra no Radar.
7. Qualquer acesso direto a uma rota interna sem sessão redireciona para `/login`.

## Criar chave para novo cliente

```powershell
Set-Location app
npm run access-key -- cliente@email.com
```

O comando exibe:

- A chave que deve ser enviada ao cliente uma única vez.
- O SQL que deve ser executado no Supabase para registrar somente o hash.

## Publicação necessária

```powershell
Set-Location app
supabase db push
supabase functions deploy ativar-acesso --no-verify-jwt
npx vercel --prod
```

## Configuração Supabase Auth

Adicionar em Redirect URLs:

```text
https://radareleitoral.ia.br/login**
http://localhost:3000/login**
```
