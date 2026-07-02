import { useState, useEffect } from "react";
import { supabase } from "~/lib/supabase";
import type { Database } from "~/lib/database.types";

export type Campanha = Database["public"]["Tables"]["campanhas"]["Row"] & {
  nm_municipio?: string | null;
  url_foto?: string | null;
  links_redes?: any;
};


export function useCampanha() {
  const [campanha, setCampanha] = useState<Campanha | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetch() {
      setLoading(true);
      setError(null);
      setCampanha(null);

      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
          throw new Error("Usuario nao autenticado.");
        }

        const { data, error: err } = await supabase
          .from("campanhas")
          .select("*")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        if (err) throw err;
        if (!data) {
          throw new Error("Nenhuma campanha real foi encontrada para este usuario.");
        }
        setCampanha(data);
      } catch (e: any) {
        setError(e.message ?? "Erro ao carregar campanha");
        setCampanha(null);
      } finally {
        setLoading(false);
      }
    }
    fetch();
  }, []);

  return { campanha, loading, error };
}
