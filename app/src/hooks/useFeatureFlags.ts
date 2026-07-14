import { useEffect, useState } from "react";
import { supabase } from "~/lib/supabase";

export interface FeatureFlag {
  rota: string;
  ativa: boolean;
  plano_minimo: string | null;
}

export function useFeatureFlags() {
  const [flags, setFlags] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadFlags() {
      try {
        const { data, error } = await (supabase as any)
          .from("feature_flags")
          .select("rota, ativa");

        if (error) {
          console.error("Erro ao carregar feature flags:", error);
          setLoading(false);
          return;
        }

        const map: Record<string, boolean> = {};
        if (data) {
          for (const item of data) {
            map[item.rota] = item.ativa;
          }
        }
        setFlags(map);
      } catch (err) {
        console.error("Exceção ao carregar feature flags:", err);
      } finally {
        setLoading(false);
      }
    }
    loadFlags();
  }, []);

  return { flags, loading };
}
