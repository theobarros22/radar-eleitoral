# CHECKPOINT 20 - ACESSO ADMINISTRATIVO OFICIAL

Data: 15/06/2026

## Implementado

- Rota curta administrativa: `/adm`.
- Fluxo:
  - visitante sem sessao vai para o login;
  - login retorna para `/adm`;
  - `/adm` encaminha para o Console Mestre em `/master`;
  - usuario sem permissao de plataforma recebe acesso restrito.
- Administrador de plataforma pode entrar sem campanha vinculada.
- E-mail oficial preparado para promocao:
  - `contato@sinalverde.ia.br`
- Nenhuma senha foi salva no codigo, SQL, documentacao ou repositorio.

## Arquivos

- `app/src/routes/adm/index.tsx`
- `app/src/routes/login/index.tsx`
- `app/supabase/production/06_promote_official_admin.sql`

## Ativacao em producao

1. No Supabase, abrir `Authentication > Users`.
2. Criar o usuario `contato@sinalverde.ia.br` com a senha oficial definida pelo responsavel.
3. Executar integralmente:
   - `app/supabase/production/06_promote_official_admin.sql`
4. Publicar o frontend:

```powershell
npx vercel --prod
```

5. Acesso direto ao projeto Radar:

`https://radareleitoral.ia.br/adm`

6. Para disponibilizar tambem em `https://sinalverde.ia.br/adm`, aplicar no projeto
   da pagina de vendas a regra descrita em:

`SINAL_VERDE_REDIRECT_ADM.md`

## Validacao

- Arvore de rotas gerada.
- `npx tsc --noEmit`: aprovado.
- `npm run build`: aprovado.
