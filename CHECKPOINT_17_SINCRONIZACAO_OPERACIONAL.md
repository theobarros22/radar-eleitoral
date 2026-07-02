# CHECKPOINT 17 - SINCRONIZACAO OPERACIONAL

Data: 14/06/2026

## Concluido

- Adicionado comando autenticado `SINCRONIZAR RADAR`.
- Local: Configuracoes > Edge Functions.
- O comando executa, em sequencia:
  1. `calcular-scores`
  2. `varrer-noticias`
- O painel registra sucesso ou erro individual de cada funcao.
- Ranking, Diagnostico e War Room consomem os resultados reais.
- TypeScript validado sem erros.
- Build de producao validado.

## Arquivo alterado

- `app/src/routes/config/index.tsx`

## Como executar a sincronizacao

1. Entrar no Radar com usuario autorizado.
2. Abrir `Configuracoes`.
3. Selecionar `Edge Functions`.
4. Clicar em `SINCRONIZAR RADAR`.
5. Conferir o log de respostas.
6. Abrir Ranking, Diagnostico e War Room.

## Deploy

O deploy automatico nao foi concluido nesta sessao porque o ambiente bloqueou acesso externo
ao registro NPM/Vercel.

Executar no terminal autorizado, dentro da pasta `app`:

```powershell
npx vercel --prod
```

## Observacao de seguranca

- As funcoes exigem sessao autenticada.
- Nenhuma service role foi adicionada ao frontend.
- `.env` e variantes permanecem ignorados pelo Git.
