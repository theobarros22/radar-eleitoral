# RADAR ELEITORAL — Mapa Completo de Funcionalidades para Design SaaS

> Briefing para prototipagem no Google Stitch. Cada seção = uma tela ou componente.
> Plataforma: Web SaaS (responsivo). Cores: DARK=#1B4D5C | TEAL=#5BA8A0 | ORANGE=#E6534A | BG=#F8FAFB

---

## ARQUITETURA DE TELAS

```
Login/Cadastro
├── Dashboard Principal
├── Radar (Mapa Interativo)
│   ├── Painel de Consulta (sidebar)
│   ├── Mapa de Calor
│   ├── Detalhes da Zona (drawer)
│   └── Exportar Relatório
├── Análise Territorial
│   ├── Espectro Ideológico
│   ├── Perfil Demográfico
│   └── Comparativo entre Zonas
├── Meta de Votos
│   ├── Coeficiente Eleitoral
│   ├── Simulador de Cenários
│   └── Ranking de Prioridades
├── Relatórios
│   ├── PDF Estratégico
│   ├── Parâmetros de Tráfego (Meta Ads)
│   └── Histórico de Consultas
├── Assistente IA (Chat)
└── Configurações
    ├── Perfil do Candidato
    ├── Plano/Assinatura
    └── Equipe
```

---

## TELA 1: LOGIN / CADASTRO

### Campos
- Email
- Senha
- "Esqueci minha senha"
- Login com Google (OAuth)
- Botão "Criar conta gratuita (7 dias)"

### Cadastro (onboarding em 3 steps)
1. **Dados pessoais:** Nome, Email, Telefone (WhatsApp), Senha
2. **Dados do candidato:** Nome de urna, Partido, Número, Cargo pretendido (Vereador/Dep. Estadual/Dep. Federal/Senador/Prefeito), UF, Município-base
3. **Plano:** Selecionar plano (cards comparativos)

### Planos sugeridos
| Plano | Preço | Limites |
|---|---|---|
| Teste | R$147/único | 3 consultas, 1 PDF, sem IA |
| Mensal | R$297/mês | 30 consultas, PDFs ilimitados, IA básica |
| Pro | R$597/mês | Ilimitado, IA avançada, tráfego pago, equipe |

---

## TELA 2: DASHBOARD PRINCIPAL

### Header
- Logo Sinal Verde + "Radar Eleitoral"
- Nome do candidato + partido + número
- Notificações (sino)
- Avatar + menu dropdown (Perfil, Plano, Sair)

### KPIs (cards em row, 4-5 cards)
1. **Zonas Mapeadas** — número total de zonas eleitorais no banco
2. **Eleitores no Alcance** — total de eleitores nas zonas consultadas
3. **Potencial de Votos** — estimativa baseada no espectro ideológico favorável
4. **Meta Eleitoral** — votos necessários (coeficiente eleitoral)
5. **% da Meta** — barra de progresso circular

### Mapa Miniatura (hero)
- Mapa do estado com pins das últimas consultas
- Botão "Abrir Radar Completo"

### Últimas Consultas (tabela/cards)
| Data | Local | Raio | Eleitores | Potencial | Ação |
|---|---|---|---|---|---|
| 10/06 | Maricá Centro | 3km | 45.000 | 12.300 | Ver / PDF |

### Espectro Rápido (donut chart)
- Direita / Centro / Esquerda / Outros — % do território consultado

### Alertas/Insights IA (card destaque)
- "A zona 42 de Maricá tem 68% de eleitores de direita mas apenas 2 vereadores do PL. Oportunidade alta."

---

## TELA 3: RADAR — MAPA INTERATIVO (tela principal do produto)

### Layout: Sidebar esquerda (320px) + Mapa (resto da tela)

### Sidebar — Painel de Consulta

#### Seção 1: Localização
- **Campo de busca** com autocomplete — aceita:
  - Endereço ("Rua XV de Novembro, 100, Maricá")
  - CEP ("24900-000")
  - Nome do local de votação ("Escola Municipal José de Alencar")
  - Coordenadas (lat, lon)
- **Botão "Usar minha localização"** (GPS)
- **Raio:** slider 500m — 10km (default: 3km). Exibe metros/km

#### Seção 2: Filtros
- **Ano da eleição:** dropdown [2024, 2022] (multi-select)
- **Cargo:** dropdown [Vereador, Prefeito, Dep. Estadual, Dep. Federal, Senador]
- **Partido:** multi-select com chips (PL, PT, MDB, etc.)
- **Espectro:** checkboxes [Direita, Centro, Esquerda, Outros]
- **Turno:** radio [1º Turno, 2º Turno]

#### Seção 3: Exibição
- **Camada do mapa:** radio [Espectro, Partido Dominante, Densidade Eleitoral, Perfil Demográfico]
- **Mostrar:** toggles [Locais de votação, Zonas eleitorais, Mapa de calor, Raio de busca]

#### Botão principal
- **"CONSULTAR RADAR"** (botão grande, cor ORANGE)
- Contador: "X consultas restantes este mês"

### Mapa (área principal)

#### Componentes visuais
- **Mapa base:** estilo claro/satelite (toggle no canto superior direito)
- **Círculo de raio:** borda tracejada TEAL, preenchimento semi-transparente
- **Pins de locais de votação:** ícones coloridos por espectro dominante
  - Vermelho = Esquerda dominante
  - Azul = Direita dominante
  - Amarelo = Centro dominante
  - Cinza = Sem dados / equilibrado
- **Mapa de calor:** gradient de intensidade de votos do partido selecionado
- **Zonas eleitorais:** polígonos com borda e fill por espectro

#### Controles do mapa (canto superior direito)
- Zoom +/-
- Satélite / Mapa
- Tela cheia
- Resetar view

#### Info on hover (tooltip no pin)
- Nome do local de votação
- Endereço
- Zona / Seção
- Eleitores aptos
- Partido dominante + % votos

### Drawer — Detalhes da Zona (abre ao clicar num pin)

#### Header do drawer
- Nome do local de votação
- Endereço completo
- Zona X | Seção Y | Local Z

#### Tabs no drawer

**Tab 1: Votação**
- Tabela: Partido | Votos 2024 | Votos 2022 | Variação % | Ranking
- Gráfico de barras horizontal (top 10 partidos)
- Espectro: donut chart (Direita/Centro/Esquerda/Outro)

**Tab 2: Candidatos**
- Lista dos candidatos que votaram nesta zona
- Filtro por partido
- Colunas: Nome de Urna | Partido | Votos | Situação (Eleito/Não eleito/Suplente)
- Destaque para suplentes com 500+ votos (potenciais aliados)

**Tab 3: Perfil do Eleitor**
- Gráfico de barras: faixas etárias (16-17, 18-24, 25-34, 35-44, 45-59, 60+)
- Gráfico de pizza: gênero (M/F)
- Gráfico de barras: escolaridade (Fundamental, Médio, Superior, Pós)
- Total de eleitores aptos vs comparecimento

**Tab 4: Diagnóstico IA**
- Texto gerado pela IA com análise estratégica da zona
- Classificação: 🟢 Alto Potencial | 🟡 Neutro | 🔴 Hostil
- Recomendações: tipo de campanha, mensagem, canal

---

## TELA 4: ANÁLISE TERRITORIAL

### Sub-tela 4.1: Espectro Ideológico

#### Mapa coroplético do estado
- Cada município colorido pelo espectro dominante
- Legenda: Direita (azul) / Centro (amarelo) / Esquerda (vermelho)

#### Tabela de municípios
| Município | Eleitores | Direita % | Centro % | Esquerda % | Dominante | Tendência 2022→2024 |
|---|---|---|---|---|---|---|
| Maricá | 120.000 | 55% | 14% | 17% | Direita ↑ | +8% Dir |

#### Filtros
- UF (RJ/SP)
- Região/Mesorregião
- Faixa de eleitores (slider)

### Sub-tela 4.2: Perfil Demográfico

#### Cards de resumo
- Total eleitores na região selecionada
- Idade média
- % feminino / % masculino
- Escolaridade predominante

#### Gráficos
- Pirâmide etária (horizontal, M vs F)
- Barras de escolaridade
- Mapa de calor: densidade eleitoral por bairro

### Sub-tela 4.3: Comparativo entre Zonas

#### Seletor
- "Compare 2 a 4 zonas eleitorais"
- Campo de busca para adicionar zonas
- Cards lado a lado com os mesmos indicadores

#### Tabela comparativa
| Indicador | Zona 42 Maricá | Zona 88 Niterói | Zona 15 SG |
|---|---|---|---|
| Eleitores | 45.000 | 62.000 | 38.000 |
| PL % | 35% | 22% | 28% |
| Faixa 25-44 | 42% | 38% | 40% |
| Classificação | Alto Potencial | Neutro | Fidelizado |

---

## TELA 5: META DE VOTOS

### Sub-tela 5.1: Coeficiente Eleitoral

#### Inputs
- Cargo: dropdown
- UF: dropdown
- Partido: dropdown
- Coligação/Federação: multi-select (partidos coligados)

#### Resultado (cards grandes)
- **Quociente Eleitoral (QE):** votos totais / vagas = X votos
- **Meta Mínima:** votos do último eleito do partido na última eleição
- **Meta Segura:** último eleito × 1.3
- **Meta Ideal:** último eleito × 1.5
- **Votos do partido na última eleição:** total
- **Vagas disponíveis:** número

#### Gráfico
- Barras: todos os eleitos do partido na última eleição, ordenados por voto
- Linha horizontal: meta mínima
- Linha horizontal tracejada: meta segura
- Destaque: posição onde o candidato ficaria com X votos

### Sub-tela 5.2: Simulador de Cenários

#### Sliders interativos
- "E se eu tiver X% dos votos de direita na zona 42?"
- "E se eu conquistar X novos bairros?"
- "E se o comparecimento subir X%?"

#### Output
- Projeção de votos total
- % da meta atingida
- Zonas que preciso ganhar para fechar a meta
- Mapa atualizado em tempo real com as zonas simuladas

### Sub-tela 5.3: Ranking de Prioridades

#### Tabela
| # | Zona | Município | Eleitores | Potencial PL | Custo/Voto Est. | Prioridade |
|---|---|---|---|---|---|---|
| 1 | 42 | Maricá | 45.000 | 12.300 | R$0,80 | 🔴 Crítica |
| 2 | 88 | Niterói | 62.000 | 8.500 | R$1,20 | 🟡 Alta |

#### Filtros
- Município
- Prioridade (Crítica/Alta/Média/Baixa)
- Ordenar por: Potencial / Custo / Eleitores

---

## TELA 6: RELATÓRIOS

### Sub-tela 6.1: Gerar PDF Estratégico

#### Opções de relatório
- **Relatório de Zona** — análise completa de 1 zona eleitoral
- **Relatório Municipal** — visão geral do município
- **Relatório de Campanha** — todas as zonas consultadas + metas + recomendações
- **Relatório Comparativo** — 2-4 zonas lado a lado

#### Personalização
- Logo do candidato (upload)
- Cores personalizadas
- Incluir/excluir seções (checkboxes)
- Formato: PDF / XLSX

#### Preview
- Miniatura do PDF gerado
- Botão "Baixar PDF"
- Botão "Enviar por Email"
- Botão "Compartilhar Link (expira em 7 dias)"

### Sub-tela 6.2: Parâmetros de Tráfego Pago

#### Para cada zona consultada, gera:
- **Raio de targeting:** baseado nos locais de votação
- **Endereço central:** para configurar no Meta Ads
- **Faixa etária sugerida:** baseada no perfil do eleitorado
- **Gênero:** se houver predominância relevante
- **Interesses sugeridos:** baseados no espectro ideológico
- **Orçamento estimado:** custo por voto × potencial de votos
- **Copy sugerida:** texto de anúncio personalizado por zona

#### Output
- Tabela exportável (XLSX)
- Cards por zona com botão "Copiar Parâmetros"
- Botão "Exportar para Meta Ads Manager" (futuro)

### Sub-tela 6.3: Histórico de Consultas

#### Tabela
| Data/Hora | Tipo | Local | Raio | Resultados | Ações |
|---|---|---|---|---|---|
| 10/06 14:30 | Radar | Maricá Centro | 3km | 45k eleitores | Ver / PDF / Deletar |

---

## TELA 7: ASSISTENTE IA (Chat)

### Layout: Chat (estilo ChatGPT)

#### Funcionalidades
- Perguntas em linguagem natural sobre os dados eleitorais
- "Quais as 5 zonas com maior potencial para o PL em Maricá?"
- "Compare o perfil do eleitor de Niterói com o de São Gonçalo"
- "Qual a melhor estratégia para conquistar a zona 42?"
- "Gere um roteiro de campanha para o bairro Centro de Maricá"

#### Contexto automático
- Dados do candidato (partido, município, cargo)
- Últimas consultas realizadas
- Metas eleitorais configuradas

#### Outputs do chat
- Texto com análise estratégica
- Tabelas inline
- Mini-gráficos inline
- Botão "Exportar como PDF"
- Botão "Salvar insight"

#### Sugestões rápidas (chips clicáveis)
- "Resumo do meu território"
- "Onde devo focar?"
- "Análise de adversários"
- "Roteiro de campanha"
- "Parâmetros de tráfego"

---

## TELA 8: CONFIGURAÇÕES

### Sub-tela 8.1: Perfil do Candidato
- Nome completo
- Nome de urna
- Partido + número
- Cargo pretendido
- UF + Município-base
- Foto (upload)
- Redes sociais (Instagram, Facebook, site)
- Coligação/Federação

### Sub-tela 8.2: Plano e Assinatura
- Plano atual + data de renovação
- Consultas usadas / disponíveis (barra de progresso)
- Histórico de pagamentos
- Botão "Upgrade" / "Cancelar"
- Cupom de desconto

### Sub-tela 8.3: Equipe (plano Pro)
- Convidar membros por email
- Roles: Admin, Analista (read-only), Gestor de Tráfego
- Lista de membros + último acesso
- Remover membro

---

## COMPONENTES REUTILIZÁVEIS

### Navbar (lateral ou topo)
- Dashboard
- Radar (com badge de consultas restantes)
- Análise Territorial
- Meta de Votos
- Relatórios
- Assistente IA (com ícone de chat)
- Configurações

### Filtro de UF/Município (usado em várias telas)
- Dropdown cascata: UF → Município → Zona

### Card de Zona (usado em várias telas)
- Nome do local
- Endereço (1 linha)
- Espectro dominante (badge colorido)
- Eleitores aptos (número grande)
- Mini donut chart (espectro)
- Classificação: badge (Alto Potencial / Neutro / Hostil / Fidelizado)

### Toast de Consulta
- "Consulta realizada! 45.230 eleitores encontrados em 12 locais de votação."
- Barra de progresso enquanto processa

### Empty States
- Radar sem consulta: "Faça sua primeira consulta para ver o mapa eleitoral"
- Sem dados na zona: "Sem dados eleitorais para este filtro"
- Plano esgotado: "Você usou todas as consultas. Faça upgrade para continuar."

### Loading States
- Skeleton em cards
- Spinner no mapa enquanto carrega dados
- Progress bar para geração de PDF

---

## FLUXOS PRINCIPAIS (user journeys)

### Fluxo 1: Primeira Consulta
1. Login → Dashboard (vazio) → Clica "Abrir Radar"
2. Digita endereço → Seleciona raio → Clica "Consultar"
3. Mapa carrega com pins e mapa de calor
4. Clica num pin → Drawer abre com detalhes
5. Clica "Gerar PDF" → Download

### Fluxo 2: Planejamento de Campanha
1. Dashboard → Meta de Votos → Configura cargo/partido
2. Vê coeficiente eleitoral e meta
3. Vai para Ranking de Prioridades → Identifica top 10 zonas
4. Abre cada zona no Radar → Analisa perfil
5. Gera Relatório de Campanha (PDF completo)
6. Exporta parâmetros de tráfego

### Fluxo 3: Análise Rápida (Assistente IA)
1. Dashboard → Assistente IA
2. Pergunta "Onde devo focar em Maricá?"
3. IA responde com top 5 zonas + justificativa
4. Clica no link da zona → Abre no Radar
5. Exporta insight como PDF

---

## DADOS QUE ALIMENTAM CADA TELA

| Tela | Tabelas SQLite usadas | Dados externos |
|---|---|---|
| Dashboard | todas (agregado) | — |
| Radar/Mapa | locais_votacao, votacao_secao, vw_espectro_zona | Google Maps (mapa base) |
| Detalhes Zona | votacao_secao, candidatos, perfil_eleitorado | Gemini (diagnóstico IA) |
| Espectro | vw_espectro_zona | — |
| Perfil Demográfico | perfil_eleitorado | — |
| Meta de Votos | candidatos, votacao_secao | TSE (vagas por cargo) |
| Relatórios | todas | ReportLab (PDF) |
| Tráfego Pago | locais_votacao, perfil_eleitorado, vw_espectro_zona | Meta Ads API (futuro) |
| Assistente IA | todas | Gemini 2.5 Flash |

---

## REGRAS DE NEGÓCIO IMPORTANTES

1. **Pré-campanha (até 16/08/2026):** nenhum texto pode conter pedido explícito de voto. A IA deve gerar copies com linguagem de "fortalecimento", "presença", "diálogo" — nunca "vote em", "candidato a", "eleição"

2. **Classificação de zonas:**
   - 🟢 **Alto Potencial:** >60% do espectro alinhado ao partido + baixa presença de candidatos do partido
   - 🟡 **Fidelizado:** >60% alinhado + já tem candidatos fortes do partido (manutenção)
   - 🔴 **Hostil:** <30% alinhado (investimento alto, retorno baixo)
   - ⚪ **Neutro:** 30-60% alinhado (disputável)

3. **Cálculo de potencial de votos:**
   - Potencial = eleitores_aptos × (% espectro_alinhado) × taxa_conversao (default 15%)

4. **Consultas contam como:** cada clique em "Consultar Radar" = 1 consulta. Mudar filtros na mesma consulta não conta extra.

5. **Dados são públicos do TSE:** não há restrição legal para uso. Mas os relatórios gerados e análises são propriedade intelectual do Sinal Verde.

---

## RESPONSIVIDADE

- **Desktop (1200px+):** layout completo com sidebar + mapa
- **Tablet (768-1199px):** sidebar collapsa em drawer, mapa full width
- **Mobile (< 768px):** mapa full screen, filtros em bottom sheet, drawer em tela cheia

---

*Documento de referência para design no Google Stitch*
*Sinal Verde — Radar Eleitoral 2026*
*Gerado em 10/06/2026*
