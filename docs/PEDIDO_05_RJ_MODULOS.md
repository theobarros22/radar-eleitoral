# PEDIDO 05 — RJ completo: mapa (coordenadas) + notícias

Autorizado pelo Theo em 10/07/2026. Foco total no RJ (SP segue em pausa).
Validador: Claude (nenhuma etapa fecha sem validação independente no banco).

## ETAPA 1 — Coordenadas dos locais de votação RJ (mapa/calor/raio)

Causa raiz JÁ CORRIGIDA pelo Claude: `transformar_locais()` em `app/scripts/importar_estados_tse.py`
não lia `nr_latitude`/`nr_longitude` do CSV do TSE (gravava NULL). Patch aplicado no working tree
(inclui descarte de -1 e coordenadas fora do Brasil). NÃO reescrever o patch.

Execução:
1. Baixar `eleitorado_local_votacao_2024.zip` pra `E:\RADAR ELEITORAL\tse_zips\` (mesmo padrão do PEDIDO 04: cache local primeiro).
2. Limpar RJ da tabela (evita duplicata no upsert sem chave única):
   DELETE FROM tse_locais_votacao WHERE sg_uf='RJ'  (em lotes via ctid se passar de 100k)
3. `py app/scripts/importar_estados_tse.py --ufs RJ --tabelas locais`
4. Fallback: locais que restarem sem coordenada → `py app/scripts/geocodificar_centroides.py --uf RJ` (IBGE, gratuito, centroide municipal).

Validação (Claude): % de locais RJ com coordenada real (meta: >90% antes do fallback), amostra de pontos dentro do polígono do RJ.

## ETAPA 2 — Notícias RJ

Estado atual: 0 notícias RJ (só PR:192 + BR:100), coleta parada desde 28/06, 0 processadas por IA.

1. Cadastrar fontes RJ em `fontes_monitoramento` (G1 RJ, O Globo/Extra RJ, O Dia, Band RJ, diários regionais — incluir Maricá/região dos Lagos por causa do cliente Ricardinho).
2. Adicionar termos RJ em `monitored_terms` (nomes de candidatos quando cadastrados, temas locais).
3. Reativar o job de coleta (identificar por que parou em 28/06 — `monitoring_jobs` está vazio).
4. Ligar o processamento IA (`processado_ia`/`resumo_ia`/`sentimento` nunca rodaram — verificar edge function correspondente).

Validação (Claude): notícias RJ chegando com `coletado_at` recente + campos IA preenchidos.

## Fora deste pedido (dependem do Theo)
- Cadastro da campanha do Ricardinho (checklist de 18 itens já enviado ao Theo).
- Scores RJ + refresh do agregado município/partido: rodar DEPOIS da campanha cadastrada e da Etapa 1.

## Regras
As mesmas de sempre: lotes, ctid, nada de mexer em views/funções/grants/policies, uma etapa por vez.
