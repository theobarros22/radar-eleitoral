// ============================================================
// MODULO CANONICO GEMINI — Radar Eleitoral
// Fonte unica de verdade para TODA chamada Gemini em edge functions.
// Regras permanentes:
//  1. NUNCA ler so parts[0] — concatenar todos content.parts[].
//  2. Fallback de modelos na ordem canonica abaixo.
//  3. maxOutputTokens default 8192.
//  4. finishReason=MAX_TOKENS NUNCA é sucesso — retenta 1x com teto maior, depois falha.
//  5. Resposta vazia = erro sempre.
//  6. API key no header x-goog-api-key (nunca na query string).
//  7. JSON: use parseStrictJson — sem "recuperação" silenciosa de truncado.
// ============================================================

export const GEMINI_MODELS = ["gemini-3.5-flash", "gemini-flash-latest", "gemini-2.5-flash"];

const DEFAULT_MAX_OUTPUT = 8192;
const MAX_TOKENS_RETRY_CAP = 16384;

export interface GeminiOptions {
  temperature?: number;
  maxOutputTokens?: number;
  responseMimeType?: string;
  systemPrompt?: string;
  models?: string[];
  label?: string;
}

export interface GeminiResult {
  text: string;
  model: string;
  finishReason: string | null;
}

export class GeminiTruncatedError extends Error {
  readonly finishReason: string;
  readonly model: string;
  constructor(model: string, finishReason: string) {
    super(`Gemini truncou a resposta (finishReason=${finishReason}) model=${model}`);
    this.name = "GeminiTruncatedError";
    this.finishReason = finishReason;
    this.model = model;
  }
}

export class GeminiEmptyError extends Error {
  readonly model: string;
  constructor(model: string) {
    super(`Gemini retornou resposta vazia model=${model}`);
    this.name = "GeminiEmptyError";
    this.model = model;
  }
}

function isTruncated(finishReason: string | null | undefined): boolean {
  if (!finishReason) return false;
  const r = finishReason.toUpperCase();
  return r === "MAX_TOKENS" || r === "LENGTH";
}

async function generateOnce(
  model: string,
  promptText: string,
  apiKey: string,
  opts: GeminiOptions,
  maxOutputTokens: number,
  tag: string,
): Promise<GeminiResult> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
  const body: Record<string, unknown> = {
    contents: [{ parts: [{ text: promptText }] }],
    generationConfig: {
      temperature: opts.temperature ?? 0.4,
      maxOutputTokens,
      ...(opts.responseMimeType ? { responseMimeType: opts.responseMimeType } : {}),
    },
  };
  if (opts.systemPrompt) {
    body.systemInstruction = { parts: [{ text: opts.systemPrompt }] };
  }

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
    },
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

  const finishReason: string | null = data?.candidates?.[0]?.finishReason ?? null;
  const parts = data?.candidates?.[0]?.content?.parts ?? [];
  const text = parts.map((p: { text?: string }) => p?.text ?? "").join("");

  console.log(
    `[${tag}] model=${model} finishReason=${finishReason} partsCount=${parts.length} maxOut=${maxOutputTokens}`,
  );

  if (isTruncated(finishReason)) {
    throw new GeminiTruncatedError(model, finishReason ?? "MAX_TOKENS");
  }

  if (!text) {
    throw new GeminiEmptyError(model);
  }

  return { text, model, finishReason };
}

/** Retorna texto + modelo efetivo + finishReason. */
export async function callGeminiDetailed(
  promptText: string,
  apiKey: string,
  opts: GeminiOptions = {},
): Promise<GeminiResult> {
  const models = opts.models ?? GEMINI_MODELS;
  const tag = opts.label ? `gemini:${opts.label}` : "gemini";
  const baseMax = opts.maxOutputTokens ?? DEFAULT_MAX_OUTPUT;
  let lastError: unknown = null;

  for (const model of models) {
    try {
      try {
        return await generateOnce(model, promptText, apiKey, opts, baseMax, tag);
      } catch (err) {
        // Truncamento: 1 retry no mesmo modelo com teto maior; se falhar, próximo modelo.
        if (err instanceof GeminiTruncatedError) {
          const bumped = Math.min(Math.max(baseMax * 2, baseMax + 2048), MAX_TOKENS_RETRY_CAP);
          if (bumped > baseMax) {
            console.warn(`[${tag}] MAX_TOKENS em ${model}, retry maxOutputTokens=${bumped}`);
            return await generateOnce(model, promptText, apiKey, opts, bumped, tag);
          }
        }
        throw err;
      }
    } catch (err) {
      console.warn(`[${tag}] failed model ${model}:`, err instanceof Error ? err.message : String(err));
      lastError = err;
    }
  }
  throw lastError instanceof Error ? lastError : new Error("All Gemini models failed");
}

export async function callGemini(
  promptText: string,
  apiKey: string,
  opts: GeminiOptions = {},
): Promise<string> {
  const result = await callGeminiDetailed(promptText, apiKey, opts);
  return result.text;
}

/** Remove cercas markdown ```json ... ```. */
export function stripJsonFences(text: string): string {
  return text.replace(/```json\n?/gi, "").replace(/```\n?/g, "").trim();
}

/**
 * JSON.parse estrito após strip de fences.
 * NÃO tenta recuperar JSON truncado — lança se inválido.
 * Use quando responseMimeType=application/json.
 */
export function parseStrictJson<T = unknown>(text: string): T {
  if (!text || !text.trim()) {
    throw new Error("Resposta Gemini vazia — JSON esperado");
  }
  const cleaned = stripJsonFences(text);
  try {
    return JSON.parse(cleaned) as T;
  } catch (err) {
    throw new Error(
      `JSON Gemini inválido/truncado (parse estrito): ${err instanceof Error ? err.message : String(err)}`,
    );
  }
}
