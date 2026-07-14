// Monta o payload de upsert para public.candidato_perfil a partir do DNA gerado
// (IA ou fallback). Mantém o mesmo formato que analise/candidato/index.tsx espera
// ao LER de volta: temas_secundarios como objeto { list, dna_politico, dna_profissional,
// dna_eleitoral }, nao um array simples — ver ensureDnaRecord() no mesmo arquivo.

export interface CandidatoDnaParsed {
  arquetipo?: string | null;
  temas_principais?: string[] | null;
  temas_secundarios?: string[] | null;
  tom_comunicacao?: string | null;
  forca_narrativa?: number | null;
  resumo_executivo?: string | null;
  espectro_ideologico?: string | null;
  modelo_ia?: string | null;
  dna_profissional?: Record<string, number> | null;
  dna_politico?: Record<string, number> | null;
  dna_eleitoral?: Record<string, number> | null;
}

export function buildCandidatoPerfilPayload(campanhaId: string, parsed: CandidatoDnaParsed) {
  return {
    campanha_id: campanhaId,
    arquetipo: parsed.arquetipo ?? null,
    temas_principais: parsed.temas_principais ?? [],
    temas_secundarios: {
      list: parsed.temas_secundarios ?? [],
      dna_politico: parsed.dna_politico ?? {},
      dna_profissional: parsed.dna_profissional ?? {},
      dna_eleitoral: parsed.dna_eleitoral ?? {},
    },
    tom_comunicacao: parsed.tom_comunicacao ?? null,
    forca_narrativa: parsed.forca_narrativa ?? null,
    resumo_executivo: parsed.resumo_executivo ?? null,
    espectro_ideologico: parsed.espectro_ideologico ?? null,
    modelo_ia: parsed.modelo_ia ?? null,
    gerado_em: new Date().toISOString(),
  };
}
