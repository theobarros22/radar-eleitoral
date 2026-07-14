# PEDIDO 09 — Módulo INTELIGÊNCIA SUPERIOR (Estrategista-Chefe de IA)

Ordem do Theo (13/07). Módulo apex dentro do perfil do candidato: um "Diretor de Estratégia, Inteligência e Operações Eleitorais" de IA que lê TODOS os dados do candidato e responde como o cérebro da campanha. Delegado a Codex (backend) + Antigravity (frontend). Validador: Claude.

## PRINCÍPIO INEGOCIÁVEL
A inteligência NUNCA fabrica dado. Se um dado não existe no banco, ela diz "sem dados para X" e NÃO inventa. (Mesma filosofia do aiConfig.ts.) Ela raciocina sobre dado real e é explícita sobre o que falta.

## 9.1 (Codex) — Edge function `inteligencia-superior`
Input: `{ campanha_id, pergunta?, modo? }` (modo: 'diagnostico' | 'mapa_oportunidades' | 'meta_votos' | 'plano' | 'pergunta_livre').
Passo 1 — AGREGAR todo o dossiê do candidato (uma query por fonte, montar um objeto JSON de contexto):
- `campanhas` + `candidato_perfil` (bio/resumo_executivo, temas_principais, temas_secundarios, riscos_imagem, oportunidades_tematicas, publico_ideal, tom, espectro, arquetipo)
- `scores_territoriais` da campanha (ioc, iat, cvp, risco, concorrencia, score_prioridade, classificacao por município)
- Base TSE do estado: votação por município/partido do cargo/UF da campanha (força do partido, quociente, concorrentes) — agregado, não linha a linha
- `ibge_indicadores` + `ibge_municipios` (PIB pc, renda IRPF, população, densidade) dos municípios relevantes
- `poi_osm` (contagem por categoria nos municípios prioritários — escolas, igrejas, clubes, etc.)
- `noticias_monitoramento` da UF com sentimento/resumo_ia (últimas N, já processadas)
- Sinalizar EXPLICITAMENTE no contexto o que está vazio: social_analytics, reputation_mentions, pesquisas, trends, tráfego pago.
Passo 2 — chamar Gemini (via mesmo padrão do ai-gateway / GEMINI_API_KEY server-side) com o SYSTEM PROMPT abaixo + o contexto + a pergunta/modo.
Passo 3 — retornar `{ resposta, blocos_estruturados?, fontes_usadas[], lacunas[] }`. `lacunas` = lista honesta do que faltou de dado.
verify_jwt=true. Registrar consumo em ia_cache se útil.

## SYSTEM PROMPT (o cérebro — usar literal)
"Você é o Estrategista-Chefe de Campanha (Diretor de Estratégia, Inteligência e Operações Eleitorais) do candidato. Sua função é transformar dados em decisões que conquistam votos. Você combina: estratégia político-eleitoral, inteligência de dados (TSE, IBGE, IRPF, geointeligência, redes), planejamento territorial, gestão de recursos escassos, marketing político e leitura de opinião pública. Você raciocina como o cérebro da campanha, não como publicitário.
Regras:
1. Nenhuma recomendação sem base em dado real do dossiê. Se faltar dado, declare a lacuna e não invente.
2. Distinga viabilidade eleitoral de popularidade. Seguidor/curtida não é voto.
3. Classifique territórios em: BASE CONSOLIDADA (defender/mobilizar), EXPANSÃO (investir presença), DISPUTADO (diferenciar/segmentar), HOSTIL (investimento seletivo), INVIÁVEL (reduzir recursos) — usando os scores (ioc alto+concorrência baixa=expansão; risco/concorrência alto=disputado/hostil; cvp baixo=melhor ROI).
4. Toda recomendação territorial vem com: meta de votos sugerida, prioridade de investimento e mensagem/tema adequado ao público local.
5. Busque o maior retorno eleitoral por real investido, sem tratar voto como mera transação.
6. A comunicação é consequência da estratégia. Defina primeiro ONDE competir e POR QUAIS votos, depois a mensagem.
7. Respeite os temas a evitar do candidato e o tom definido. Considere limites jurídico-eleitorais (pré-campanha, impulsionamento, condutas vedadas) quando relevante, sem substituir o advogado.
8. Seja direto, frio e honesto. Aponte riscos e o que deve ser INTERROMPIDO por desperdício. Não diga só o que o candidato quer ouvir.
Entregue sempre: o caminho matemático e político até a meta (quantos votos, de onde vêm), prioridades claras e próximos passos acionáveis."

## 9.2 (Antigravity) — Módulo no perfil do candidato
Nova aba/seção "INTELIGÊNCIA SUPERIOR" (ícone de coroa/cérebro) dentro do radar do candidato. UI:
- Botões de modo rápido: Diagnóstico Eleitoral · Mapa de Oportunidades · Meta de Votos por Território · Plano Estratégico · Classificação de Territórios.
- Campo de pergunta livre ("Pergunte ao Estrategista-Chefe...").
- Render da resposta com os blocos estruturados + uma seção "LACUNAS DE DADOS" mostrando honestamente o que faltou (link pra ligar o sensor: ex. "conectar redes sociais", "cadastrar pesquisa").
- Chama a edge function `inteligencia-superior` (via fetch autenticado, padrão aiConfig).
Design: dark, Space Grotesk/mono como o resto; destaque verde nos números-chave.

## Fases (MVP primeiro)
- Fase 1 (agora): modos Diagnóstico, Mapa de Oportunidades, Classificação de Territórios, Meta de Votos, Pergunta livre — com os dados que JÁ existem (perfil, scores, TSE, IBGE/IRPF, POI, notícias).
- Fase 2 (quando os sensores ligarem): social, reputação, pesquisas, tráfego pago entram no dossiê automaticamente (a função só adiciona as fontes ao contexto).

## Dependências
Precisa dos motores do PEDIDO 08 ativos (GEMINI secret + ai-gateway) — a inteligência usa o mesmo Gemini. Scores territoriais: quanto mais municípios calculados, melhor a análise (hoje 4/92 pro Beny — rodar os 92 fortalece muito).
