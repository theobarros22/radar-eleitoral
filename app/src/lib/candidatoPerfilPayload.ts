const ARQUETIPO_MAX = 120;

export function buildCandidatoPerfilPayload(campanhaId: string, parsed: any, resumoExecutivo?: string) {
  return {
    campanha_id: campanhaId,
    arquetipo: normalizeText(parsed.arquetipo, ARQUETIPO_MAX) || "ARQUETIPO NAO CLASSIFICADO",
    temas_principais: normalizeTemasPrincipais(parsed.temas_principais),
    temas_secundarios: {
      list: normalizeStringArray(parsed.temas_secundarios),
      valores: normalizeStringArray(parsed.valores),
      narrativas: normalizeStringArray(parsed.narrativas),
      vetores_linguisticos: normalizeStringArray(parsed.vetores_linguisticos),
      temas_rejeicao: normalizeStringArray(parsed.temas_rejeicao),
      posicionamento_estrategico: normalizeText(parsed.posicionamento_estrategico),
      dna_eleitoral: parsed.dna_eleitoral ?? null,
      dna_politico: parsed.dna_politico ?? null,
      dna_profissional: parsed.dna_profissional ?? null,
    },
    tom_comunicacao: normalizeText(parsed.tom_comunicacao),
    forca_narrativa: normalizeScore(parsed.forca_narrativa),
    resumo_executivo: normalizeText(resumoExecutivo || parsed.resumo_executivo),
    espectro_ideologico: normalizeText(parsed.espectro_ideologico),
    modelo_ia: normalizeText(parsed.modelo_ia || "Gemini 3.5 Flash (Centralizado)"),
  };
}

function normalizeText(value: unknown, maxLength?: number) {
  if (value == null) return "";
  const text = String(value).replace(/\s+/g, " ").trim();
  return maxLength ? text.slice(0, maxLength) : text;
}

function normalizeStringArray(value: unknown) {
  if (Array.isArray(value)) return value.map((item) => normalizeText(item)).filter(Boolean);
  if (typeof value === "string") {
    return value.split(",").map((item) => normalizeText(item)).filter(Boolean);
  }
  return [];
}

function normalizeTemasPrincipais(value: unknown) {
  if (!Array.isArray(value)) return normalizeStringArray(value);
  return value.map((tema) => {
    if (tema && typeof tema === "object" && !Array.isArray(tema)) {
      const record = tema as Record<string, unknown>;
      return {
        sigla: normalizeText(record.sigla, 12),
        titulo: normalizeText(record.titulo, 80),
        prioridade: normalizeText(record.prioridade, 30),
      };
    }
    return normalizeText(tema, 80);
  }).filter(Boolean);
}

function normalizeScore(value: unknown) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return 0.85;
  if (numeric > 1) return Math.min(1, numeric / 100);
  if (numeric < 0) return 0;
  return numeric;
}
