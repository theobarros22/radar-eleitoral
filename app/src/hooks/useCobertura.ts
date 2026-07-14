import { useEffect, useState } from "react";
import { supabase } from "~/lib/supabase";

export interface CoberturaUf {
  sg_uf: string;
  dimensao: string;
  cobertura_pct: number;
  detalhe: string;
  atualizado_em: string;
}

export function useCobertura(sg_uf: string | null | undefined) {
  const [cobertura, setCobertura] = useState<CoberturaUf[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadCobertura() {
      if (!sg_uf) {
        setCobertura([]);
        setLoading(false);
        return;
      }

      setLoading(true);
      try {
        const { data, error } = await (supabase as any)
          .from("cobertura_uf")
          .select("*")
          .eq("sg_uf", sg_uf);

        if (error) {
          console.error("Erro ao carregar cobertura_uf:", error);
          setCobertura([]);
        } else {
          setCobertura(data || []);
        }
      } catch (err) {
        console.error("Exceção ao carregar cobertura_uf:", err);
      } finally {
        setLoading(false);
      }
    }

    loadCobertura();
  }, [sg_uf]);

  return { cobertura, loading };
}
