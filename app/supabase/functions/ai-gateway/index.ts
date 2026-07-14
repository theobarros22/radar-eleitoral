import { corsHeaders } from "../_shared/cors.ts";

const GEMINI_MODEL = "gemini-3.5-flash";
const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

interface GatewayInput {
  prompt?: string;
  systemInstruction?: string;
  responseMimeType?: "text/plain" | "application/json";
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return json({ error: "Metodo nao permitido" }, 405);
  }

  try {
    const geminiKey = Deno.env.get("GEMINI_API_KEY");
    if (!geminiKey) {
      return json({ error: "GEMINI_API_KEY nao configurada" }, 500);
    }

    const { prompt, systemInstruction, responseMimeType = "text/plain" }: GatewayInput = await req.json();
    if (!prompt?.trim()) {
      return json({ error: "prompt obrigatorio" }, 400);
    }

    const generationConfig: Record<string, unknown> = {
      temperature: 0.2,
      maxOutputTokens: 4096,
    };

    if (responseMimeType) {
      generationConfig.responseMimeType = responseMimeType;
    }

    const geminiResponse = await fetch(`${GEMINI_URL}?key=${geminiKey}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: systemInstruction
          ? { parts: [{ text: systemInstruction }] }
          : undefined,
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig,
      }),
    });

    const geminiBody = await geminiResponse.json().catch(() => null);

    if (!geminiResponse.ok) {
      return json({
        error: "Falha ao consultar Gemini",
        model: GEMINI_MODEL,
        status: geminiResponse.status,
        detail: geminiBody?.error?.message ?? "Resposta invalida do Gemini",
      }, 502);
    }

    const text = geminiBody?.candidates?.[0]?.content?.parts
      ?.map((part: { text?: string }) => part.text ?? "")
      .join("")
      .trim();

    if (!text) {
      return json({
        error: "Gemini nao retornou conteudo",
        model: GEMINI_MODEL,
        finishReason: geminiBody?.candidates?.[0]?.finishReason ?? null,
        promptFeedback: geminiBody?.promptFeedback ?? null,
      }, 502);
    }

    return json({ text, model: GEMINI_MODEL });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : String(error) }, 500);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
