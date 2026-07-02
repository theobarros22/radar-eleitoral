# CHECKPOINT 16 - DADOS REAIS NAS TELAS PRIORITARIAS

Data: 14/06/2026

## Concluido

- Criado `app/src/hooks/useTerritoriosReais.ts`.
- Ranking Territorial conectado aos scores reais do Supabase.
- Diagnostico Territorial conectado aos scores, inteligencia territorial e recomendacoes reais.
- War Room conectado ao territorio real com maior prioridade.
- Removidas referencias a `MOCK_TERRITORY_SCORES` e `TERRITORIOS_MOCK` dessas tres telas.
- Estados vazios adicionados quando scores ou inteligencia ainda nao existem.
- Explicabilidade usa fatores, fontes e confianca derivados dos dados reais disponiveis.
- Removido log de chave Supabase do console do frontend.

## Validacao

- `npx tsc --noEmit`: aprovado, zero erros.
- `npm run build`: aprovado.
- Busca de mocks nas telas prioritarias: nenhuma referencia encontrada.
- `.env` e variantes estao ignorados pelo `.gitignore`.

## Arquivos principais

- `app/src/hooks/useTerritoriosReais.ts`
- `app/src/routes/ranking/index.tsx`
- `app/src/routes/diagnostico/index.tsx`
- `app/src/routes/warroom/index.tsx`
- `app/src/lib/supabase.ts`

## Proximo passo

1. Executar `calcular-scores` para a campanha ativa.
2. Rodar `varrer-noticias` para os municipios priorizados.
3. Conferir Ranking, Diagnostico e War Room com dados preenchidos.
4. Publicar novo deploy de producao na Vercel.

## Observacao para continuidade

O hook compartilhado e agora a fonte unica das telas prioritarias. Novas telas devem consumir
`useTerritoriosReais` em vez de criar mapeamentos locais ou usar mocks.
