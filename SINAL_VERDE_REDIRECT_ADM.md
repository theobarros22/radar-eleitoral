# ENCAMINHAMENTO SINAL VERDE PARA O CONSOLE MESTRE

## Causa do 404

O dominio `sinalverde.ia.br` pertence ao projeto publico Sinal Verde.
O Console Mestre foi implementado no projeto separado `radar-eleitoral`.

## Regra necessaria no projeto Sinal Verde

Adicionar o redirect abaixo no `vercel.json` do projeto que publica
`sinalverde.ia.br`, antes de qualquer rewrite SPA:

```json
{
  "redirects": [
    {
      "source": "/adm",
      "destination": "https://radareleitoral.ia.br/adm",
      "permanent": false
    },
    {
      "source": "/adm/:path*",
      "destination": "https://radareleitoral.ia.br/adm/:path*",
      "permanent": false
    }
  ],
  "rewrites": [
    {
      "source": "/(.*)",
      "destination": "/index.html"
    }
  ]
}
```

Depois publicar o projeto Sinal Verde na Vercel.

## Ordem correta

1. Publicar o projeto Radar com a rota `/adm`.
2. Validar `https://radareleitoral.ia.br/adm`.
3. Adicionar o redirect no projeto Sinal Verde.
4. Publicar o projeto Sinal Verde.
5. Validar `https://sinalverde.ia.br/adm`.
