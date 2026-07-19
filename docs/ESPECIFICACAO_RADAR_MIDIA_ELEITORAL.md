# Especificação Funcional e Técnica — Radar de Mídia Eleitoral

## 1. Decisão

**Nome:** Radar de Mídia Eleitoral.

**Proposta:** sistema de planejamento, execução humana, mensuração e aprendizado de mídia paga para campanhas eleitorais. Ele transforma dados territoriais em um plano operacional auditável para o gestor de tráfego.

**Regra central:** cálculo e dados determinísticos definem prioridade, orçamento e confiança; IA apenas explica, organiza o plano e sugere criativos. O sistema não atribui votos individuais a anúncios nem promete causalidade.

**Fluxo:**

```text
dados territoriais + dados de mídia autorizados
  -> IQM + IPM + fidelidade territorial
  -> plano versionado e aprovado por humano
  -> execução registrada / importação de resultado
  -> comparação planejado x executado x resultado
  -> recomendação recalibrada
```

## 2. Escopo do MVP

O MVP não conecta APIs de anúncios nem altera campanhas automaticamente. Ele reutiliza:

- `scores_territoriais` v2, dossiê de campanha e dados TSE/IBGE/POI;
- `social_analytics` e `processar-social-analytics` para importações existentes;
- `gerar-estrategia-midia` como narrador estruturado;
- rotas existentes `/diretor-midia` e `/performance`, que serão evoluídas, não duplicadas.

### Entrega MVP

1. Formulário de plano: orçamento, período, fase, territórios obrigatórios, objetivo e restrições.
2. IQM (0–100) e limitações explícitas da fonte.
3. IPM por município e classificação: Defender, Expandir, Conquistar, Disputar, Testar, Observar, Suspender ou Crise. Zona entra apenas como evidência, nunca como alvo direto de plataforma.
4. Orçamento sugerido, reserva de teste e critérios objetivos de manter, escalar, reduzir ou pausar.
5. Plano do gestor: geografia agregada, público permitido, criativos, UTMs, KPI, checklist jurídico e justificativas.
6. Importação CSV padronizado ou lançamento manual de resultados, com registro de desvios. XLSX entra após parser validado.

### Fora do MVP

- conexão Meta/Google/TikTok;
- execução automática de anúncios;
- previsão de voto ou CPV atribuído;
- benchmark entre clientes sem opt-in;
- aprendizado pós-eleitoral antes do resultado oficial definitivo.

## 3. Regras de produto e compliance

- Só fontes oficiais, conectadas ou importadas pelo responsável autorizado.
- Geografia e audiência sempre agregadas. Proibido segmentar ou inferir atributos sensíveis individuais.
- `CPV` só pode aparecer como `CPV projetado` ou `proxy eleitoral`.
- Todo plano deve mostrar `fontes`, `lacunas`, `IQM`, versão do modelo e data de geração.
- Ações de mídia são recomendadas; gestor valida e responsável da campanha aprova.
- O motor bloqueia cronogramas incompatíveis com a janela eleitoral e exige checklist jurídico antes de marcar um plano como aprovado.
- Material sintético exige registro de tecnologia/rotulagem; bloqueios temporais legais devem ser avaliados pelo módulo de compliance antes da aprovação.

## 4. Dados e modelos

### Fontes por maturidade

| Nível | Entrada | Entrega | Confiança máxima |
|---|---|---|---|
| 1 | TSE, IBGE, scores, POI, notícias e DNA | plano territorial inicial | moderada |
| 2 | orgânico autorizado | plano territorial + criativo | alta, se cobertura suficiente |
| 3 | histórico pago oficial | orçamento e eficiência calibrados | alta |
| 4 | execução e resultados | recomendação recalibrada | variável e declarada |

TSE, IBGE, OSM e arquivos oficiais identificados podem compor cálculo. Notícias e DNA do candidato servem apenas para narrativa/hipóteses de criativo e nunca alteram IPM ou IQM no MVP.

### IQM — Índice de Qualidade de Mídia

`IQM = cobertura_territorial (30) + plano_completo (20) + fonte_autorizada (20) + consistencia (15) + atualidade (15)`.

- `cobertura_territorial`: municípios com score v2 válido ÷ municípios esperados da UF.
- `plano_completo`: percentual dos campos `orçamento`, período, fase, objetivo, responsável e territórios obrigatórios.
- `fonte_autorizada`: 100 para TSE/IBGE/OSM ou arquivo oficial identificado; 0 sem origem comprovada.
- `consistencia`: 100 menos a porcentagem de linhas rejeitadas por período, moeda, duplicidade ou métrica inválida.
- `atualidade`: 100 até 30 dias; 60 entre 31–90; 20 acima de 90 dias.

Sem histórico pago oficial, o IQM fica limitado a 84: permite plano territorial, mas bloqueia previsão de custo.

| Faixa | Uso |
|---:|---|
| 85–100 | plano calibrado por histórico |
| 65–84 | utilizável com ressalvas |
| 40–64 | plano preliminar, sem previsão de custo |
| 0–39 | bloquear previsão e pedir dados |

### IPM — Índice de Prioridade de Mídia

Todos os componentes são 0–100 e ficam gravados no snapshot do plano.

No Nível 1, o cálculo reproduzível é:

`IPM = 0,35 IOC + 0,25 IAT + 0,20 percentil(score_prioridade) + 0,10 (100-risco) + 0,10 (100-concorrência)`.

O percentil é calculado dentro da campanha/UF. Sinal digital e eficiência histórica entram apenas no Nível 2/3, com pesos versionados. Campo indisponível é `null`; nunca zero, e os pesos disponíveis são normalizados para 100.

### FCT — Fidelidade de Conversão Territorial

`FCT = eleitores/locais cobertos pela configuração geográfica ÷ eleitores/locais do território priorizado * 100`.

O plano só sugere município, raio ou agrupamento de bairros operacionalmente disponível. Zonas e seções não viram segmentação direta. No MVP não existe configuração de geotargeting verificável: `FCT = null` e a lacuna obrigatória é `configuracao_geografica_nao_verificada`.

| Classe | Regra MVP |
|---|---|
| Defender | IAT >= 60 e IPM no quartil superior |
| Expandir | IOC >= 60, risco < 60 e IPM no quartil superior |
| Conquistar | IOC >= 60, IAT < 60 e concorrência < 60 |
| Disputar | IOC >= 60 e concorrência >= 60 |
| Testar | IQM < 65 ou fora das classes anteriores |
| Observar | IPM abaixo da mediana e sem território obrigatório |
| Suspender | três dias comparáveis acima do limite aprovado |
| Crise | risco reputacional confirmado; sobrepõe as demais |

### Fases

| Fase | Objetivo | KPIs mínimos |
|---|---|---|
| reconhecimento | existir e medir receptividade | alcance, frequência, CPM, retenção |
| autoridade | associar pauta e competência | retenção, compartilhamento, salvamento |
| mobilização | gerar ação autorizada | custo por ação, formulário, inscrição |
| reta final | concentrar e proteger eficiência | frequência, custo, resposta, compliance |

## 5. Modelo de dados

Todas as tabelas possuem `campanha_id`, RLS owner/member/admin, `created_at`, `updated_at` e fonte/origem quando aplicável.

| Grupo | Tabelas MVP |
|---|---|
| planejamento | `media_strategy_plans`, `media_strategy_versions`, `media_territory_allocations` |
| execução | `media_outcomes` |
| evolução posterior | `media_connections`, `media_accounts`, `media_campaigns`, `media_adsets`, `media_ads`, `media_daily_metrics`, `media_backtests`, `media_model_versions`, `media_recommendation_feedback` |

### Contratos mínimos

- `media_strategy_plans`: campanha, fase, período, orçamento, IQM, status (`rascunho`, `aguardando_aprovacao`, `aprovado`, `executado`, `arquivado`), fontes e lacunas.
- `media_strategy_versions`: plano, número da versão, pesos IPM, hash do dossiê, snapshot de entradas/saídas e gerado_por.
- `media_territory_allocations`: versão, território, IPM, classe, FCT, orçamento sugerido, objetivo e justificativa determinística.
- `media_outcomes`: versão, origem autorizada, período, métricas agregadas, hash do arquivo e desvios em JSONB.

No MVP, criativos, metas, regras, origem e desvios ficam em JSONB versionado no plano. Novas tabelas só entram quando houver consultas que justifiquem indexação própria.

## 6. APIs e permissões

| Operação | Endpoint/função | Papel |
|---|---|---|
| criar plano | `gerar-plano-midia` | owner/member autorizado; consome uso |
| aprovar plano | `aprovar-plano-midia` | owner ou aprovador designado |
| importar resultado | `importar-resultados-midia` | owner/member autorizado |
| avaliar execução | `avaliar-plano-midia` | owner/member autorizado |
| ler plano | consultas RLS por campanha | owner/member/admin |

Cada Edge Function deve validar JWT, acesso à campanha e erro de toda query. Não aceitar `campanha_id` sem derivar território e cargo do cadastro da campanha. Cliente não grava aprovação nem resultado diretamente.

### Contrato CSV MVP

Obrigatórias: `data`, `plataforma`, `objetivo`, `investimento_brl`, `impressoes`, `alcance`, `frequencia`, `municipio`, `origem_arquivo`.

Opcionais: `cliques`, `ctr`, `cpm`, `resultados`, `custo_por_resultado`, `criativo`, `observacao`.

Validar UTF-8, BRL, período do plano, valores não negativos, município da UF e deduplicação por `plano+data+plataforma+municipio+criativo`. Linha inválida é rejeitada com motivo e não entra nos KPIs.

## 7. Telas

1. **Conexão e Qualidade:** fontes, períodos, falhas, IQM e lacunas.
2. **Planejador:** orçamento, fase, meta, restrições e territórios obrigatórios.
3. **Mapa de Investimento:** IPM, classe, FCT, orçamento e justificativa.
4. **Plano do Gestor:** configuração copiável, criativos, UTM, KPI e checklist.
5. **Prestação de Resultado:** importação, alterações humanas, reprovações e ocorrências.
6. **Monitor de Performance:** planejado versus executado, regras estáticas de ação e confiança. Otimização automática fica fora do MVP.

## 8. Regras de realocação MVP

- Reserva de teste = 20%; contingência = 10%; operacional = 70% do orçamento.
- O operacional é distribuído proporcionalmente ao IPM. Se o orçamento diário for menor que R$ 50 por território, manter apenas os primeiros `floor(orçamento_diário / 50)` territórios, no mínimo um.
- Não alterar antes de atingir a amostra mínima configurada para a campanha.
- Escalar no máximo 15% por ciclo quando custo e frequência estiverem dentro da faixa aprovada.
- Reduzir 20% quando custo ficar 35% acima da meta durante três dias comparáveis.
- Pausar quando custo piorar, retenção cair e a confiança do sinal for suficiente.
- Se o resultado foi afetado por reprovação, atraso, alteração manual ou crise, registrar desvio; não atribuir o resultado ao modelo.

## 9. Critérios de aceite do MVP

1. Campanha sem dados digitais recebe plano territorial, IQM moderado/baixo e limitações explícitas.
2. Nenhuma recomendação usa dado individual, atributo sensível ou CPV apresentado como fato.
3. Cada alocação tem IPM, FCT, fonte, versão de peso e justificativa reproduzível.
4. A soma das alocações e reservas é exatamente o orçamento informado.
5. Plano só muda para `aprovado` após checklist jurídico e aprovação humana. Checklist: janela válida, contratante autorizado, identificação do pagador, conta autorizada, sem atributo sensível, rotulagem de IA quando aplicável e responsável jurídico.
6. CSV importado preserva origem, período, métricas e desvios de execução.
7. Resultado insuficiente gera `evidência insuficiente`, não causalidade.
8. RLS impede leitura/escrita cross-tenant.

## 10. Roadmap

### Fase 1 — Plano operacional (MVP)

Quatro tabelas, cálculo IQM/IPM, FCT nulo com lacuna explícita, geração de plano e prestação manual de resultados. Reutiliza dados e telas existentes.

### Fase 2 — Dados conectados

Conectores autorizados Meta/Instagram/Facebook, importador robusto de relatórios e histórico pago por território/criativo.

### Fase 3 — Otimização assistida

Regras de realocação com aprovação humana, experimentos agregados e registro de decisão.

### Fase 4 — Aprendizado e pós-eleição

Backtest com resultado TSE, benchmarks opt-in agregados/anônimos e recalibração versionada para 2028.

## 11. Próxima implementação

Construir somente a Fase 1 em uma sequência curta:

1. migration aprovada de `media_strategy_plans`, `media_strategy_versions`, `media_territory_allocations`, `media_outcomes` e RLS;
2. função determinística de IQM/IPM, com FCT `null` e lacuna explícita;
3. Edge Function `gerar-plano-midia` reutilizando dossiê e usando `gerar-estrategia-midia` somente para narrativa;
4. evolução de `/performance`; não ampliar `/diretor-midia`;
5. importação CSV manual e comparação planejado x executado.
