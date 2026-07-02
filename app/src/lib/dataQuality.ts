// ─────────────────────────────────────────────────────────────────────────────
// src/lib/dataQuality.ts
// Catálogo de Fontes de Dados e Qualidade — Radar Eleitoral IA
// ─────────────────────────────────────────────────────────────────────────────

export type DataSourceStatus =
  | "Atualizado"
  | "Parcial"
  | "Desatualizado"
  | "Simulado"
  | "Pendente";

export type SourceType =
  | "TSE"
  | "IBGE"
  | "Google Trends"
  | "Mídia Local"
  | "Redes Sociais"
  | "Upload Interno"
  | "Simulação";

export interface DataSource {
  id: string;
  name: string;
  type: SourceType;
  lastUpdate: string;
  coverage: string;
  confidenceContribution: number; // 0-100: quanto esta fonte contribui para a confiança
  status: DataSourceStatus;
  note?: string;
}

export function isDataSource(value: unknown): value is DataSource {
  return Boolean(
    value &&
      typeof value === "object" &&
      typeof (value as DataSource).id === "string" &&
      typeof (value as DataSource).name === "string" &&
      typeof (value as DataSource).type === "string" &&
      typeof (value as DataSource).status === "string",
  );
}

export function normalizeDataSources(sources: unknown): DataSource[] {
  if (!Array.isArray(sources)) return [];
  return sources.filter(isDataSource);
}

// ─── CORES POR STATUS ─────────────────────────────────────────────────────────

export const SOURCE_STATUS_COLORS: Record<DataSourceStatus, string> = {
  Atualizado:  "#58FF3A",
  Parcial:     "#F59E0B",
  Desatualizado: "#EF4444",
  Simulado:    "#64748B",
  Pendente:    "#A855F7",
};

export const SOURCE_STATUS_BG: Record<DataSourceStatus, string> = {
  Atualizado:    "rgba(88,255,58,0.08)",
  Parcial:       "rgba(245,158,11,0.08)",
  Desatualizado: "rgba(239,68,68,0.08)",
  Simulado:      "rgba(100,116,139,0.08)",
  Pendente:      "rgba(168,85,247,0.08)",
};

// ─── CATÁLOGO DE FONTES ───────────────────────────────────────────────────────

export const DATA_SOURCES: Record<string, DataSource> = {
  tse: {
    id: "tse",
    name: "TSE — Repositório de Dados Eleitorais",
    type: "TSE",
    lastUpdate: "Eleições 2022",
    coverage: "Nacional · Seção · Zona · Município",
    confidenceContribution: 85,
    status: "Parcial",
    note: "Dados de 2022. Eleições 2026 serão atualizados após o pleito. Mais confiável disponível.",
  },
  ibge: {
    id: "ibge",
    name: "IBGE — Censo e PNAD",
    type: "IBGE",
    lastUpdate: "Censo 2022",
    coverage: "Nacional · Município · Bairro",
    confidenceContribution: 80,
    status: "Parcial",
    note: "Censo 2022 publicado. Estimativas populacionais 2024 disponíveis para ajuste.",
  },
  googleTrends: {
    id: "googleTrends",
    name: "Google Trends",
    type: "Google Trends",
    lastUpdate: "Últimos 30 dias",
    coverage: "Regional · Município",
    confidenceContribution: 60,
    status: "Atualizado",
    note: "Interesse de busca. Não representa intenção de voto direta. Útil para temas e urgência.",
  },
  midiaLocal: {
    id: "midiaLocal",
    name: "Varredura de Mídia Local",
    type: "Mídia Local",
    lastUpdate: "Últimas 48h",
    coverage: "Município · Regional",
    confidenceContribution: 55,
    status: "Atualizado",
    note: "Classificação automática via IA. Sujeito a revisão humana para decisões críticas.",
  },
  redesSociais: {
    id: "redesSociais",
    name: "Análise de Redes Sociais",
    type: "Redes Sociais",
    lastUpdate: "Últimos 7 dias",
    coverage: "Candidato · Adversários · Público",
    confidenceContribution: 50,
    status: "Parcial",
    note: "Dados públicos apenas. Análise de sentimento via IA. Não inclui DMs ou grupos privados.",
  },
  uploadInterno: {
    id: "uploadInterno",
    name: "Upload Interno de Campanha",
    type: "Upload Interno",
    lastUpdate: "Variável",
    coverage: "Depende do arquivo enviado",
    confidenceContribution: 75,
    status: "Pendente",
    note: "Dados da própria campanha: pesquisas, relatórios, mapeamentos. Alta confiança quando disponível.",
  },
  simulacao: {
    id: "simulacao",
    name: "Dados Simulados — Demonstração",
    type: "Simulação",
    lastUpdate: "jun 2026",
    coverage: "Demonstrativo",
    confidenceContribution: 10,
    status: "Simulado",
    note: "Dados fictícios para demonstração do produto. Estrutura pronta para fontes reais.",
  },
};

// ─── CONJUNTOS PRÉ-MONTADOS POR TERRITÓRIO ────────────────────────────────────

export const TERRITORY_SOURCES_MOCK: Record<string, DataSource[]> = {
  "ind-centro": [DATA_SOURCES.tse, DATA_SOURCES.ibge, DATA_SOURCES.googleTrends],
  "camp-sul":   [DATA_SOURCES.tse, DATA_SOURCES.ibge],
  "camp-norte": [DATA_SOURCES.tse, DATA_SOURCES.midiaLocal],
  "sorocaba":   [DATA_SOURCES.tse, DATA_SOURCES.ibge],
  "sp-leste":   [DATA_SOURCES.tse, DATA_SOURCES.ibge, DATA_SOURCES.googleTrends],
  "jundiai":    [DATA_SOURCES.tse],
  "piracicaba": [DATA_SOURCES.tse],
  "sp-abc":     [DATA_SOURCES.tse, DATA_SOURCES.ibge],
};

// ─── HELPERS ─────────────────────────────────────────────────────────────────

export function getSourcesForTerritory(territoryId: string): DataSource[] {
  return normalizeDataSources(TERRITORY_SOURCES_MOCK[territoryId]);
}

export function isSimulatedData(sources: DataSource[]): boolean {
  return normalizeDataSources(sources).some((s) => s.type === "Simulação");
}

export function getOverallDataStatus(sources: DataSource[]): DataSourceStatus {
  const safeSources = normalizeDataSources(sources);
  if (safeSources.length === 0) return "Pendente";
  if (safeSources.every((s) => s.status === "Atualizado")) return "Atualizado";
  if (safeSources.some((s) => s.status === "Simulado")) return "Simulado";
  if (safeSources.some((s) => s.status === "Desatualizado")) return "Desatualizado";
  if (safeSources.some((s) => s.status === "Pendente")) return "Pendente";
  return "Parcial";
}
