import { useEffect, useState } from "react";
import { supabase } from "~/lib/supabase";
import { useAuth } from "~/auth/AuthProvider";

export function usePlatformAdmin() {
  const { user, loading: authLoading } = useAuth();
  const [isPlatformAdmin, setIsPlatformAdmin] = useState(false);
  const [role, setRole] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setIsPlatformAdmin(false);
      setRole(null);
      setLoading(false);
      return;
    }
    (async () => {
      const { data } = await (supabase as any)
        .from("platform_admins")
        .select("role")
        .eq("user_id", user.id)
        .eq("ativo", true)
        .maybeSingle();
      setIsPlatformAdmin(!!data);
      setRole(data?.role ?? null);
      setLoading(false);
    })();
  }, [authLoading, user]);

  return { isPlatformAdmin, role, loading };
}
