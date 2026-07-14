import { useCallback, useEffect, useState } from "react";
import { supabase } from "~/lib/supabase";

export interface ScoreSnapshot {
  id: string;
  campanha_id: string;
  territorio_tipo: string;
  territorio_id: string;
  modelo_id: string;
  data_referencia: string;
  ioc: number | null;
  iat: number | null;
  cvp: number | null;
  eficiencia_custo: number | null;
  concorrencia: number | null;
  momentum: number | null;
  capacidade_operacional: number | null;
  risco: number | null;
  confianca: number;
  score_prioridade: number | null;
  componentes_json: any;
  evidencias_json: any;
  criado_em: string;
}

export function useScoreSnapshots(campanhaId: string | null) {
  const [snapshots, setSnapshots] = useState<ScoreSnapshot[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshNonce, setRefreshNonce] = useState(0);

  const refresh = useCallback(() => {
    setRefreshNonce((value) => value + 1);
  }, []);

  useEffect(() => {
    if (!campanhaId) {
      setSnapshots([]);
      setLoading(false);
      setError(null);
      return;
    }

    async function fetchSnapshots() {
      setLoading(true);
      setError(null);
      try {
        // First get the modelo_id for 'territorial_v1'
        const { data: modelo, error: modeloErr } = await (supabase as any)
          .from("modelos_score")
          .select("id")
          .eq("codigo", "territorial_v1")
          .single();

        if (modeloErr) {
          if (modeloErr.code === "PGRST116") {
            throw new Error("Modelo territorial_v1 não encontrado");
          }
          throw modeloErr;
        }

        const { data, error: err } = await (supabase as any)
          .from("score_snapshots")
          .select("*")
          .eq("campanha_id", campanhaId)
          .eq("modelo_id", modelo.id)
          .eq("territorio_tipo", "zona")
          .order("score_prioridade", { ascending: false });

        if (err) throw err;
        setSnapshots(data ?? []);
      } catch (e: any) {
        console.error("Erro ao buscar score_snapshots:", e);
        const message = e?.message ?? "Erro ao carregar snapshots";
        setError(message);
        setSnapshots([]);
      } finally {
        setLoading(false);
      }
    }
    fetchSnapshots();
  }, [campanhaId, refreshNonce]);

  return { snapshots, loading, error, refresh };
}
