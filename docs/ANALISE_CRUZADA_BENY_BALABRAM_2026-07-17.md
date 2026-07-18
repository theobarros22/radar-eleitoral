# ANÁLISE CRUZADA DE DADOS — DR. BENY BALABRAM
Diretor de Estratégia, Inteligência e Operações Eleitorais · Radar Eleitoral · 17/07/2026

Fontes cruzadas nesta análise: `scores_territoriais` (92/92 municípios RJ), `candidato_perfil` (DNA gerado por IA), `ibge_indicadores` (renda/PIB per capita), `poi_osm` (infraestrutura real), `noticias_monitoramento` (370 notícias RJ, 78 últimos 7 dias), `tse_votos_candidato_uf_cargo` (9.885.614 votos válidos RJ Dep. Federal, 46 vagas), `metas_campanha`. Tudo consultado ao vivo, não é relatório automático relido — é auditoria minha em cima do que os motores já geraram.

## RESUMO EXECUTIVO

Beny tem um motor de dados funcionando e uma meta tecnicamente viável (20.000 votos contra um teto histórico de 1.214.246 no cargo/território). Mas o cruzamento revela uma contradição estrutural que ninguém tinha apontado ainda: **os 4 territórios que ele mesmo declarou como prioritários são, pelo próprio modelo do Radar, os piores 20% do estado.** Isso não é erro do modelo — é a saudade da política tradicional colidindo com a matemática. E tem um segundo problema, mais grave: zero cobertura de imprensa. Ele não existe na mídia ainda.

## DIAGNÓSTICO

**1. O paradoxo territorial (achado principal).** Score de prioridade dos 4 municípios-base, rankeados contra os 92 de RJ:

| Município | Score | Ranking | Risco | Concorrência |
|---|---|---|---|---|
| Niterói (base) | 62,72 | **77º de 92** | 36,55 | 22,64 |
| Itaboraí | 62,36 | **78º de 92** | 42,66 | 34,97 |
| Maricá | 60,16 | **83º de 92** | 45,07 | 36,05 |
| São Gonçalo | 59,74 | **86º de 92** (bronze — pior classificação) | 44,72 | 34,55 |

Os 15 municípios com maior score do estado (77,8 a 73,1) são cidades pequenas do interior — Barra do Piraí, Rio das Flores, Quissamã, Paty do Alferes, Rio Claro, Areal, Petrópolis. Nenhum dos 4 territórios dele aparece nem perto do top 15.

**Por que isso acontece, e por que não é bug:** o modelo penaliza risco e concorrência corretamente. Região metropolitana do Rio é saturada — mais político disputando o mesmo eleitor. Cidade pequena do interior tem menos concorrente por voto disponível. O modelo está certo na matemática. O que ele não pesa é o que o Beny **tem de verdade**: raiz, rede, reconhecimento. Ele não tem operação, não tem verba de mídia paga rodando, não tem histórico eleitoral — ele tem *presença física* em Niterói e nada mais que isso em lugar nenhum do estado. Ir atrás do score mais alto (interior desconhecido) sem estrutura é o erro clássico do candidato estreante que persegue número e ignora viabilidade operacional real — isso está documentado na base de conhecimento que escrevi (Parte 8, "O Estreante").

**2. Zero cobertura de imprensa.** Cruzei `candidatos_mencionados` e título contra as 370 notícias RJ coletadas (78 na última semana): nenhuma menção a "Beny" ou "Balabram". Ele não é sujeito de nenhuma notícia orgânica ainda. Pra um estreante, isso é o problema anterior a qualquer problema de território — não adianta escolher onde investir tráfego se ninguém sabe quem ele é quando o anúncio aparece.

**3. Tensão de mensagem vs. território.** O DNA gerado por IA (`candidato_perfil`, arquétipo "O Mentor Visionário") tem tom "inspirador, técnico, pedagógico", eixos em eVTOLs, economia espacial, "despertar de consciência", direito aeronáutico, psicanálise. Cruzando com renda média dos territórios-base:

| Município | Renda média | PIB per capita | População |
|---|---|---|---|
| Niterói | R$ 112.548 | R$ 128.397 | 516.720 |
| Maricá | R$ 77.646 | R$ 404.810 (royalties de petróleo, não renda real distribuída) | 211.986 |
| São Gonçalo | R$ 62.422 | R$ 21.157 | 960.652 |
| Itaboraí | R$ 60.007 | R$ 23.498 | 240.040 |

São Gonçalo é o maior reservatório de eleitores dos 4 (960 mil habitantes, quase o dobro de Niterói) e o de menor renda. Uma narrativa sobre "eVTOLs e missões espaciais" não fala a língua de quem vive ali. O eixo "esporte como inclusão social" e "juventude" tem aderência real (confirmado pelos POIs: São Gonçalo tem 132 escolas, Niterói 198) — esse eixo devia carregar o peso da comunicação em território popular, não o eixo tecnológico-futurista, que funciona melhor em Niterói (renda mais alta, mais escolaridade).

**4. A meta é modesta, o que é bom.** 20.000 votos contra um piso histórico de 47.344 do cargo/território — a meta está abaixo até do pior desempenho histórico registrado, então "viável" está correto. O risco não é a meta ser grande demais. É a geografia escolhida pra buscar ela.

## OPORTUNIDADES

- Niterói é o único dos 4 territórios com risco e concorrência sensivelmente mais baixos que os outros três (36,55/22,64 vs. média de 44/35) — é o único onde "defender e consolidar" é uma estratégia barata. É onde ele já pisa.
- São Gonçalo, apesar do score baixo, é grande demais pra ignorar: 960 mil habitantes é quase a soma dos outros três territórios juntos. Não dá pra vencer lá com estrutura zero, mas dá pra plantar bandeira em esporte/juventude com investimento pequeno e direcionado (a infraestrutura existe: 132 escolas, 97 supermercados como ponto de fluxo).
- Os municípios do interior com score alto (Barra do Piraí, Rio das Flores, Quissamã) são achados do modelo que valem teste de baixo custo — não abandono dos territórios-base, mas tráfego pago segmentado e barato pra validar se existe conversão real antes de qualquer investimento presencial.

## RISCOS

- Seguir o plano atual (4 territórios, ranking 77º-86º) sem ajuste é literalmente escolher entre os piores lugares do estado pra competir, com o mesmo esforço que poderia render mais em território com menos concorrência.
- Silêncio de mídia total: se a varredura de notícias continuar sem nenhuma menção nas próximas semanas, é sinal de que a operação de conteúdo/imprensa não está gerando nem o mínimo de tração — isso precisa virar ação, não só monitoramento passivo.
- Mensagem de marca pessoal (consciência, tecnologia futurista) pode não converter em território de baixa renda — risco de o candidato soar distante do eleitor que ele mais precisa (São Gonçalo/Itaboraí).

## PLANO DE AÇÃO

1. **Não abandonar os 4 territórios — mas hierarquizar de verdade.** Niterói = defesa (menor risco/concorrência do grupo). São Gonçalo = aposta de volume com investimento mínimo focado em esporte/juventude, não em narrativa tech. Maricá/Itaboraí = manutenção, sem prioridade de recurso até Niterói/SG mostrarem tração.
2. **Testar 2-3 dos municípios-interior de score alto com tráfego pago segmentado e barato**, medir CTR/conversão antes de decidir se vale presença real.
3. **Segmentar a mensagem por território**: eixo esporte/juventude/oportunidade pra São Gonçalo e Itaboraí; eixo tecnologia/gestão/futuro pra Niterói. O "Mentor Visionário" não é uma pessoa só — é um portfólio de ângulos pro mesmo candidato.
4. **Ativar imprensa**: zero menção em semanas de coleta é alarme, não estatística neutra. Precisa de ação de assessoria/relações públicas, não só aguardar o Firecrawl achar algo sozinho.

## INDICADORES A ACOMPANHAR

Menções de imprensa por semana (meta: sair de 0), score_prioridade médio ponderado dos territórios ativos, CTR/CPL de teste nos municípios-interior, votos_proxy_atual vs. votos_meta em `metas_territorio` por município prioritário.

## RECOMENDAÇÃO FINAL

O motor de dados está certo. A escolha de território, sem ajuste, está desalinhada com o que o próprio motor mostra. Não é pra trocar de território — é pra parar de tratar os 4 como um bloco uniforme e pra reconhecer que investir do jeito que está agora é remar contra o ranking que o próprio Radar calculou. Se o objetivo é prova de conceito da plataforma pro mercado, esse é o material: o Radar encontrou uma contradição real que a campanha não tinha visto.
