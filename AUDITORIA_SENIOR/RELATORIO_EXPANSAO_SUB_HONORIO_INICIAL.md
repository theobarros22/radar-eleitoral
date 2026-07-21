# Relatório inicial de expansão — Sub Honório

Data da leitura: 21/07/2026. Fonte: agregados públicos TSE já carregados no Radar.

## Base observada

- Campanha: Gilmar Honório de Lima (Sub Honório), DC, nº 27999, deputado estadual.
- Histórico próprio auditado: 3.889 votos para vereador no Rio de Janeiro em 2024, distribuídos em 49 zonas.
- Maiores zonas de 2024: 182 (373 votos), 180 (176), 9 (144), 238 (114) e 185 (114).
- Correção: o agregado `tse_votos_zona_candidato` retornava 5.050 porque a sua chave usa o número de urna; em 2024, o nº 27999 também pertence a candidaturas de outros municípios. A fonte por seção, filtrada pelo nome do candidato, é a referência deste relatório.

## Expansão inicial (TSE 2022, deputado estadual)

| Cidade | Zonas | Votos DC | Participação DC | Concentração média do maior candidato | Leitura |
|---|---:|---:|---:|---:|---|
| Niterói | 4 | 647 | 0,198% | 6,80% | Teste prioritário: concorrência territorial menos concentrada. |
| São Gonçalo | 7 | 1.059 | 0,204% | 28,64% | Segunda frente: maior volume, mas concorrência mais forte. |
| Itaboraí | 2 | 319 | 0,231% | 41,35% | Frente exploratória: alta concentração concorrencial. |

Zonas iniciais de observação pela participação DC: São Gonçalo 69 e 135; Niterói 71 e 199; Itaboraí 104 e 151.

## Decisão operacional

1. Validar a mensagem digital primeiro em Niterói.
2. Replicar apenas as peças com resposta real em São Gonçalo.
3. Manter Itaboraí em teste controlado até haver evidência de custo e resposta comparáveis.

## Limites

O histórico municipal de 2024 não é projeção direta para deputado estadual em 2026. A presença do DC nos três municípios é baixa; o modelo deve depender de desempenho próprio, conteúdo, lideranças e métricas reais da campanha, não de transferência partidária presumida. Nenhuma recomendação usa perfil individual de eleitores.
