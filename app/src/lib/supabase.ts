import { createClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import { cleanEnvValue } from "./env";

export const supabaseUrl = cleanEnvValue(import.meta.env.VITE_SUPABASE_URL);
export const supabaseAnonKey = cleanEnvValue(import.meta.env.VITE_SUPABASE_ANON_KEY);

// Sem fallback para producao: ambiente mal configurado deve falhar alto,
// nunca apontar silenciosamente para o banco de producao.
if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    "VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY sao obrigatorias. Configure app/.env (local) ou as Environment Variables na Vercel.",
  );
}

export const supabase = createClient<Database>(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    storageKey: "radar-eleitoral-auth",
  },
});

// Server-side client (Edge Functions)
export function createServerClient(accessToken?: string) {
  return createClient<Database>(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: {
      headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
    },
  });
}
