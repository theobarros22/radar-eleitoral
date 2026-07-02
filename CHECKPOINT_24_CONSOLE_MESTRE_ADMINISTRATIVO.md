# CHECKPOINT 24 - CONSOLE MESTRE ADMINISTRATIVO

Data: 15/06/2026

## Decisao

O Console Mestre foi separado completamente da operacao eleitoral.

## Removido do Console Mestre

- sidebar operacional do Radar;
- campanha ativa;
- DNA do candidato;
- mapa, ranking e diagnostico territorial;
- narrativas, concorrencia e plano de acao eleitoral.

## Nova estrutura

- Visao Geral;
- DNA dos Projetos;
- Clientes;
- Acessos e Permissoes;
- Assinaturas e Uso;
- Relatorios;
- Seguranca e Auditoria.

## DNA dos Projetos

O Console Mestre apresenta individualmente:

- Radar Eleitoral IA;
- Sinal Verde.

Cada projeto possui:

- objetivo;
- dominio;
- status;
- capacidades principais;
- operacoes/clientes;
- usuarios;
- relatorios.

## Diagnostico administrativo

- clientes e operacoes;
- usuarios ativos e suspensos;
- assinaturas ativas;
- consumo registrado;
- relatorios gerados;
- chaves pendentes;
- atividade administrativa recente.

## Arquivos alterados

- `app/src/routes/master/index.tsx`
- `app/src/routes/__root.tsx`

## Validacao

- `npx tsc --noEmit`: aprovado.
- `npm run build`: aprovado.

## Publicacao

```powershell
cd "C:\Users\Theo Barros\Claude\Projects\RADAR ELEITORAL\app"
npx vercel --prod --force
```
