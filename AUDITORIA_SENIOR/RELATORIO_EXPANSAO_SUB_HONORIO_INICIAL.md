# Relatório inicial de expansão — Sub Honório

Data da leitura: 21/07/2026.

## Base observada

Campanha atual: Gilmar Honório de Lima, conhecido como Sub Honório, pré-candidato a deputado estadual pelo Rio de Janeiro em 2026, pelo DC. O número eleitoral de 2026 ainda não está definido.

Histórico eleitoral auditado: candidato a vereador do município do Rio de Janeiro em 2024, pelo DC, com o número 27999. Obteve 3.889 votos nominais, distribuídos em 49 zonas eleitorais.

Zonas com maior votação: Zona 182, com 373 votos; Zona 180, com 176; Zona 9, com 144; Zona 238, com 114; e Zona 185, também com 114.

O valor anterior de 5.050 votos em 60 zonas foi descartado. O agregado `tse_votos_zona_candidato` utilizava o número de urna como identificador, fazendo com que candidaturas de outros municípios que também usaram o número 27999 fossem somadas ao resultado de Sub Honório.

Fonte canônica: votação nominal por seção, filtrada pelo identificador ou nome completo do candidato e pelo município do Rio de Janeiro.

## Correção estrutural pendente

`tse_votos_zona_candidato` não pode identificar candidatura apenas por número de urna. A chave recomendada é `ano_eleicao`, `nr_turno`, `sg_uf`, `cd_municipio`, `cd_cargo` e `sq_candidato`; o número deve permanecer somente como atributo.

Antes de liberar relatório definitivo, o Radar deverá validar colisões de número e conferir: soma por seção = soma por local = soma por zona = total municipal. Cada indicador deverá expor fonte, filtro territorial, cargo, ano, turno e candidato.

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
