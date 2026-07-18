# CHECKPOINT 18/07 (tarde) — ESPECTRO IDEOLÓGICO OPERACIONAL

**Contexto:** continuação da frente "custe o que custar". Theo reportou que o Mapa Ideológico (/espectro) não mostrava cores — crítico pro produto (cliente de esquerda/direita precisa saber onde estão os bolsões ideológicos).

## Sintoma

- "0 municípios mapeados", nenhum círculo no mapa, legenda dizendo "MUNICÍPIOS PR" numa campanha RJ.

## Causas raiz (3, empilhadas)

1. **Query com colunas inexistentes**: a página pedia `indice_ideologico, nm_municipio, partidos_distintos` na `vw_indice_ideologico_municipio` — colunas reais são `sg_uf, cd_municipio, indice, classificacao, total_votos`. O erro era engolido (`if (!error)`) → 0 municípios pra QUALQUER UF.
2. **Centroides hardcoded só de PR**: dicionários `CENTROIDES`/`NM_MUNICIPIO_PR` com ~30 municípios do Paraná. RJ jamais plotaria círculo, mesmo com dados.
3. **MVs sem grant**: `vw_indice_ideologico_*` são security_invoker (hardening 17/07) e leem de `mv_espectro_por_zona`/`mv_espectro_zona`, que não tinham NENHUM grant — permission denied até pra usuário logado.

## Fixes aplicados

- **M-070** `vw_municipio_centroide`: view security_invoker com média lat/lon de `tse_locais_votacao` (39.832/39.832 geocodados; 92/92 municípios RJ). Fonte de centroide pra qualquer UF. Grant authenticated; anon revogado.
- **M-071** grants: SELECT em `mv_espectro_por_zona` + `mv_espectro_zona` pra authenticated+service_role (anon segue bloqueado).
- **Frontend `espectro/index.tsx`**: query com colunas reais + join client-side com a view de centroides; dicionários PR removidos; `fitBounds` enquadra a UF da campanha; tooltip mostra CLASSE (classificacao) no lugar de PARTIDOS; erro não é mais engolido. `EspectroZona.tsx`: legenda dinâmica por UF (`EspectroLegenda uf=`), texto "votos 2024" corrigido pra "histórico TSE".
- Fix de sombra de tipo: `Map` (lucide) renomeado pra `MapIcon` (quebrava `new Map<>`).

## Validação (produção, 18/07 ~11h20)

- /espectro: **92 municípios mapeados**, círculos coloridos em todo o RJ, legenda "MUNICÍPIOS RJ".
- TOP ESQUERDA: Maricá -0.24, Niterói 0.54, Macaé 0.67. TOP DIREITA: Italva 2.64, Macuco 2.51, São Sebastião do Alto 2.44.
- RJ é majoritariamente centro-direita no índice (média 1.56) — coerente com 2022/2024.
- typecheck + build ok; deploy `vercel --prod --yes` da raiz; console sem erros de espectro.

## Observação de produto (pro Theo)

O índice hoje pondera TODOS os cargos do histórico TSE do município. Pra leitura "onde a esquerda/direita é forte" isso é aceitável (voto ideológico agregado), mas dá pra refinar por cargo no futuro (mesma técnica da M-066). Anotado como melhoria, não como bug.

## Estado geral do dia 18/07 (acumulado)

- M-066 a M-071 aplicadas e registradas no HANDOFF_AGENTES.md.
- calcular-scores: cargo escopado + percentil (18 ouro/46 prata/73 bronze/46 observar), fonte gravada.
- Ranking: 183 territórios com nomes reais. Dashboard: PIB/IRPF reais (Elite Econômica Niterói). Mapa tático ok. Espectro ok.
- Commits anteriores: 53cb25c, 9fea25f. Este checkpoint entra no próximo commit.

## Pendências (decisão Theo, inalteradas)

RESEND_API_KEY · CAPTCHA off · site_url localhost (C-4) · Natthalia arquivada · SP em pausa (regra 1).
