# ESTRATÉGIA DE DIVULGAÇÃO E TRÁFEGO PAGO — DOBRADA BENY BALABRAM × ARTHUR MONTEIRO
Radar Eleitoral · Dr. Beny Balabram (Dep. Federal, RJ, Solidariedade 7744) · 17/07/2026

Fontes: `scores_territoriais`, `campanhas`, `tse_candidatos`, `ibge_indicadores`, `noticias_monitoramento`, perfil oficial ALERJ do Arthur Monteiro, Portal Política (dado eleitoral 2022).

## RESUMO EXECUTIVO

A dobrada não move voto por mecânica eleitoral — move por visibilidade emprestada. Achei o dado que muda o plano: **Duque de Caxias, a base do Arthur, é o município nº1 de 92 no próprio ranking de prioridade do Beny** — score 70,97, risco 27,82, concorrência 20,39. Menor risco e menor concorrência que Niterói, a base dele. Hoje: zero. Nenhuma notícia, nenhum Instagram de campanha, nenhuma menção, nenhum tráfego. É o maior ativo não-explorado da campanha inteira, e ele só existe por causa da dobrada.

## PARTE 1 — ANÁLISE DE DADOS: A DOBRADA

**1. Quem é o Arthur, dado real.** Arthur Carvalho Monteiro, deputado estadual, eleito 2022 com **29.968 votos** pela coligação UNIÃO (dado TSE via Portal Política — o banco do Radar tem um bug que vou reportar abaixo). Base: Duque de Caxias, onde foi vereador dois mandatos antes de subir pra ALERJ. Trocou de partido em abril/2026: hoje é **Solidariedade — o mesmo partido do Beny.** Isso é optics, não é o motivo da dobrada funcionar.

**2. Não existe pooling mecânico de voto.** Dep. Estadual e Dep. Federal são quocientes eleitorais separados. Mesmo estando no mesmo partido agora, o voto do eleitor do Arthur em 2026 não soma matematicamente pro Beny — quociente partidário só pool dentro do mesmo cargo. Transferência de voto numa dobrada é **100% comportamental**: fidelidade ao "padrinho político", associação de imagem, indicação de boca a boca. Taxa de conversão típica de dobrada bem feita (referência de mercado político, não é garantia): 10-30% da base do aliado. Isso significa, no cenário mais otimista sobre os ~30 mil votos do Arthur em DdC, algo entre 3.000-9.000 votos — não os 30 mil inteiros. Trate qualquer número maior que isso como propaganda interna, não como plano.

**3. O achado que muda a prioridade.** Comparando os 5 territórios agora (4 originais + Duque de Caxias):

| Município | Score | Ranking (de 92) | Risco | Concorrência | Papel |
|---|---|---|---|---|---|
| **Duque de Caxias** | **70,97** | **1º** | **27,82** | **20,39** | Novo — via dobrada |
| Niterói (base) | 62,72 | 77º | 36,55 | 22,64 | Defesa |
| Itaboraí | 62,36 | 78º | 42,66 | 34,97 | Manutenção |
| Maricá | 60,16 | 83º | 45,07 | 36,05 | Manutenção |
| São Gonçalo | 59,74 | 86º | 44,72 | 34,55 | Aposta de volume |

Duque de Caxias não é só melhor que os 4 territórios-base — é o melhor município do estado inteiro pro modelo do Beny, e ele não tem presença nenhuma lá. Pop. 866.347 (maior que os 4 territórios-base somados exceto São Gonçalo), renda média R$58.855 — perfil parecido com São Gonçalo, mas com risco e concorrência bem menores porque o Arthur já limpou o terreno político lá.

**4. Bug de dado que preciso reportar.** `tse_candidatos.qt_votos_nominais` está zerado pra **100% das linhas de RJ, em todos os cargos e anos** (1.083 candidatos a Dep. Federal 2022, 1.639 a Dep. Estadual 2022, 16.813 a Vereador 2024 — todos com soma de votos = 0). Não é falha de busca por nome, é falha de import na coluna inteira — a tabela virou um cadastro de candidatos sem dado de voto nenhum. Isso não afeta só essa análise: qualquer função que use essa tabela pra montar dossiê de candidato individual (`fn_dossie_candidato`, por exemplo) está rodando sem número de voto histórico real. Reporto, não conserto sem sua aprovação — é dado, não segurança, mas é P1 de produto.

**5. Risco narrativo.** Arthur venceu em 2022 pela União, trocou pra Solidariedade em abril/2026 — pouco antes da eleição. Adversário pode narrar "aliança de conveniência" ou "sem partido fixo". Contra-narrativa correta: ele é de Duque de Caxias há três mandatos, o partido mudou, o território e o trabalho não.

## PARTE 2 — ESTRATÉGIA DE NOTORIEDADE (MÍDIAS SOCIAIS)

**Ponto de partida real** (não maquiado): campanha do Beny tem **zero infraestrutura digital própria**. `links_redes` no cadastro só tem Instagram *pessoal* (@benybalabram) e uma página do Facebook — sem Instagram de campanha, sem Twitter/X, sem TikTok, sem YouTube, sem site. Zero conexão com Metricool/Windsor pra medir qualquer coisa. Zero menção em 370 notícias RJ coletadas nas últimas semanas. Ele não existe publicamente como pré-candidato ainda — existe como autor de livro de espiritualidade (achado joia: reforça o arquétipo "Mentor Visionário" já mapeado no DNA gerado por IA, mas também é risco se não for editado pra linguagem de político).

**Restrição legal que governa tudo isso**: propaganda eleitoral antecipada (pedido explícito de voto) é proibida até **16/08/2026**. Isso não é detalhe — é a mesma regra que a Sinal Verde (irmã de produto do Radar) existe pra fiscalizar. Todo conteúdo até lá é institucional/pessoal, não pode ter "vote em mim".

**Funil de notoriedade, 2 fases:**

*Fase 1 — Atenção e Associação (agora até 16/08).* Objetivo: existir. Conteúdo institucional — quem é Beny, o que ele defende, aparições públicas com Arthur (crédito emprestado sem pedir voto: "conversando com o deputado Arthur Monteiro sobre [pauta]"). Cadência mínima: 3 posts/semana, 1 reel/semana. Sem isso, tráfego pago em agosto não converte — ninguém compra o que nunca viu.

*Fase 2 — Conversão (16/08 em diante).* CTA explícito de voto, número 7744, cruzamento direto com a marca do Arthur em Duque de Caxias.

**Segmentação de mensagem por território** (mantendo o eixo já mapeado na análise cruzada anterior):

| Território | Eixo de mensagem | Formato prioritário |
|---|---|---|
| Duque de Caxias | Esporte/juventude/oportunidade + dobrada com Arthur | Reels de rua, aparição conjunta, depoimento de liderança local |
| São Gonçalo | Esporte/juventude/oportunidade | Reels, carrossel de dado local |
| Niterói | Tecnologia/gestão/futuro | Conteúdo mais elaborado, entrevista, formato "autoridade" |
| Itaboraí/Maricá | Manutenção, sem prioridade de formato | Repost/aproveitamento do que for gerado pros outros 3 |

**3 hooks de exemplo pra abrir a fase Duque de Caxias** (framework AIDA, tom técnico/autoridade com ponte emocional):
1. "O deputado que mais entregou por Duque de Caxias nos últimos 8 anos me chamou pra conversar. Isso muda o que eu vou fazer em Brasília."
2. "Duque de Caxias tem quase 1 milhão de pessoas e nenhum deputado federal olhando de perto. Isso vai mudar."
3. "Perguntei pro Arthur Monteiro o que Duque de Caxias mais precisa em Brasília. A resposta não foi o que eu esperava."

## PARTE 3 — ESTRATÉGIA DE TRÁFEGO PAGO

Orçamento total de campanha cadastrado: **R$100.000**. Não recomendo mais que 25-30% disso (R$25-30k) em tráfego pago digital total — o resto precisa cobrir estrutura física, que numa dobrada em Duque de Caxias importa tanto quanto o anúncio.

**Fase 1 (agora–16/08) — Awareness, sem pedido de voto, orçamento baixo (~R$5-8k):**
- Meta Ads (Instagram/Facebook) exclusivamente — é onde ele já tem presença pessoal pra puxar prova social.
- Objetivo de campanha: alcance + engajamento, não conversão (não há CTA de voto ainda).
- Segmentação geográfica prioritária: **Duque de Caxias primeiro** (validar a tese da dobrada antes de qualquer coisa), Niterói em paralelo (defesa de base).
- Teste de baixo custo nos municípios-interior de score alto já identificados na análise anterior (Barra do Piraí, Rio das Flores, Quissamã) — mede CTR antes de decidir presença real.

**Fase 2 (16/08 em diante) — Conversão, orçamento concentrado (~R$18-22k):**
- Prioridade de verba por território: Duque de Caxias > Niterói > São Gonçalo > interior validado > Itaboraí/Maricá.
- Estrutura de campanha: uma campanha por território, não uma campanha genérica pro estado — a mensagem já é segmentada (Parte 2), o anúncio tem que seguir.
- Criativo específico dobrada rodando só em Duque de Caxias, geotarget fechado no município.
- Lookalike audience a partir de quem engajar com o conteúdo do Arthur, se ele topar compartilhar audiência/base.

**KPIs de acompanhamento:**
- Menções de imprensa/semana (meta: sair de 0 — ainda não saiu).
- CTR e CPL segmentado por território, com Duque de Caxias isolado pra validar a tese da dobrada com dado, não com achismo.
- Taxa de engajamento em conteúdo conjunto com Arthur vs. conteúdo solo do Beny — se o conjunto não performar sensivelmente melhor, a dobrada não está funcionando na prática, só no papel.
- `score_prioridade` já existe pra 92/92 — cruzar toda semana com CPL real pra ver se o modelo bate com custo de conversão de verdade.

## PLANO DE AÇÃO

1. **Agora**: criar Instagram de campanha (separado do pessoal) — zero infra é o bloqueio antes de qualquer verba.
2. **Esta semana**: 1ª aparição pública/conteúdo conjunto com Arthur em Duque de Caxias, institucional, sem pedido de voto.
3. **Até 16/08**: cadência de notoriedade nos 5 territórios (3 posts/semana + 1 reel), R$5-8k em Meta Ads de alcance, validação dos municípios-interior.
4. **16/08 em diante**: liga o pedido de voto, sobe verba pra R$18-22k concentrada por prioridade territorial.
5. **Toda semana**: cruzar CPL real vs. `score_prioridade` do modelo, decidir realocação de verba com dado, não com instinto.

## RECOMENDAÇÃO FINAL

O ativo real dessa dobrada não é o voto do Arthur — é o território que ele já limpou e que o Beny nunca pisou. Tratar isso como "ganhar voto emprestado" é o erro; tratar como "abrir o melhor mercado do estado com um sócio que já tem a porta aberta" é o plano certo. Mas hoje não existe estrutura digital nenhuma pra capturar isso — antes de qualquer real em tráfego pago, resolve a Parte 2 (existir online). Anúncio sem conteúdo pra sustentar é queimar orçamento com CPL alto e conversão zero.
