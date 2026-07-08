import { supabase } from "~/lib/supabase";

export const AI_PROVIDER = "gemini";
export const AI_MODEL = "gemini-2.5-flash";
export const AI_TEMPERATURE = 0.2;
export const AI_MAX_TOKENS = 4096;

export async function fetchGemini(
  prompt: string,
  systemInstruction?: string,
  responseMimeType: "text/plain" | "application/json" = "text/plain"
): Promise<string> {
  const backendUrl = import.meta.env.VITE_AI_BACKEND_URL || "";

  if (backendUrl) {
    const response = await fetch(backendUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt, systemInstruction, responseMimeType }),
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      throw new Error(
        `Falha ao consultar o gateway de IA (HTTP ${response.status}). ` +
          `Nenhuma recomendacao foi gerada. ${detail}`.trim(),
      );
    }

    const data = await response.json();
    const text = data.text || data.response || "";
    if (!text) {
      throw new Error("Gateway de IA retornou resposta vazia. Nenhuma recomendacao foi gerada.");
    }
    return text;
  }

  const { data, error } = await supabase.functions.invoke("ai-gateway", {
    body: { prompt, systemInstruction, responseMimeType },
  });

  if (error) {
    throw new Error(
      error.message ||
        "IA nao configurada. Nenhuma recomendacao foi gerada. Publique a edge function ai-gateway.",
    );
  }

  const text = data?.text || data?.response || "";
  if (!text) {
    throw new Error("Gateway de IA retornou resposta vazia. Nenhuma recomendacao foi gerada.");
  }

  return text;
}
