import { useCallback, useEffect, useState } from "react";
import { supabase } from "~/lib/supabase";

export interface UsageItem {
  metric: string;
  used: number;
  limit_value: number;
  remaining: number;
  usage_percent: number;
  plan_code: string;
}

export function useUsage(campaignId?: string) {
  const [items, setItems] = useState<UsageItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!campaignId) {
      setItems([]);
      return;
    }

    setLoading(true);
    setError(null);
    const { data, error: rpcError } = await (supabase as any).rpc("get_campaign_usage", {
      p_campaign_id: campaignId,
    });

    if (rpcError) {
      setError(rpcError.message);
      setItems([]);
    } else {
      setItems((data ?? []) as UsageItem[]);
    }
    setLoading(false);
  }, [campaignId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return {
    items,
    plan: items[0]?.plan_code ?? "starter",
    loading,
    error,
    refresh,
  };
}
