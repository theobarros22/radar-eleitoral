import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useAuth } from "~/auth/AuthProvider";
import type { Database } from "~/lib/database.types";
import { supabase } from "~/lib/supabase";

export type Campanha = Database["public"]["Tables"]["campanhas"]["Row"];

interface CampaignContextValue {
  campanhas: Campanha[];
  campanha: Campanha | null;
  loading: boolean;
  error: string | null;
  selectCampanha: (campanhaId: string) => void;
  clearCampanha: () => void;
  refreshCampanhas: () => Promise<void>;
}

export const ACTIVE_CAMPAIGN_KEY = "radar.activeCampaignId";
const CampaignContext = createContext<CampaignContextValue | null>(null);

export function CampaignProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [campanhas, setCampanhas] = useState<Campanha[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refreshCampanhas = useCallback(async () => {
    if (!user) {
      setCampanhas([]);
      setActiveId(null);
      return;
    }

    setLoading(true);
    setError(null);
    const { data, error: queryError } = await (supabase as any)
      .from("campanhas")
      .select("*")
      .order("created_at", { ascending: false });

    if (queryError) {
      setError(queryError.message);
      setCampanhas([]);
      setLoading(false);
      return;
    }

    const nextCampanhas = (data ?? []) as Campanha[];
    setCampanhas(nextCampanhas);
    const storedId = window.localStorage.getItem(ACTIVE_CAMPAIGN_KEY);
    const validStoredId = nextCampanhas.some((item) => item.id === storedId);
    const preferred = validStoredId
      ? storedId
      : nextCampanhas.find((item) => item.status === "ativa")?.id ?? nextCampanhas[0]?.id ?? null;

    setActiveId(preferred);
    if (preferred) window.localStorage.setItem(ACTIVE_CAMPAIGN_KEY, preferred);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    refreshCampanhas();
  }, [refreshCampanhas]);

  const selectCampanha = useCallback((campanhaId: string) => {
    setActiveId(campanhaId);
    window.localStorage.setItem(ACTIVE_CAMPAIGN_KEY, campanhaId);
  }, []);

  // Encerra a sessao da campanha em foco (usado ao "sair" de volta para /campanhas).
  // Nao apaga nem altera a campanha em si — so limpa qual delas esta selecionada.
  const clearCampanha = useCallback(() => {
    setActiveId(null);
    window.localStorage.removeItem(ACTIVE_CAMPAIGN_KEY);
  }, []);

  const value = useMemo<CampaignContextValue>(
    () => ({
      campanhas,
      campanha: campanhas.find((item) => item.id === activeId) ?? null,
      loading,
      error,
      selectCampanha,
      clearCampanha,
      refreshCampanhas,
    }),
    [activeId, campanhas, clearCampanha, error, loading, refreshCampanhas, selectCampanha],
  );

  return <CampaignContext.Provider value={value}>{children}</CampaignContext.Provider>;
}

export function useCampaignContext() {
  const context = useContext(CampaignContext);
  if (!context) throw new Error("useCampaignContext deve ser usado dentro de CampaignProvider");
  return context;
}
