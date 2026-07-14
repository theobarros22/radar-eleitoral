# PEDIDO 07 — Card Socioeconômico no Dashboard (Antigravity / frontend)

Contexto: dados JÁ NO BANCO e validados (Claude). Falta só a camada visual. Não tocar em schema/policies.

## Dados disponíveis (RJ, 92/92 municípios)
- `ibge_municipios` (cd_municipio_ibge, nm_municipio, sg_uf, populacao, area_km2, mesorregiao)
- `ibge_indicadores` (cd_municipio_ibge, ano=2024, pib_per_capita, renda_media [IRPF], densidade_demografica, populacao_estimada)
- de-para: `municipios_correspondencia` (cd_municipio_tse ↔ cd_municipio_ibge) — a campanha tem cd_municipio TSE; use o de-para pra achar o IBGE.

## Entregar
1. Hook `useSocioeconomico(cdMunicipioTse, sgUf)` em `app/src/hooks/`:
   - resolve cd_municipio_ibge via `municipios_correspondencia`
   - retorna { pib_per_capita, renda_media, populacao, densidade, faixa } de `ibge_indicadores`+`ibge_municipios`
   - `faixa`: derivar de pib_per_capita — >=100000 "Elite Econômica", >=50000 "PIB Alto", >=30000 "PIB Médio", senão "PIB Baixo"
2. Card no `dashboard/index.tsx` (mesma linguagem visual dark existente):
   - PIB per capita, Renda média declarada (IRPF), População, Faixa econômica (badge).
   - DIFERENCIAL NARRATIVO (destaque visual): quando pib_per_capita e renda_media divergem muito (ex.: Maricá — PIB pc R$ 404k vs renda declarada baixa), mostrar linha "Município rico ≠ renda no bolso do eleitor" ou similar. Esse contraste é o insight que vende.

## Aceite
- Card aparece no dashboard da campanha RJ com números reais (não zero, não mock).
- Maricá mostra faixa "Elite Econômica" e o contraste PIB vs renda visível.
- `npm run build` passa.
