// Auto-generated types — atualizar com supabase gen types
export type Database = {
  public: {
    Tables: {
      campanhas: {
        Row: {
          id: string;
          user_id: string;
          nome_candidato: string;
          cargo: string;
          sg_uf: string;
          sg_partido: string;
          nr_candidato: string | null;
          orcamento: number | null;
          nm_municipio: string | null;
          url_foto: string | null;
          links_redes: Record<string, unknown> | null;
          status: string;
          plano: "trial" | "basic" | "pro";
          trial_inicio: string | null;
          trial_fim: string | null;
          created_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["campanhas"]["Row"], "id" | "created_at">;
        Update: Partial<Database["public"]["Tables"]["campanhas"]["Insert"]>;
      };
      tse_locais_votacao: {
        Row: {
          id: string;
          ano_eleicao: number;
          sg_uf: string;
          cd_municipio: number;
          nm_municipio: string;
          nr_zona: number;
          nm_local: string;
          ds_endereco: string;
          latitude: number | null;
          longitude: number | null;
          geo: unknown | null;
        };
      };
      scores_territoriais: {
        Row: {
          id: string;
          campanha_id: string;
          cd_municipio: number;
          sg_uf: string;
          nr_zona: number | null;
          ioc: number;
          iat: number;
          cvp: number;
          risco: number;
          concorrencia: number;
          score_prioridade: number;
          classificacao: string;
          explicacao: Record<string, unknown>;
          calculado_em: string;
        };
      };
      recomendacoes: {
        Row: {
          id: string;
          campanha_id: string;
          tipo: string | null;
          titulo: string | null;
          conteudo: Record<string, unknown> | null;
          created_at: string;
        };
      };
      inteligencia_territorial: {
        Row: {
          id: string;
          campanha_id: string;
          titulo: string;
          resumo: string | null;
          fonte: string | null;
          url_fonte: string | null;
          tema: string | null;
          sentimento: string | null;
          urgencia: number | null;
          bairro: string | null;
          latitude: number | null;
          longitude: number | null;
          data_publicacao: string | null;
          criado_em: string;
          ativo: boolean;
        };
      };
      mv_resumo_municipio: {
        Row: {
          sg_uf: string;
          cd_municipio: number;
          nm_municipio: string;
          total_zonas: number;
          total_secoes: number;
          total_votos: number;
        };
      };
    };
    Functions: {
      fn_locais_no_raio: {
        Args: { p_lat: number; p_lon: number; p_raio: number };
        Returns: Array<{
          id: string;
          nm_local: string;
          latitude: number;
          longitude: number;
          distancia_metros: number;
          nr_zona: number;
          cd_municipio: number;
        }>;
      };
    };
  };
};
