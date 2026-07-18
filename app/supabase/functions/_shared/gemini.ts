// ============================================================
// MODULO CANONICO GEMINI — Radar Eleitoral
// Fonte unica de verdade para TODA chamada Gemini em edge functions.
// Regras permanentes:
//  1. NUNCA ler so parts[0] — o Gemini pode fragmentar a resposta em
//     multiplos content.parts[]; sempre concatenar todos (bug historico
//     que truncava JSON silenciosamente em 11 funcoes, corrigido 17/07/2026).
//  2. Fallback de modelos na ordem canonica abaixo.
//  3. maxOutputTokens default 8192.
// Qualquer mudanca aqui deve ser redeployada em TODAS as funcoes que importam.
// ============================================================

export const GEMINI_MODELS = ["gemini-3.5-flash", "gemini-flash-latest", "gemini-2.5-flash"];

export interface GeminiOptions {
  temperature?: number;
  maxOutputTokens?: number;
  responseMimeType?: string;
  systemPrompt?: string;
  models?: string[];
  label?: string;
}

export async function callGemini(
  promptText: string,
  apiKey: string,
  opts: GeminiOptions = {},
): Promise<string> {
  const models = opts.models ?? GEMINI_MODELS;
  const tag = opts.label ? `gemini:${opts.label}` : "gemini";
  let lastError: unknown = null;

  for (const model of models) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
      const body: Record<string, unknown> = {
        contents: [{ parts: [{ text: promptText }] }],
        generationConfig: {
          temperature: opts.temperature ?? 0.4,
          maxOutputTokens: opts.maxOutputTokens ?? 8192,
          ...(opts.responseMimeType ? { responseMimeType: opts.responseMimeType } : {}),
        },
      };
      if (opts.systemPrompt) {
        body.systemInstruction = { parts: [{ text: opts.systemPrompt }] };
      }

      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Model ${model} status ${response.status}: ${errText}`);
      }

      const data = await response.json();
      if (data?.error) {
        throw new Error(`Model ${model}: ${data.error.message}`);
      }

      const parts = data?.candidates?.[0]?.content?.parts ?? [];
      const text = parts.map((p: { text?: string }) => p?.text ?? "").join("");
      console.log(
        `[${tag}] model=${model} finishReason=${data?.candidates?.[0]?.finishReason} partsCount=${parts.length}`,
      );
      if (!text) throw new Error(`Model ${model} returned empty response`);
      return text;
    } catch (err) {
      console.warn(`[${tag}] failed model ${model}:`, err instanceof Error ? err.message : String(err));
      lastError = err;
    }
  }
  throw lastError instanceof Error ? lastError : new Error("All Gemini models failed");
}

// Remove cercas markdown ```json ... ``` que o modelo as vezes adiciona.
export function stripJsonFences(text: string): string {
  return text.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
}
