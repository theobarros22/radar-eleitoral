# G1 - Resultado do comparativo ANTES x DEPOIS (19/07/2026)

Executor: Fable (fila delegada pelo Theo). Aceite: Codex-Analista (ACEITO).
Adaptacao: modelo v2 gravado como `territorial_v2_real` (varchar(20); fix do gate documentado na M-081).

## Passo 1 - Sanidade da carga
linhas=183 municipios=92 aptos=12809126 comparecimentos=9893658 abstencoes=2915468 taxa=77.239134%
**GATE: PASS** (esperado 183/92/12809126/9893658)

## Passo 2 - RPC v2 sem sintetico
zonas=183 parecido_80_20=0 fonte_oficial=183 sem_presenca=0 comp_null=0 identidade_aptos_ok=183 anos=1 cd_eleicao=546-546
**GATE: PASS**

## Passo 3 - Scores pos-recalculo
zonas=183 municipios=92 v2=183 fonte_oficial=183 presenca_true=183 metodo_oficial=183 metodo_derivado_PROIBIDO=0 media=44.83 desvio=2.19
**GATE: PASS** (aceite: derivado=0, fonte=183, mun=92)

## Distribuicao classificacao
ANTES (v0): [('bronze', 73), ('prata', 46), ('observar', 46), ('ouro', 18)]
DEPOIS (v2): [('bronze', 73), ('prata', 46), ('observar', 46), ('ouro', 18)]

## Passo 4 - Delta por municipio (92 municipios; top 15 por |delta|)

| municipio | antes | depois | delta | class antes | class depois | presenca |
|---|---|---|---|---|---|---|
| ARRAIAL DO CABO | 45.74 | 45.78 | 0.04 | prata | prata | True |
| SÃO FRANCISCO DE ITABAPOANA | 49.00 | 49.04 | 0.04 | ouro | ouro | True |
| SANTO ANTÔNIO DE PÁDUA | 46.21 | 46.24 | 0.03 | prata | prata | True |
| MANGARATIBA | 45.41 | 45.44 | 0.03 | bronze | bronze | True |
| CARDOSO MOREIRA | 47.12 | 47.15 | 0.03 | prata | prata | True |
| PORCIÚNCULA | 49.18 | 49.21 | 0.03 | ouro | ouro | True |
| VALENÇA | 41.91 | 41.94 | 0.03 | observar | observar | True |
| QUEIMADOS | 46.84 | 46.81 | -0.03 | prata | prata | True |
| SÃO FIDÉLIS | 47.57 | 47.60 | 0.03 | ouro | ouro | True |
| SILVA JARDIM | 46.92 | 46.94 | 0.02 | prata | prata | True |
| VASSOURAS | 45.11 | 45.13 | 0.02 | bronze | bronze | True |
| LAJE DO MURIAÉ | 47.25 | 47.27 | 0.02 | prata | prata | True |
| PARAÍBA DO SUL | 44.54 | 44.56 | 0.02 | bronze | bronze | True |
| MACAÉ | 46.91 | 46.93 | 0.02 | prata | prata | True |
| ITALVA | 43.65 | 43.67 | 0.02 | observar | observar | True |

Resumo dos deltas: media=+0.01 mediana=+0.01 max=+0.04 min=-0.03; municipios que mudaram de classe: 0/92

Gates: P1=PASS P2=PASS P3=PASS

## Parecer do Codex-Analista

**Veredito: ACEITO.** O G1b fecha o problema de integridade: a presença usada no score passou a ser o comparecimento/abstenção oficial do TSE, com ano e eleição explícitos, sem 80/20 nem derivação perfil menos votos.

### Fundamentação com evidência

1. **Os três gates foram revalidados de forma independente com SELECT-only.** A carga tem 183 zonas/92 municípios, 12.809.126 aptos, 9.893.658 comparecimentos e 2.915.468 abstenções; em 183/183 linhas vale `aptos = comparecimento + abstenções`. A função implantada contém o join com `tse_comparecimento_zona`, filtros por ano e `cd_eleicao`, e não contém o literal `0.80`. Os 183 scores atuais estão em `territorial_v2_real`, e o catálogo contém esse modelo ativo.

2. **O delta quase nulo é matematicamente coerente com a fórmula, não indício de falha.** Seja `d` a diferença entre a taxa real de abstenção e os 20% sintéticos. Mantidos os outros componentes, a mudança no score composto é:

   `0,35*(15d) + 0,25*(-10d) - 0,15*(15d) = 0,5d`.

   Portanto, uma variação de 10 pontos percentuais na abstenção altera o score final em apenas **0,05 ponto**. No banco, a abstenção por zona varia de 14,74% a 31,35%; o intervalo teórico do delta é aproximadamente -0,026 a +0,057, compatível com o observado por zona (-0,03 a +0,05) e por município (máximo absoluto 0,04). A decomposição observada também fecha: IOC e risco variaram igualmente, IAT variou no sentido oposto, produzindo o cancelamento previsto.

3. **O snapshot ANTES não está contaminado por scores pós-075.** As 183 linhas estão rotuladas `territorial_v0`, todas no mesmo `calculado_em` (19/07/2026 12:21:20 UTC), não possuem nenhuma chave v2 (`ano_eleicao`, `presenca_oficial`, `comparecimento_metodo`, `taxaAbstencao` ou `taxaComparecimento`) e somam 25.861.225 em `explicacao.total_eleitores`. Esse total é exatamente 12.827.296 (perfil 2022) + 13.033.929 (perfil 2024), assinatura da soma multiano preservada pela M-061/M-067. O snapshot, portanto, representa de fato a fórmula v0 com 80/20 e eleitorado misturado, anterior à reconstrução por ano da M-075.

4. **A troca do eleitorado não ampliou o delta porque o CVP já estava saturado.** Os quatro insumos de votos ficaram idênticos em 183/183 zonas e o CVP permaneceu no piso `0,50` em 183/183 antes e depois. Assim, reduzir o denominador de 25,86 milhões misturados para 12,81 milhões oficiais não moveu esse componente.

5. **Zero mudança de classe também é coerente.** A classificação é por percentil (`calcular-scores/index.ts`, bloco de ordenação), o que fixa a distribuição de 183 zonas em 18 ouro, 46 prata, 73 bronze e 46 observar. Houve mudança de posição em 57 zonas, mas de no máximo 4 lugares; correlação dos ranks = 0,99988060 e nenhuma zona cruzou os cortes percentuais. Logo, 0/92 municípios com mudança de classe não é evidência de recálculo inoperante.

### Recomendações

- Manter `territorial_v2_real` aceito como fechamento do G1b. Este aceite valida **honestidade e linhagem do dado**, não a qualidade preditiva dos pesos.
- Abrir item separado de calibração/backtest: abstenção entra positivamente em IOC e risco e comparecimento entra em IAT; na composição atual esses efeitos quase se anulam. Se presença deve mudar decisões de campanha, os pesos/sinais precisam de hipótese de produto, backtest e novo comparativo antes x depois aprovado pelo Theo.
- Preservar `_audit_scores_beny_pre_080` como evidência até a consolidação do baseline/versionamento.
- Reconciliar o histórico formal: a consulta read-only em `supabase_migrations.schema_migrations` não encontrou 075/078/079/080/081 nem nomes equivalentes. Isso não invalida o recálculo confirmado, mas mantém o risco de drift R-P1-4 se as aplicações não forem registradas no baseline canônico.
