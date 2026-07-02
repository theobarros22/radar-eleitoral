# CHECKPOINT 19 - CONSOLE MESTRE DA PLATAFORMA

Data: 15/06/2026

## Implementado

- Console global em `/master`, com visual Kinetic Command / War Room.
- Acesso exibido no menu somente para usuarios registrados em `platform_admins`.
- Perfis administrativos:
  - `superadmin`;
  - `financeiro`;
  - `suporte`;
  - `auditor`.
- Visao global:
  - clientes e campanhas;
  - usuarios e ultimo acesso;
  - assinaturas e consumo;
  - relatorios;
  - chaves de acesso;
  - auditoria;
  - usuarios suspensos.
- Acoes administrativas:
  - alterar papel de membro;
  - suspender ou reativar usuario;
  - enviar recuperacao de senha;
  - alterar ou pausar plano;
  - exportar CSV.
- Senhas nunca sao exibidas ou armazenadas pelo Console Mestre.
- Todas as alteracoes administrativas sao registradas em `audit_logs`.

## Arquivos principais

- `app/src/routes/master/index.tsx`
- `app/src/hooks/usePlatformAdmin.ts`
- `app/src/routes/__root.tsx`
- `app/supabase/functions/admin-console/index.ts`
- `app/supabase/production/05_install_platform_admin.sql`

## Validacao local

- Geracao da arvore de rotas: aprovada.
- `npx tsc --noEmit`: aprovado.
- `npm run build`: aprovado.

## Aplicacao em producao

### 1. Instalar a camada de administracao

Executar integralmente no SQL Editor do Supabase:

`app/supabase/production/05_install_platform_admin.sql`

### 2. Promover o primeiro superadministrador

Substituir o e-mail antes de executar:

```sql
INSERT INTO platform_admins (user_id, role)
SELECT id, 'superadmin'
FROM auth.users
WHERE email = 'SEU_EMAIL'
ON CONFLICT (user_id)
DO UPDATE SET role = 'superadmin', ativo = TRUE;
```

### 3. Publicar a Edge Function

```powershell
npx supabase functions deploy admin-console --project-ref oshiovjmopuyrxzborli
```

### 4. Publicar o frontend

```powershell
npx vercel --prod
```

## Instrucao para Antigravity

1. Aplicar o SQL do passo 05.
2. Promover o e-mail autorizado como `superadmin`.
3. Publicar `admin-console`.
4. Fazer deploy Vercel.
5. Entrar com o superadmin e validar `/master`.
6. Confirmar alteracao de permissao, redefinicao de senha, suspensao e exportacao CSV.

## Proximos incrementos

- Criar e revogar chaves de acesso diretamente pelo Console Mestre.
- Associar assinatura a cobranca real.
- Exibir alertas de limite de uso e inadimplencia.
- Adicionar filtros, paginacao e busca global.
- Permitir download do arquivo final de cada relatorio.
