// ============================================================
// TEMAS TERRITORIAIS — Cores e ícones globais
// Usar em TODO lugar: mapa, gráficos, relatórios, dashboards
// ============================================================

export type TemaTerritorial =
  | "educacao"
  | "saude"
  | "seguranca"
  | "saneamento"
  | "transporte"
  | "economia"
  | "meio_ambiente"
  | "habitacao"
  | "cultura_lazer"
  | "politica";

export type Sentimento = "positivo" | "negativo" | "neutro";

export interface TemaConfig {
  key: TemaTerritorial;
  label: string;
  cor: string;        // HEX principal
  corGlow: string;    // rgba para box-shadow / glow
  corBg: string;      // fundo sutil (10% opacity)
  emoji: string;      // fallback visual rápido
}

/**
 * PALETA DE CORES POR TEMA
 * Cada tema tem cor única — reconhecível instantaneamente no mapa e gráficos.
 * Critério: contraste máximo entre temas adjacentes no mapa.
 */
export const TEMAS: Record<TemaTerritorial, TemaConfig> = {
  educacao: {
    key: "educacao",
    label: "Educação",
    cor: "#3B82F6",        // azul
    corGlow: "rgba(59, 130, 246, 0.4)",
    corBg: "rgba(59, 130, 246, 0.1)",
    emoji: "📚",
  },
  saude: {
    key: "saude",
    label: "Saúde",
    cor: "#EF4444",        // vermelho
    corGlow: "rgba(239, 68, 68, 0.4)",
    corBg: "rgba(239, 68, 68, 0.1)",
    emoji: "🏥",
  },
  seguranca: {
    key: "seguranca",
    label: "Segurança",
    cor: "#F97316",        // laranja
    corGlow: "rgba(249, 115, 22, 0.4)",
    corBg: "rgba(249, 115, 22, 0.1)",
    emoji: "🔒",
  },
  saneamento: {
    key: "saneamento",
    label: "Saneamento",
    cor: "#06B6D4",        // ciano
    corGlow: "rgba(6, 182, 212, 0.4)",
    corBg: "rgba(6, 182, 212, 0.1)",
    emoji: "💧",
  },
  transporte: {
    key: "transporte",
    label: "Transporte",
    cor: "#A855F7",        // roxo
    corGlow: "rgba(168, 85, 247, 0.4)",
    corBg: "rgba(168, 85, 247, 0.1)",
    emoji: "🚌",
  },
  economia: {
    key: "economia",
    label: "Economia",
    cor: "#58FF3A",        // verde neon (primary)
    corGlow: "rgba(88, 255, 58, 0.4)",
    corBg: "rgba(88, 255, 58, 0.1)",
    emoji: "💰",
  },
  meio_ambiente: {
    key: "meio_ambiente",
    label: "Meio Ambiente",
    cor: "#10B981",        // verde esmeralda
    corGlow: "rgba(16, 185, 129, 0.4)",
    corBg: "rgba(16, 185, 129, 0.1)",
    emoji: "🌿",
  },
  habitacao: {
    key: "habitacao",
    label: "Habitação",
    cor: "#F59E0B",        // amarelo
    corGlow: "rgba(245, 158, 11, 0.4)",
    corBg: "rgba(245, 158, 11, 0.1)",
    emoji: "🏠",
  },
  cultura_lazer: {
    key: "cultura_lazer",
    label: "Cultura e Lazer",
    cor: "#EC4899",        // rosa
    corGlow: "rgba(236, 72, 153, 0.4)",
    corBg: "rgba(236, 72, 153, 0.1)",
    emoji: "🎭",
  },
  politica: {
    key: "politica",
    label: "Política",
    cor: "#8B5CF6",        // violeta
    corGlow: "rgba(139, 92, 246, 0.4)",
    corBg: "rgba(139, 92, 246, 0.1)",
    emoji: "🏛️",
  },
};

/** Lista ordenada para renderizar em UIs */
export const TEMAS_LIST: TemaConfig[] = Object.values(TEMAS);

/** Cores do sentimento */
export const SENTIMENTO_CORES: Record<Sentimento, string> = {
  positivo: "#58FF3A",
  negativo: "#FF5C5C",
  neutro: "#A0A0A0",
};

/** Helper: retorna config do tema (fallback para politica) */
export function getTema(key: string): TemaConfig {
  return TEMAS[key as TemaTerritorial] ?? TEMAS.politica;
}
