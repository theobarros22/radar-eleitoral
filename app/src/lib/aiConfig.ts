import { supabase, supabaseAnonKey } from "~/lib/supabase";

export const AI_PROVIDER = "gemini";
export const AI_MODEL = "gemini-3.5-flash";
export const AI_TEMPERATURE = 0.2;
export const AI_MAX_TOKENS = 4096;

/**
 * Chama o ai-gateway autenticado.
 * campanhaId é obrigatório no backend (quota + RLS) — passe sempre a campanha ativa.
 */
export async function fetchGemini(
  prompt: string,
  systemInstruction?: string,
  responseMimeType: "text/plain" | "application/json" = "text/plain",
  campanhaId?: string | null,
): Promise<string> {
  const backendUrl = import.meta.env.VITE_AI_BACKEND_URL || "";

  if (!backendUrl) {
    throw new Error(
      "IA não configurada (VITE_AI_BACKEND_URL ausente). Nenhuma recomendação foi gerada — " +
      "o sistema não produz respostas fabricadas. Configure o gateway de IA seguro."
    );
  }

  if (!campanhaId) {
    throw new Error(
      "campanha_id ausente para o gateway de IA. Selecione uma campanha ativa antes de gerar conteúdo."
    );
  }

  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  const accessToken = sessionData.session?.access_token;

  if (sessionError || !accessToken) {
    throw new Error("Sessao autenticada ausente para consultar o gateway de IA. Faca login novamente.");
  }

  const response = await fetch(backendUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: supabaseAnonKey,
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({
      prompt,
      systemInstruction,
      responseMimeType,
      campanha_id: campanhaId,
    }),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(
      `Falha ao consultar o gateway de IA (HTTP ${response.status}). ` +
      `Nenhuma recomendação foi gerada. ${detail}`.trim()
    );
  }

  const data = await response.json();
  const text = data.text || data.response || "";
  if (!text) throw new Error("Gateway de IA retornou resposta vazia. Nenhuma recomendação foi gerada.");
  return text;
}
