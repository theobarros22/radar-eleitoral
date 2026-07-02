export interface BibliotecaItem {
  id: string;
  titulo: string;
  conteudo: string;
  tipo: "Narrativa" | "Roteiro" | "Discurso" | "Criativo" | "Anúncio" | "Crise" | "Diagnóstico" | "Relatório" | "Compliance" | "Plano de ação" | "Alerta";
  tema: string;
  territorio: string;
  data: string;
  status: "Rascunho" | "Em validação" | "Aprovado" | "Atenção" | "Risco" | "Revisar" | "Publicado" | "Arquivado";
  risco: "Baixo" | "Médio" | "Alto";
  origem: string;
  tags: string[];
  status_juridico: "Aprovado" | "Atenção" | "Risco" | "Reprovado" | "Sem validação";
  resultado_mockado?: {
    resumo: string;
    pontos_atencao: string[];
    recomendacao: string;
    sugestao_ajuste: string;
  };
  autor?: string;
}

const DEFAULT_ITEMS: BibliotecaItem[] = [
  {
    id: "asset-101",
    titulo: "Proposta Saúde Integral Itaipuaçu",
    conteudo: "Garantir o atendimento descentralizado com clínica da família ampliada...",
    tipo: "Narrativa",
    tema: "SAÚDE",
    territorio: "Itaipuaçu",
    data: "2026-06-12T10:00:00Z",
    status: "Aprovado",
    risco: "Baixo",
    origem: "Central de Narrativas",
    tags: ["Saúde", "Descentralização"],
    status_juridico: "Aprovado",
    autor: "Marketing",
  },
  {
    id: "asset-102",
    titulo: "Roteiro Reels: Resposta Saneamento Inoã",
    conteudo: "Hook: Você sabia que a verba do saneamento já foi liberada?...",
    tipo: "Roteiro",
    tema: "SANEAMENTO",
    territorio: "Inoã",
    data: "2026-06-11T16:30:00Z",
    status: "Atenção",
    risco: "Médio",
    origem: "Central de Narrativas",
    tags: ["Saneamento", "Reels"],
    status_juridico: "Atenção",
    resultado_mockado: {
      resumo: "Risco médio devido à menção direta de cifras orçamentárias sem citação de fonte oficial.",
      pontos_atencao: ["Dados orçamentários sem fonte explícita", "Uso do termo 'liberada' pode sugerir desvio"],
      recomendacao: "Citar o decreto ou diário oficial correspondente.",
      sugestao_ajuste: "Mudar 'verba liberada' para 'recursos previstos no orçamento municipal de 2026'."
    },
    autor: "Marketing",
  }
];

export function getBibliotecaItems(campanhaId: string | null): BibliotecaItem[] {
  if (!campanhaId) return [];
  const key = `radar_biblioteca_${campanhaId}`;
  if (typeof window === "undefined") return [];
  const saved = localStorage.getItem(key);
  if (!saved) {
    localStorage.setItem(key, JSON.stringify(DEFAULT_ITEMS));
    return DEFAULT_ITEMS;
  }
  try {
    return JSON.parse(saved);
  } catch (e) {
    return DEFAULT_ITEMS;
  }
}

export function saveBibliotecaItem(campanhaId: string | null, item: Omit<BibliotecaItem, "id">) {
  if (!campanhaId) return;
  const key = `radar_biblioteca_${campanhaId}`;
  const current = getBibliotecaItems(campanhaId);
  const newItem: BibliotecaItem = {
    ...item,
    id: `asset-${Math.floor(100000 + Math.random() * 900000)}`
  };
  const updated = [newItem, ...current];
  localStorage.setItem(key, JSON.stringify(updated));
  return newItem;
}

export function updateBibliotecaItem(campanhaId: string | null, item: BibliotecaItem) {
  if (!campanhaId) return;
  const key = `radar_biblioteca_${campanhaId}`;
  const current = getBibliotecaItems(campanhaId);
  const updated = current.map(x => x.id === item.id ? item : x);
  localStorage.setItem(key, JSON.stringify(updated));
}
