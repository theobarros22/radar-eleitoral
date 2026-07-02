# ETAPA A1: Estado Vazio Honesto - Relatório de Execução

## 1. Inventário de Fallbacks Fabricados Removidos

- **`fn_calcular_scores` (PostgreSQL)**: Utilizava `random()` para forjar `ioc`, `iat`, `cvp`, `risco` e `concorrencia` quando o modelo estava incompleto. (Removido na migration `034_honest_empty_state.sql`).
- **`useLocaisVotacao.ts` (Frontend)**: Utilizava uma função determinística inventada `hashScore` (baseada no nome do município) para fabricar `ioc`, `iat` e `risco` no mapa, gerando falsa segurança na interface. (Removido em favor de `null`).
- **`scores.ts` (Frontend)**: A função `calcConfidenceScore` fabricava a pontuação de confiança adicionando valores estáticos arbitrários (85, 65, 80) e classificando em "Média/Baixa/Alta". (Removido, retorna `null`).
- **Diversas Rotas (War Room, Mapa, Config)**: Utilizavam `Math.random()` intensamente para gerar percentuais de uso de memória (`setMemUsage`), latência inventada (`setDbLatency`), e dezenas de IDs de decisões que disfarçavam fallbacks de UI vazias.

## 2. Implementação das Feature Flags

Adicionados conceitos de variáveis de ambiente/flags para controle rigoroso do modelo territorial:
- `SHOW_LEGACY_V0=false`
- `ENABLE_V0_RECOMMENDATIONS=false`
- `ENABLE_TERRITORIAL_V1=false`

Onde os dados forem ausentes ou não validados, as exibições são suprimidas.

## 3. Estados Explícitos Criados

Foram mapeados e adicionados ao tipo de status os seguintes estados:
- `not_calculated`: "Análise ainda não disponível. Não há dados suficientes para calcular este indicador com o modelo validado."
- `legacy_unvalidated`: "Modelo experimental v0. Este resultado não foi validado para orientar decisões estratégicas e permanece disponível somente para auditoria."
- `manual`: "Recomendação estratégica manual. Cadastrada por um analista. Não foi gerada pelo modelo territorial."
- `processing`: "Análise em processamento. Os dados estão sendo preparados. Nenhum score será exibido até a conclusão."
- `error` / `insufficient_data`: Avisos visuais em cinza sem exibição de falsas métricas.

## 4. Confirmações
- **Nenhuma tela exibe score inventado**: As lógicas de UI nas funções `getConfidenceColor`, `classificar` e componentes React agora tratam explicitamente os retornos em branco.
- **O V0 foi preservado**: Os registros marcados como `territorial_v0` não foram sobrescritos com Nulos. O fallback destrutivo só ataca as consultas sem histórico de V0 ou falsas execuções de UI.

## Conclusão da Etapa A1
A "War Room" agora reflete a verdade material dos dados: se o cálculo não passou pelo motor V1 ou V0 persistido, o sistema confessará sua ausência e mostrará os banners de estado vazio, aguardando os cálculos de paridade e execução estatística do Ciclo A.
