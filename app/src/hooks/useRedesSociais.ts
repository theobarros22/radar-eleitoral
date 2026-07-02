import { useEffect, useState } from "react";
import { supabase } from "~/lib/supabase";

export interface PostagemRelatorio {
  titulo: string;
  url: string;
  curtidas: number;
  comentarios: number;
  sentimento: "positivo" | "negativo" | "neutro";
}

export interface AnaliseDadosRicos {
  novos_seguidores?: number;
  crescimento_percentual?: number;
  pico_crescimento_diario?: string;
  crescimento_base?: number;
  views_totais?: number;
  total_publicacoes?: number;
  total_interacoes?: number;
  salvamentos?: number;
  compartilhamentos?: number;
  alcance_recorrente?: number;
  distribuicao_genero?: {
    feminino?: number;
    masculino?: number;
    indefinido?: number;
  };
  top_paises?: Array<{ pais: string; percentual: number }>;
  comparativo_formato?: Array<{ formato: string; engajamento: number; extra?: string }>;
  recomendacao_estrategica?: string;
}

export interface RedesSociaisData {
  id?: string;
  campanha_id?: string;
  plataforma: "instagram" | "tiktok" | "youtube";
  seguidores: number;
  alcance: number;
  engajamento: number;
  distribuicao_idade: Record<string, number>;
  relatorio_postagens: PostagemRelatorio[];
  coletado_em?: string;
  dados_analise?: AnaliseDadosRicos;
}

export function useRedesSociais(campanhaId: string | null) {
  const [dados, setDados] = useState<Record<string, RedesSociaisData>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!campanhaId) {
      setDados({});
      setError(null);
      setLoading(false);
      return;
    }

    async function fetchData() {
      setLoading(true);
      setError(null);
      try {
        const { data, error: queryError } = await (supabase
          .from("performance_redes_sociais" as any)
          .select("*") as any)
          .eq("campanha_id", campanhaId);

        if (queryError) throw queryError;

        const mapped: Record<string, RedesSociaisData> = {};
        for (const item of data ?? []) {
          mapped[item.plataforma] = {
            id: item.id,
            campanha_id: item.campanha_id,
            plataforma: item.plataforma,
            seguidores: Number(item.seguidores ?? 0),
            alcance: Number(item.alcance ?? 0),
            engajamento: Number(item.engajamento ?? 0),
            distribuicao_idade: item.distribuicao_idade ?? {},
            relatorio_postagens: item.relatorio_postagens ?? [],
            coletado_em: item.coletado_em,
            dados_analise: item.dados_analise ?? {},
          };
        }
        setDados(mapped);
      } catch (cause: any) {
        setDados({});
        setError(cause?.message ?? "Erro ao carregar dados sociais reais");
      } finally {
        setLoading(false);
      }
    }

    void fetchData();
  }, [campanhaId]);

  const salvarDados = async (novosDados: Record<string, RedesSociaisData>) => {
    if (!campanhaId) return false;

    const records = Object.values(novosDados).map((item) => ({
      campanha_id: campanhaId,
      plataforma: item.plataforma,
      seguidores: item.seguidores,
      alcance: item.alcance,
      engajamento: item.engajamento,
      distribuicao_idade: item.distribuicao_idade,
      relatorio_postagens: item.relatorio_postagens,
      dados_analise: item.dados_analise ?? {},
      atualizado_em: new Date().toISOString(),
    }));

    try {
      const { error: saveError } = await supabase
        .from("performance_redes_sociais" as any)
        .upsert(records as any, { onConflict: "campanha_id,plataforma" } as any);
      if (saveError) throw saveError;

      setDados(novosDados);
      setError(null);
      return true;
    } catch (cause: any) {
      setError(cause?.message ?? "Nao foi possivel sincronizar os dados sociais");
      return false;
    }
  };

  return { dados, salvarDados, loading, error };
}
