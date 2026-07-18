# ANTIGRAVITY DISPATCH — FRENTE FRONTEND 18/07 (v2)

**Status backend:** Claude fechou M-066/067 + calcular-scores redeployado. Beny tem 183 zonas com distribuição real (18 ouro / 46 prata / 73 bronze / 46 observar), todas com `explicacao.fonte`. Ranking em produção JÁ mostra zonas reais. Sua vez de fechar o frontend.

**Autorização Theo:** "elimine todos esses bugs, 100% operacional custe o que custar."

## A-1: LiveClock congela o renderer (CRÍTICO — confirmado ao vivo)

**Evidência:** aba de /ranking/ travou o CDP por >45s hoje (renderer frozen). Não é só perf cosmética.
**Arquivo:** componente LiveClock (warroom/ranking) — setInterval + setState re-renderiza a árvore inteira.
**Fix:** useRef + atualização direta de `innerText` no efeito; cleanup no unmount. Mesma exibição/formato.
**Validação:** React DevTools — render count estável com relógio rodando.

## A-2: PIB R$ 0,00 / IRPF "NÃO CONECTADO" no dashboard

**Evidência:** dashboard do Beny (Niterói) mostra "PIB PER CAPITA R$ 0,00" e "RENDA MÉDIA NÃO CONECTADO".
**Causa raiz (direção do Claude):** `useSocioeconomico.ts` consulta `municipios_correspondencia` com anonClient; a policy (M-059) só permite `authenticated`. Trocar pra userClient (sessão logada).
**Validação:** dashboard do Beny mostrando PIB/renda reais de Niterói + console sem "Município IBGE não encontrado".

## A-4 (NOVO): Nome do município no ranking — "Município 59056"

**Evidência:** produção agora lista "Município 59056 - Zona 60" etc.
**Causa raiz (já diagnosticada):** `useTerritoriosReais.ts` monta o mapa de nomes com `campanha_territorios.nm_municipio` (coluna que NÃO EXISTE — mesmo bug do Maricá) e com `ibge_municipios` (chaveada por código IBGE). Os scores usam `cd_municipio` TSE (ex.: 58335 = código TSE).
**Fix:** resolver nomes via `municipios_correspondencia` (`cd_municipio_tse` → `nm_municipio`), client autenticado (policy M-059 exige authenticated).
**Validação:** ranking mostrando NITERÓI, DUQUE DE CAXIAS etc. nos 183 territórios.

## A-5 (NOVO): Ranking corta em 100 de 183 territórios

`useTerritoriosReais(limit = 100)` — a página de ranking mostra "100 TERRITÓRIOS" e zera o card OBSERVAR (os 46 observar são o fundo da lista). Subir limit pra 250 (ou paginar).

## A-3: Validação visual final

Depois de A-1/A-2/A-4/A-5: abrir dashboard + ranking + mapa do Beny em produção, screenshot, conferir com o banco (183 zonas, 18 ouro). Reportar com evidência.

## REGRAS

- Nenhuma migration (backend fechado — M-066/067 já aplicadas).
- Client autenticado pra tabelas com policy authenticated (municipios_correspondencia, tse_eleitores_zona, tse_votos_zona_candidato).
- Cada tarefa: descrição + evidência (diff/screenshot/console) + status.
- Deploy: `vercel --prod --yes` a partir da RAIZ do repo (nunca de app/).
