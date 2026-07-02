import { useCallback, useEffect, useState } from "react";
import { supabase } from "~/lib/supabase";
import type { Database } from "~/lib/database.types";

type ScoreTerritorial = Database["public"]["Tables"]["scores_territoriais"]["Row"];

interface UseScoresOptions {
  campanhaId: string | null;
  limit?: number;
  orderBy?: "score_prioridade" | "ioc" | "iat" | "cvp";
}

export function useScores({ campanhaId, limit = 10, orderBy = "score_prioridade" }: UseScoresOptions) {
  const [scores, setScores] = useState<ScoreTerritorial[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshNonce, setRefreshNonce] = useState(0);

  const refresh = useCallback(() => {
    setRefreshNonce((value) => value + 1);
  }, []);

  useEffect(() => {
    if (!campanhaId) {
      setScores([]);
      setLoading(false);
      setError(null);
      return;
    }

    async function fetch() {
      setLoading(true);
      setError(null);
      try {
        const { data, error: err } = await supabase
          .from("scores_territoriais")
          .select("id,campanha_id,cd_municipio,sg_uf,nr_zona,ioc,iat,cvp,risco,concorrencia,score_prioridade,classificacao,explicacao,calculado_em")
          .eq("campanha_id", campanhaId!)
          .order(orderBy, { ascending: false })
          .limit(limit);

        if (err) throw err;
        setScores(data ?? []);
      } catch (e: any) {
        const message = e?.message ?? "Erro ao carregar scores";
        setError(message.includes("column") || message.includes("does not exist")
          ? "Base de scores ainda nao foi gerada ou o schema nao inclui os campos esperados."
          : message);
        setScores([]);
      } finally {
        setLoading(false);
      }
    }
    fetch();
  }, [campanhaId, limit, orderBy, refreshNonce]);

  // Médias ponderadas
  const medias = scores.length
    ? {
        ioc: scores.reduce((s, r) => s + r.ioc, 0) / scores.length,
        iat: scores.reduce((s, r) => s + r.iat, 0) / scores.length,
        cvp: scores.reduce((s, r) => s + r.cvp, 0) / scores.length,
        risco: scores.reduce((s, r) => s + r.risco, 0) / scores.length,
        prioridade: scores.reduce((s, r) => s + r.score_prioridade, 0) / scores.length,
      }
    : null;

  return { scores, medias, loading, error, refresh };
}
