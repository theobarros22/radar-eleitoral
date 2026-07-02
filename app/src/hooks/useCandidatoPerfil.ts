import { useState, useEffect } from "react";
import { supabase } from "~/lib/supabase";
import type { Database } from "~/lib/database.types";

export type CandidatoPerfil = {
  id: string;
  campanha_id: string;
  arquetipo: string;
  temas_principais: any;
  temas_secundarios: any;
  tom_comunicacao: string;
  forca_narrativa: number;
  riscos_imagem: any;
  oportunidades_tematicas: any;
  publico_ideal: any;
  resumo_executivo: string;
  espectro_ideologico: string;
  gerado_em: string;
  modelo_ia: string;
};

export function useCandidatoPerfil(campanhaId: string | null) {
  const [perfil, setPerfil] = useState<CandidatoPerfil | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!campanhaId) {
      setPerfil(null);
      setLoading(false);
      return;
    }

    async function fetch() {
      setLoading(true);
      try {
        const { data, error: err } = await (supabase
          .from("candidato_perfil" as any)
          .select("*") as any)
          .eq("campanha_id", campanhaId)
          .maybeSingle();

        if (err) throw err;
        setPerfil(data);
      } catch (e: any) {
        console.error("Erro useCandidatoPerfil:", e);
        setError(e.message ?? "Erro ao carregar perfil do candidato");
      } finally {
        setLoading(false);
      }
    }
    fetch();
  }, [campanhaId]);

  return { perfil, loading, error };
}
