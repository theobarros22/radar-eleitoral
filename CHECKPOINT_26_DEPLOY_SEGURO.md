# CHECKPOINT 26 - DEPLOY SEGURO DO RADAR

## Problema corrigido

O comando `npx vercel --prod --force` foi executado na raiz do projeto e tentou
enviar arquivos que nao pertencem ao frontend.

## Regra

Nunca publicar o Radar diretamente pela raiz.

## Comando oficial

Executar em qualquer pasta:

```powershell
powershell -ExecutionPolicy Bypass -File "C:\Users\Theo Barros\Claude\Projects\RADAR ELEITORAL\PUBLICAR_RADAR.ps1"
```

O script:

1. entra automaticamente na pasta `app`;
2. recria o vinculo com `radar-eleitoral` quando necessario;
3. valida o build;
4. usa o vinculo Vercel correto;
5. publica somente o frontend Radar.

## Protecao adicional

A raiz agora possui:

- `.vercelignore`: permite enviar somente `app/`;
- `vercel.json`: executa o build dentro de `app` e publica `app/dist`.

Mesmo que `npx vercel --prod` seja executado acidentalmente na raiz, arquivos de
dados, documentos e bancos locais nao serao enviados.

## Limpeza manual da raiz

Depois de interromper o deploy errado com `Ctrl + C`, remover somente os
artefatos criados acidentalmente na raiz:

```powershell
cd "C:\Users\Theo Barros\Claude\Projects\RADAR ELEITORAL"
Remove-Item -Recurse -Force ".vercel"
Remove-Item -Force ".env.local"
```

A pasta `app\.vercel` e o arquivo `app\.env.local` nao devem ser removidos.
