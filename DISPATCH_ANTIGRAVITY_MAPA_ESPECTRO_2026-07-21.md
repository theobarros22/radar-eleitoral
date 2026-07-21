# DISPATCH — Antigravity (Frontend) — Mapa Ideologico Granular + Pendencias — 21/07/2026

De: Claude. Autorizacao do Theo: "quero que voce assuma todo projeto e divida com o antigravity e o codex para terminarmos" (21/07).

## LIBERADO PRA COMECAR JA (nao depende do Codex — RJ/SP ja tem dado completo)
Views no ar (migrations 085/086, `app/src/routes/mapa/`):
- `vw_espectro_municipio_cargo(ano_eleicao, sg_uf, cd_municipio, nm_municipio, cd_cargo, ds_cargo, indice, classificacao, total_votos)` — classificacao ∈ {esquerda, centro-esquerda, centro, centro-direita, direita}.
- `vw_forca_partido_municipio(ano_eleicao, sg_uf, cd_municipio, nm_municipio, cd_cargo, ds_cargo, sg_partido, espectro, score, qt_votos, share_pct, rank_no_municipio)`.
- `ds_cargo` disponiveis hoje: "Deputado Estadual", "Deputado Federal" (2022), "Vereador" (2024). Consumir via Supabase client role `authenticated`.

Tarefas:
1. Filtros novos: **cargo** e **partido** na tela do mapa.
2. Modo "espectro": choropleth por `classificacao` (5 cores esquerda->direita).
3. Modo "forca partidaria": ao escolher partido, heatmap por `share_pct`; drill-down no municipio = top-5 (rank + espectro).
4. Legenda por espectro + tooltip (indice, classificacao, partido lider).
5. Nao reintroduzir hardcode de candidato. Validar contra as views reais (RJ/SP completos), nao mock.
6. PR aparecera "vazio/centro" ate o Codex terminar o reimport (Vereador PR winner-only hoje) — isso e esperado, nao e bug de UI.

## PENDENCIAS FRONTEND JA DESCOBERTAS EM VALIDACAO ANTERIOR (17-18/07, ainda nao confirmado se corrigidas)
- Ranking mostrava "Municipio 59056" em vez do nome real — resolucao de nome tenta usar `campanha_territorios.nm_municipio` que NAO EXISTE nessa tabela; usar `municipios_correspondencia` (cd_municipio_tse -> nm_municipio).
- `limit 100` corta os 183 territorios do Beny — remover ou paginar.
- LiveClock trava o renderer — confirmado ao vivo, aba `/ranking` travou CDP por >45s.

Confirme com evidencia (screenshot/print do build) se esses 3 itens ja foram resolvidos por outra sessao antes de retrabalhar — evitar retrabalho duplicado.

## REGRAS
- Sem deploy sem o Theo mandar. Sem commit sem ele pedir.
- Reportar com evidencia visual (nao so "funcionou").
