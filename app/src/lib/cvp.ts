export type CvpScenarioName = "conservador" | "central" | "otimista";

export interface CvpScenarioParams {
  cpm: number;
  fatorFrequencia: number;
  taxaEngajamento: number;
  taxaAfinidade: number;
  taxaConversao: number;
}

export interface CvpTerritoryInput {
  id: string;
  name: string;
  municipalityCode: number;
  state: string;
  ioc: number;
  voters: number;
}

export interface CvpScenarioProjection {
  scenario: CvpScenarioName;
  budget: number;
  impressions: number;
  reach: number;
  support: number;
  cvp: number;
  summary: string;
}

export interface CvpTerritoryProjection extends CvpTerritoryInput {
  weight: number;
  allocatedBudget: number;
  conservative: CvpScenarioProjection;
  central: CvpScenarioProjection;
  optimistic: CvpScenarioProjection;
}

export interface CvpSimulationInput {
  budget: number;
  territories: CvpTerritoryInput[];
}

export interface CvpSimulationResult {
  budget: number;
  territories: CvpTerritoryProjection[];
  conservative: CvpScenarioProjection;
  central: CvpScenarioProjection;
  optimistic: CvpScenarioProjection;
}

export const CVP_MODEL_VERSION = "cvp_v1_2026_07";

export const CVP_PARAMS_HIPOTESE: Record<CvpScenarioName, CvpScenarioParams> = {
  conservador: {
    cpm: 28,
    fatorFrequencia: 1.15,
    taxaEngajamento: 0.012,
    taxaAfinidade: 0.28,
    taxaConversao: 0.04,
  },
  central: {
    cpm: 18,
    fatorFrequencia: 1.35,
    taxaEngajamento: 0.018,
    taxaAfinidade: 0.36,
    taxaConversao: 0.055,
  },
  otimista: {
    cpm: 12,
    fatorFrequencia: 1.7,
    taxaEngajamento: 0.025,
    taxaAfinidade: 0.46,
    taxaConversao: 0.075,
  },
};

function safeNumber(value: number) {
  return Number.isFinite(value) ? value : 0;
}

function round(value: number) {
  return Math.round(value * 100) / 100;
}

function normalizeBudget(value: number) {
  return Math.max(0, safeNumber(value));
}

function computeScenario(budget: number, scenario: CvpScenarioName, params: CvpScenarioParams): CvpScenarioProjection {
  const normalizedBudget = normalizeBudget(budget);
  if (normalizedBudget <= 0) {
    return {
      scenario,
      budget: 0,
      impressions: 0,
      reach: 0,
      support: 0,
      cvp: 0,
      summary: "Sem verba alocada.",
    };
  }

  const impressions = (normalizedBudget / params.cpm) * 1000;
  const reach = impressions * params.fatorFrequencia;
  const support = reach * params.taxaEngajamento * params.taxaAfinidade * params.taxaConversao;
  const cvp = support > 0 ? normalizedBudget / support : 0;

  return {
    scenario,
    budget: round(normalizedBudget),
    impressions: round(impressions),
    reach: round(reach),
    support: round(support),
    cvp: round(cvp),
    summary: `CPM base de R$ ${params.cpm.toFixed(2)} com frequência x${params.fatorFrequencia.toFixed(2)}.`,
  };
}

function territoryWeight(territory: CvpTerritoryInput) {
  const ioc = Math.max(territory.ioc, 1);
  const voters = Math.max(territory.voters, 1);
  return ioc * voters;
}

function buildTerritoryProjection(
  territory: CvpTerritoryInput,
  allocatedBudget: number,
): CvpTerritoryProjection {
  return {
    ...territory,
    weight: territoryWeight(territory),
    allocatedBudget: round(allocatedBudget),
    conservative: computeScenario(allocatedBudget, "conservador", CVP_PARAMS_HIPOTESE.conservador),
    central: computeScenario(allocatedBudget, "central", CVP_PARAMS_HIPOTESE.central),
    optimistic: computeScenario(allocatedBudget, "otimista", CVP_PARAMS_HIPOTESE.otimista),
  };
}

export function projectCvpScenario(budget: number, scenario: CvpScenarioName) {
  return computeScenario(budget, scenario, CVP_PARAMS_HIPOTESE[scenario]);
}

export function buildCvpSimulation({ budget, territories }: CvpSimulationInput): CvpSimulationResult {
  const normalizedBudget = normalizeBudget(budget);
  const weights = territories.map((territory) => territoryWeight(territory));
  const totalWeight = weights.reduce((sum, value) => sum + value, 0);
  const allocatedTerritories = territories.map((territory, index) => {
    const share = totalWeight > 0 ? weights[index] / totalWeight : 0;
    return buildTerritoryProjection(territory, normalizedBudget * share);
  });

  return {
    budget: round(normalizedBudget),
    territories: allocatedTerritories,
    conservative: projectCvpScenario(normalizedBudget, "conservador"),
    central: projectCvpScenario(normalizedBudget, "central"),
    optimistic: projectCvpScenario(normalizedBudget, "otimista"),
  };
}
