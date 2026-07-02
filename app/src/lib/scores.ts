// ─────────────────────────────────────────────────────────────────────────────
// src/lib/scores.ts
// Central de Cálculo de Scores Estratégicos — Radar Eleitoral IA
//
// NOTA: Scores são análises estratégicas baseadas em dados disponíveis.
// Não representam previsão eleitoral. Consulte equipe humana para decisões finais.
// ─────────────────────────────────────────────────────────────────────────────

// ─── TIPOS FUNDAMENTAIS ───────────────────────────────────────────────────────

export type ScoreLevel = "Alto" | "Médio" | "Baixo";
export type PriorityLevel = "Alta" | "Média" | "Baixa";
export type ConfidenceLevel = "Alta" | "Média" | "Baixa";

// ─── INPUTS DOS SCORES ────────────────────────────────────────────────────────

export interface OpportunityScoreInput {
  thematicAffinity: number;   // 0-100: Afinidade temática com o território
  electoralHistory: number;   // 0-100: Histórico eleitoral favorável
  abstentionRate: number;     // 0-100: Taxa de abstenção (maior = mais oportunidade)
  populationGrowth: number;   // 0-100: Crescimento populacional recente
  digitalEngagement: number;  // 0-100: Engajamento digital local
  competitorWeakness: number; // 0-100: Fraqueza do principal concorrente
  executionCapacity: number;  // 0-100: Capacidade de execução da campanha
}

export interface RiskScoreInput {
  competitorStrength: number;   // 0-100: Força do principal concorrente
  thematicSensitivity: number;  // 0-100: Sensibilidade do tema
  unfavorableHistory: number;   // 0-100: Histórico desfavorável
  negativeMedia: number;        // 0-100: Presença de mídia negativa
  thematicMismatch: number;     // 0-100: Baixa afinidade temática
  lowExecution: number;         // 0-100: Baixa capacidade de execução
  legalRisk: number;            // 0-100: Risco jurídico/comunicacional
}

export interface CompetitorScoreInput {
  digitalPresence: number;       // 0-100: Presença digital
  commFrequency: number;         // 0-100: Frequência de comunicação
  engagement: number;            // 0-100: Engajamento médio
  thematicDomination: number;    // 0-100: Domínio temático
  territorialCoverage: number;   // 0-100: Capilaridade territorial
  electoralHistory: number;      // 0-100: Histórico eleitoral
  recentGrowth: number;          // 0-100: Crescimento recente
}

export interface ExecutionScoreInput {
  fieldTeam: number;           // 0-100: Equipe de rua disponível
  budget: number;              // 0-100: Orçamento disponível
  materials: number;           // 0-100: Materiais prontos
  candidateAgenda: number;     // 0-100: Disponibilidade de agenda
  paidTrafficCapacity: number; // 0-100: Capacidade de tráfego pago
  creativeVolume: number;      // 0-100: Volume de criativos disponíveis
}

export interface ConfidenceInput {
  sourceCount: number;          // 1-10: Quantidade de fontes
  dataRecency: number;          // 0-100: Atualidade dos dados (100 = muito recente)
  sourceQuality: number;        // 0-100: Qualidade das fontes
  sourceConsistency: number;    // 0-100: Consistência entre fontes
  coverageCompleteness: number; // 0-100: Cobertura territorial
  hasRealData: boolean;         // true = dados reais; false = simulados
}

// ─── RESULTADO DOS SCORES ─────────────────────────────────────────────────────

export interface PriorityResult {
  priorityScore: number;
  priorityLevel: PriorityLevel;
  recommendedAction: string;
}

export interface ConfidenceResult {
  confidenceScore: number | null;
  confidenceLevel: ConfidenceLevel | null;
}

export interface FactorItem {
  label: string;
  value: number;       // 0-100
  weight: number;      // ex: 0.25 para 25%
  description: string;
}

export interface TerritoryScore {
  id: string;
  name: string;
  state: string;
  municipality: string;
  region: string;

  // Scores calculados (0-100)
  opportunityScore: number;
  riskScore: number;
  thematicAffinityScore: number;
  competitorScore: number;
  executionScore: number;
  priorityScore: number;

  // Classificações
  priorityLevel: PriorityLevel;
  confidenceScore: number | null;
  confidenceLevel: ConfidenceLevel | null;

  // Estratégia
  primaryTheme: string;
  secondaryThemes: string[];
  recommendedAction: string;
  topCompetitor?: string;

  // Rastreabilidade
  sources: string[];
  lastUpdated: string;
  dataNote: string;

  // Fatores para explicabilidade
  opportunityFactors: FactorItem[];
  riskFactors: FactorItem[];
}

// ─── PESOS DOS SCORES ─────────────────────────────────────────────────────────

export const OPPORTUNITY_WEIGHTS: Record<keyof OpportunityScoreInput, number> = {
  thematicAffinity: 0.25,
  electoralHistory: 0.20,
  abstentionRate: 0.15,
  populationGrowth: 0.10,
  digitalEngagement: 0.15,
  competitorWeakness: 0.10,
  executionCapacity: 0.05,
};

export const RISK_WEIGHTS: Record<keyof RiskScoreInput, number> = {
  competitorStrength: 0.25,
  thematicSensitivity: 0.20,
  unfavorableHistory: 0.15,
  negativeMedia: 0.15,
  thematicMismatch: 0.10,
  lowExecution: 0.10,
  legalRisk: 0.05,
};

export const COMPETITOR_WEIGHTS: Record<keyof CompetitorScoreInput, number> = {
  digitalPresence: 0.20,
  commFrequency: 0.15,
  engagement: 0.20,
  thematicDomination: 0.15,
  territorialCoverage: 0.15,
  electoralHistory: 0.10,
  recentGrowth: 0.05,
};

export const EXECUTION_WEIGHTS: Record<keyof ExecutionScoreInput, number> = {
  fieldTeam: 0.20,
  budget: 0.25,
  materials: 0.15,
  candidateAgenda: 0.20,
  paidTrafficCapacity: 0.10,
  creativeVolume: 0.10,
};

// ─── FUNÇÕES AUXILIARES ───────────────────────────────────────────────────────

export function clamp(val: number): number {
  return Math.max(0, Math.min(100, Math.round(val)));
}

function weightedSum<T extends object>(
  input: T,
  weights: Record<keyof T, number>
): number {
  return Object.keys(weights).reduce((acc, key) => {
    return acc + (Number(input[key as keyof T]) || 0) * (weights[key as keyof T] || 0);
  }, 0);
}

// ─── FUNÇÕES DE CÁLCULO ───────────────────────────────────────────────────────

export function calcOpportunityScore(input: OpportunityScoreInput): number {
  return clamp(weightedSum(input, OPPORTUNITY_WEIGHTS));
}

export function calcRiskScore(input: RiskScoreInput): number {
  return clamp(weightedSum(input, RISK_WEIGHTS));
}

export function calcCompetitorScore(input: CompetitorScoreInput): number {
  return clamp(weightedSum(input, COMPETITOR_WEIGHTS));
}

export function calcExecutionScore(input: ExecutionScoreInput): number {
  return clamp(weightedSum(input, EXECUTION_WEIGHTS));
}

/**
 * Score de Prioridade Final:
 * Combina oportunidade, afinidade, execução e penaliza risco excessivo.
 * Evita recomendar território apenas com oportunidade alta se risco for muito alto
 * e execução for baixa.
 */
export function calcPriorityScore(
  opportunityScore: number,
  riskScore: number,
  executionScore: number,
  thematicAffinityScore: number
): PriorityResult {
  // Penalidade progressiva para risco alto
  const riskPenalty = riskScore > 65 ? (riskScore - 65) * 0.4 : 0;
  // Bônus/penalidade de execução
  const execModifier = executionScore >= 70 ? 5 : executionScore < 40 ? -8 : 0;

  const raw =
    opportunityScore * 0.35 +
    thematicAffinityScore * 0.30 +
    executionScore * 0.15 +
    (100 - riskScore) * 0.20 +
    execModifier -
    riskPenalty;

  const score = clamp(raw);
  const level: PriorityLevel =
    score >= 70 ? "Alta" : score >= 45 ? "Média" : "Baixa";

  const action =
    level === "Alta"
      ? "Alocar equipe de rua + tráfego pago imediatamente. Produzir vídeo e validar no Sinal Verde."
      : level === "Média"
      ? "Incluir no planejamento das próximas 2 semanas. Iniciar com presença digital."
      : "Monitorar. Ação direta não recomendada no momento — risco ou baixa execução.";

  return { priorityScore: score, priorityLevel: level, recommendedAction: action };
}

/**
 * Grau de Confiança da Recomendação.
 * Dados mockados sempre geram penalidade de confiança.
 */
export function calcConfidenceScore(input: ConfidenceInput): ConfidenceResult {
  const sourceBonus = Math.min(input.sourceCount * 6, 30);
  const recencyWeight = input.dataRecency * 0.25;
  const qualityWeight = input.sourceQuality * 0.25;
  const consistencyWeight = input.sourceConsistency * 0.20;
  const coverageWeight = input.coverageCompleteness * 0.15;
  const realDataBonus = input.hasRealData ? 8 : -22;

  const raw = recencyWeight + qualityWeight + consistencyWeight + coverageWeight + sourceBonus * 0.15 + realDataBonus;
  const score = clamp(raw);
  const level: ConfidenceLevel =
    score >= 70 ? "Alta" : score >= 40 ? "Média" : "Baixa";
  return { confidenceScore: score, confidenceLevel: level };
}

// ─── CLASSIFICADORES E HELPERS ────────────────────────────────────────────────

export function classifyScore(score: number): ScoreLevel {
  if (score >= 70) return "Alto";
  if (score >= 40) return "Médio";
  return "Baixo";
}

export function getScoreColor(score: number): string {
  if (score >= 70) return "#58FF3A";
  if (score >= 40) return "#F59E0B";
  return "#EF4444";
}

export function getPriorityColor(level: PriorityLevel): string {
  if (level === "Alta") return "#EF4444";
  if (level === "Média") return "#F59E0B";
  return "#64748B";
}

export function getConfidenceColor(level: ConfidenceLevel | null | undefined): string {
  if (!level) return "#6B7280"; // cinza para null
  if (level === "Alta") return "#58FF3A";
  if (level === "Média") return "#F59E0B";
  return "#64748B";
}

export function getRiskColor(riskScore: number): string {
  if (riskScore >= 65) return "#EF4444";
  if (riskScore >= 40) return "#F59E0B";
  return "#10B981";
}

// ─── TEXTOS METODOLÓGICOS PADRÃO ─────────────────────────────────────────────

export const NOTA_METODOLOGICA =
  "Esta recomendação é uma análise estratégica baseada nas fontes disponíveis no momento da consulta. " +
  "O Radar Eleitoral não garante resultado eleitoral e não substitui avaliação humana, jurídica, política ou operacional da campanha.";

export const NOTA_DADOS_SIMULADOS =
  "Dados simulados para demonstração. Estrutura preparada para integração com fontes reais (TSE, IBGE, Google Trends, redes sociais).";

// ─── MOCK: SCORES DOS TERRITÓRIOS ─────────────────────────────────────────────
// Dados fictícios para demonstração. Cidades reais, índices simulados.

export const MOCK_TERRITORY_SCORES: TerritoryScore[] = [
  {
    id: "ind-centro",
    name: "Indaiatuba — Centro",
    state: "SP",
    municipality: "Indaiatuba",
    region: "Centro",
    opportunityScore: 84,
    riskScore: 28,
    thematicAffinityScore: 88,
    competitorScore: 31,
    executionScore: 72,
    priorityScore: 82,
    priorityLevel: "Alta",
    confidenceScore: 52,
    confidenceLevel: "Média",
    primaryTheme: "Saúde Pública",
    secondaryThemes: ["Educação", "Desenvolvimento Local"],
    recommendedAction:
      "Alocar equipe de rua + tráfego pago imediatamente. Produzir vídeo e validar no Sinal Verde.",
    topCompetitor: "Renato Barbosa (score 41 — fraco)",
    sources: ["TSE 2022", "IBGE Censo 2022", "Google Trends (30d)"],
    lastUpdated: "jun 2026",
    dataNote: "Simulado para demonstração",
    opportunityFactors: [
      { label: "Afinidade Temática", value: 88, weight: 0.25, description: "Saúde pública é tema principal de busca local" },
      { label: "Histórico Eleitoral", value: 76, weight: 0.20, description: "Resultado anterior favorável na região" },
      { label: "Taxa de Abstenção", value: 82, weight: 0.15, description: "Abstenção alta representa eleitorado não convertido" },
      { label: "Crescimento Populacional", value: 71, weight: 0.10, description: "Crescimento médio-alto nos últimos 4 anos" },
      { label: "Engajamento Digital", value: 78, weight: 0.15, description: "Acima da média regional em redes sociais" },
      { label: "Fraqueza do Concorrente", value: 88, weight: 0.10, description: "Principal adversário ausente neste território" },
      { label: "Capacidade de Execução", value: 72, weight: 0.05, description: "Equipe disponível e orçamento alocado" },
    ],
    riskFactors: [
      { label: "Força do Concorrente", value: 31, weight: 0.25, description: "Adversário com presença fraca — risco baixo" },
      { label: "Sensibilidade Temática", value: 22, weight: 0.20, description: "Tema saúde tem baixa sensibilidade política" },
      { label: "Histórico Desfavorável", value: 15, weight: 0.15, description: "Sem histórico negativo significativo" },
      { label: "Mídia Negativa", value: 20, weight: 0.15, description: "Baixa cobertura negativa local" },
      { label: "Risco Jurídico", value: 10, weight: 0.05, description: "Tema e narrativas dentro da legalidade" },
    ],
  },
  {
    id: "camp-sul",
    name: "Campinas — Zona Sul",
    state: "SP",
    municipality: "Campinas",
    region: "Zona Sul",
    opportunityScore: 78,
    riskScore: 35,
    thematicAffinityScore: 81,
    competitorScore: 42,
    executionScore: 65,
    priorityScore: 74,
    priorityLevel: "Alta",
    confidenceScore: 48,
    confidenceLevel: "Média",
    primaryTheme: "Saúde Pública",
    secondaryThemes: ["Juventude", "Educação"],
    recommendedAction:
      "Alocar equipe de rua + tráfego pago imediatamente. Produzir vídeo e validar no Sinal Verde.",
    topCompetitor: "Fernanda Lopes (score 61 — moderada)",
    sources: ["TSE 2022", "IBGE Censo 2022"],
    lastUpdated: "mai 2026",
    dataNote: "Simulado para demonstração",
    opportunityFactors: [
      { label: "Afinidade Temática", value: 81, weight: 0.25, description: "Saúde e juventude em alta na região" },
      { label: "Histórico Eleitoral", value: 68, weight: 0.20, description: "Resultado anterior moderado com potencial" },
      { label: "Taxa de Abstenção", value: 78, weight: 0.15, description: "Alta abstenção em pleitos anteriores" },
      { label: "Crescimento Populacional", value: 72, weight: 0.10, description: "Expansão urbana acelerada na Zona Sul" },
      { label: "Engajamento Digital", value: 71, weight: 0.15, description: "Perfil jovem com alta presença digital" },
      { label: "Fraqueza do Concorrente", value: 62, weight: 0.10, description: "Adversária tem presença limitada" },
      { label: "Capacidade de Execução", value: 65, weight: 0.05, description: "Equipe parcialmente disponível" },
    ],
    riskFactors: [
      { label: "Força do Concorrente", value: 42, weight: 0.25, description: "Adversária com score médio neste território" },
      { label: "Sensibilidade Temática", value: 30, weight: 0.20, description: "Tema de baixa sensibilidade" },
      { label: "Histórico Desfavorável", value: 25, weight: 0.15, description: "Leve histórico desfavorável" },
      { label: "Mídia Negativa", value: 28, weight: 0.15, description: "Cobertura negativa moderada" },
      { label: "Risco Jurídico", value: 15, weight: 0.05, description: "Baixo risco jurídico" },
    ],
  },
  {
    id: "camp-norte",
    name: "Campinas — Zona Norte",
    state: "SP",
    municipality: "Campinas",
    region: "Zona Norte",
    opportunityScore: 61,
    riskScore: 72,
    thematicAffinityScore: 55,
    competitorScore: 78,
    executionScore: 58,
    priorityScore: 45,
    priorityLevel: "Média",
    confidenceScore: 45,
    confidenceLevel: "Média",
    primaryTheme: "Segurança Pública",
    secondaryThemes: ["Infraestrutura", "Emprego"],
    recommendedAction:
      "Incluir no planejamento das próximas 2 semanas. Iniciar com presença digital.",
    topCompetitor: "Carlos Drummond (score 78 — forte)",
    sources: ["TSE 2022", "Mídia local"],
    lastUpdated: "mai 2026",
    dataNote: "Simulado para demonstração",
    opportunityFactors: [
      { label: "Afinidade Temática", value: 55, weight: 0.25, description: "Afinidade moderada com temas disponíveis" },
      { label: "Histórico Eleitoral", value: 58, weight: 0.20, description: "Histórico dividido entre partidos" },
      { label: "Taxa de Abstenção", value: 62, weight: 0.15, description: "Abstenção moderada" },
      { label: "Crescimento Populacional", value: 55, weight: 0.10, description: "Crescimento estável" },
      { label: "Engajamento Digital", value: 60, weight: 0.15, description: "Engajamento médio" },
      { label: "Fraqueza do Concorrente", value: 22, weight: 0.10, description: "Adversário forte neste território" },
      { label: "Capacidade de Execução", value: 58, weight: 0.05, description: "Execução parcialmente viável" },
    ],
    riskFactors: [
      { label: "Força do Concorrente", value: 78, weight: 0.25, description: "Adversário com score muito alto aqui" },
      { label: "Sensibilidade Temática", value: 65, weight: 0.20, description: "Segurança pública é tema sensível" },
      { label: "Histórico Desfavorável", value: 60, weight: 0.15, description: "Histórico parcialmente desfavorável" },
      { label: "Mídia Negativa", value: 55, weight: 0.15, description: "Cobertura de mídia adversa moderada" },
      { label: "Risco Jurídico", value: 40, weight: 0.05, description: "Atenção a narrativas de segurança" },
    ],
  },
  {
    id: "sorocaba",
    name: "Sorocaba — Centro",
    state: "SP",
    municipality: "Sorocaba",
    region: "Centro",
    opportunityScore: 71,
    riskScore: 42,
    thematicAffinityScore: 74,
    competitorScore: 49,
    executionScore: 55,
    priorityScore: 63,
    priorityLevel: "Média",
    confidenceScore: 42,
    confidenceLevel: "Média",
    primaryTheme: "Educação",
    secondaryThemes: ["Saúde", "Emprego"],
    recommendedAction:
      "Incluir no planejamento das próximas 2 semanas. Iniciar com presença digital.",
    topCompetitor: "Carlos Drummond (score 78 — moderado aqui)",
    sources: ["TSE 2022", "IBGE Censo 2022"],
    lastUpdated: "mai 2026",
    dataNote: "Simulado para demonstração",
    opportunityFactors: [
      { label: "Afinidade Temática", value: 74, weight: 0.25, description: "Educação tem boa ressonância em Sorocaba" },
      { label: "Histórico Eleitoral", value: 62, weight: 0.20, description: "Histórico com potencial moderado" },
      { label: "Taxa de Abstenção", value: 70, weight: 0.15, description: "Abstenção acima da média" },
      { label: "Crescimento Populacional", value: 68, weight: 0.10, description: "Crescimento urbano estável" },
      { label: "Engajamento Digital", value: 65, weight: 0.15, description: "Engajamento moderado-alto" },
      { label: "Fraqueza do Concorrente", value: 55, weight: 0.10, description: "Adversário com presença moderada" },
      { label: "Capacidade de Execução", value: 55, weight: 0.05, description: "Execução viável com planejamento" },
    ],
    riskFactors: [
      { label: "Força do Concorrente", value: 49, weight: 0.25, description: "Adversário com score médio" },
      { label: "Sensibilidade Temática", value: 35, weight: 0.20, description: "Educação é tema de baixa sensibilidade" },
      { label: "Histórico Desfavorável", value: 40, weight: 0.15, description: "Alguns episódios desfavoráveis" },
      { label: "Mídia Negativa", value: 38, weight: 0.15, description: "Cobertura negativa baixa-moderada" },
      { label: "Risco Jurídico", value: 20, weight: 0.05, description: "Baixo risco jurídico" },
    ],
  },
  {
    id: "sp-leste",
    name: "São Paulo — Zona Leste",
    state: "SP",
    municipality: "São Paulo",
    region: "Zona Leste",
    opportunityScore: 88,
    riskScore: 31,
    thematicAffinityScore: 85,
    competitorScore: 38,
    executionScore: 48,
    priorityScore: 79,
    priorityLevel: "Alta",
    confidenceScore: 55,
    confidenceLevel: "Média",
    primaryTheme: "Saúde Pública",
    secondaryThemes: ["Segurança", "Transporte"],
    recommendedAction:
      "Alocar equipe de rua + tráfego pago imediatamente. Produzir vídeo e validar no Sinal Verde.",
    topCompetitor: "Fernanda Lopes (score 61 — moderada)",
    sources: ["TSE 2022", "IBGE Censo 2022", "Google Trends (30d)"],
    lastUpdated: "jun 2026",
    dataNote: "Simulado para demonstração",
    opportunityFactors: [
      { label: "Afinidade Temática", value: 85, weight: 0.25, description: "Alta demanda por saúde e transporte público" },
      { label: "Histórico Eleitoral", value: 80, weight: 0.20, description: "Histórico com ampla base potencial" },
      { label: "Taxa de Abstenção", value: 90, weight: 0.15, description: "Abstenção muito alta — grande eleitorado disponível" },
      { label: "Crescimento Populacional", value: 78, weight: 0.10, description: "Alta densidade e crescimento populacional" },
      { label: "Engajamento Digital", value: 82, weight: 0.15, description: "Alto engajamento em conteúdo político" },
      { label: "Fraqueza do Concorrente", value: 72, weight: 0.10, description: "Concorrentes com presença limitada na Zona Leste" },
      { label: "Capacidade de Execução", value: 48, weight: 0.05, description: "Execução viável mas com limitações logísticas" },
    ],
    riskFactors: [
      { label: "Força do Concorrente", value: 38, weight: 0.25, description: "Adversária moderada na Zona Leste" },
      { label: "Sensibilidade Temática", value: 28, weight: 0.20, description: "Temas escolhidos são seguros" },
      { label: "Histórico Desfavorável", value: 22, weight: 0.15, description: "Sem histórico negativo relevante" },
      { label: "Mídia Negativa", value: 30, weight: 0.15, description: "Baixa exposição negativa na mídia local" },
      { label: "Risco Jurídico", value: 15, weight: 0.05, description: "Baixo risco jurídico" },
    ],
  },
  {
    id: "jundiai",
    name: "Jundiaí",
    state: "SP",
    municipality: "Jundiaí",
    region: "Geral",
    opportunityScore: 55,
    riskScore: 48,
    thematicAffinityScore: 60,
    competitorScore: 52,
    executionScore: 61,
    priorityScore: 54,
    priorityLevel: "Média",
    confidenceScore: 38,
    confidenceLevel: "Baixa",
    primaryTheme: "Desenvolvimento Local",
    secondaryThemes: ["Emprego", "Infraestrutura"],
    recommendedAction:
      "Incluir no planejamento das próximas 2 semanas. Iniciar com presença digital.",
    topCompetitor: "Renato Barbosa (score 41 — fraco aqui)",
    sources: ["TSE 2022"],
    lastUpdated: "abr 2026",
    dataNote: "Simulado para demonstração",
    opportunityFactors: [
      { label: "Afinidade Temática", value: 60, weight: 0.25, description: "Desenvolvimento local com ressonância moderada" },
      { label: "Histórico Eleitoral", value: 52, weight: 0.20, description: "Histórico dividido" },
      { label: "Taxa de Abstenção", value: 55, weight: 0.15, description: "Abstenção moderada" },
      { label: "Crescimento Populacional", value: 58, weight: 0.10, description: "Crescimento estável" },
      { label: "Engajamento Digital", value: 50, weight: 0.15, description: "Engajamento médio" },
      { label: "Fraqueza do Concorrente", value: 60, weight: 0.10, description: "Adversários com presença limitada" },
      { label: "Capacidade de Execução", value: 61, weight: 0.05, description: "Execução viável" },
    ],
    riskFactors: [
      { label: "Força do Concorrente", value: 52, weight: 0.25, description: "Score médio dos adversários" },
      { label: "Sensibilidade Temática", value: 42, weight: 0.20, description: "Desenvolvimento local tem sensibilidade moderada" },
      { label: "Histórico Desfavorável", value: 40, weight: 0.15, description: "Histórico ligeiramente desfavorável" },
      { label: "Mídia Negativa", value: 45, weight: 0.15, description: "Cobertura moderada" },
      { label: "Risco Jurídico", value: 25, weight: 0.05, description: "Risco jurídico baixo" },
    ],
  },
  {
    id: "piracicaba",
    name: "Piracicaba",
    state: "SP",
    municipality: "Piracicaba",
    region: "Geral",
    opportunityScore: 42,
    riskScore: 58,
    thematicAffinityScore: 45,
    competitorScore: 61,
    executionScore: 38,
    priorityScore: 35,
    priorityLevel: "Baixa",
    confidenceScore: 35,
    confidenceLevel: "Baixa",
    primaryTheme: "Segurança Pública",
    secondaryThemes: ["Saúde", "Educação"],
    recommendedAction:
      "Monitorar. Ação direta não recomendada no momento — risco ou baixa execução.",
    topCompetitor: "Carlos Drummond (score 78 — forte aqui)",
    sources: ["TSE 2022"],
    lastUpdated: "abr 2026",
    dataNote: "Simulado para demonstração",
    opportunityFactors: [
      { label: "Afinidade Temática", value: 45, weight: 0.25, description: "Afinidade temática baixa com temas disponíveis" },
      { label: "Histórico Eleitoral", value: 38, weight: 0.20, description: "Histórico desfavorável" },
      { label: "Taxa de Abstenção", value: 48, weight: 0.15, description: "Abstenção moderada" },
      { label: "Crescimento Populacional", value: 42, weight: 0.10, description: "Crescimento estagnado" },
      { label: "Engajamento Digital", value: 40, weight: 0.15, description: "Baixo engajamento digital" },
      { label: "Fraqueza do Concorrente", value: 30, weight: 0.10, description: "Adversário muito forte neste território" },
      { label: "Capacidade de Execução", value: 38, weight: 0.05, description: "Execução comprometida" },
    ],
    riskFactors: [
      { label: "Força do Concorrente", value: 61, weight: 0.25, description: "Adversário dominante em Piracicaba" },
      { label: "Sensibilidade Temática", value: 55, weight: 0.20, description: "Segurança é tema sensível e dominado" },
      { label: "Histórico Desfavorável", value: 52, weight: 0.15, description: "Histórico desfavorável na região" },
      { label: "Mídia Negativa", value: 50, weight: 0.15, description: "Cobertura negativa moderada" },
      { label: "Risco Jurídico", value: 35, weight: 0.05, description: "Risco moderado" },
    ],
  },
  {
    id: "sp-abc",
    name: "ABC Paulista",
    state: "SP",
    municipality: "São Bernardo / Santo André / São Caetano",
    region: "ABC",
    opportunityScore: 65,
    riskScore: 55,
    thematicAffinityScore: 68,
    competitorScore: 58,
    executionScore: 44,
    priorityScore: 56,
    priorityLevel: "Média",
    confidenceScore: 44,
    confidenceLevel: "Média",
    primaryTheme: "Emprego",
    secondaryThemes: ["Saúde", "Meio Ambiente"],
    recommendedAction:
      "Incluir no planejamento das próximas 2 semanas. Iniciar com presença digital.",
    topCompetitor: "Carlos Drummond (score 78 — moderado aqui)",
    sources: ["TSE 2022", "IBGE Censo 2022"],
    lastUpdated: "mai 2026",
    dataNote: "Simulado para demonstração",
    opportunityFactors: [
      { label: "Afinidade Temática", value: 68, weight: 0.25, description: "Emprego e indústria com alta ressonância no ABC" },
      { label: "Histórico Eleitoral", value: 60, weight: 0.20, description: "Histórico competitivo" },
      { label: "Taxa de Abstenção", value: 65, weight: 0.15, description: "Abstenção acima da média" },
      { label: "Crescimento Populacional", value: 55, weight: 0.10, description: "Região com crescimento estável" },
      { label: "Engajamento Digital", value: 62, weight: 0.15, description: "Engajamento médio-alto" },
      { label: "Fraqueza do Concorrente", value: 45, weight: 0.10, description: "Adversários com presença moderada" },
      { label: "Capacidade de Execução", value: 44, weight: 0.05, description: "Execução limitada atualmente" },
    ],
    riskFactors: [
      { label: "Força do Concorrente", value: 58, weight: 0.25, description: "Adversário moderado no ABC" },
      { label: "Sensibilidade Temática", value: 50, weight: 0.20, description: "Emprego e ambiente têm sensibilidade moderada" },
      { label: "Histórico Desfavorável", value: 48, weight: 0.15, description: "Algum histórico desfavorável" },
      { label: "Mídia Negativa", value: 45, weight: 0.15, description: "Cobertura moderada" },
      { label: "Risco Jurídico", value: 30, weight: 0.05, description: "Risco jurídico baixo" },
    ],
  },
];
