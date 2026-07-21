import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
import { callGeminiDetailed, parseStrictJson } from "../_shared/gemini.ts";
import { consumeUsage } from "../_shared/usage.ts";

// Proxy Gemini autenticado: JWT + campanha + quota. Nunca proxy aberto.
const MAX_PROMPT_CHARS = 80_000;
const MAX_SYSTEM_CHARS = 16_000;

interface GatewayInput {
  prompt?: string;
  systemInstruction?: string;
  responseMimeType?: "text/plain" | "application/json";
  campanha_id?: string;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return json({ error: "Metodo nao permitido" }, 405);
  }

  try {
    const authorization = req.headers.get("Authorization");
    if (!authorization) {
      return json({ error: "Usuario nao autenticado" }, 401);
    }

    const geminiKey = Deno.env.get("GEMINI_API_KEY");
    if (!geminiKey) {
      return json({ error: "GEMINI_API_KEY nao configurada" }, 500);
    }

    const userClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authorization } } },
    );

    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData.user) {
      return json({ error: "Usuario nao autenticado" }, 401);
    }

    const body: GatewayInput = await req.json();
    const {
      prompt,
      systemInstruction,
      responseMimeType = "text/plain",
      campanha_id,
    } = body;

    if (!campanha_id || typeof campanha_id !== "string") {
      return json({ error: "campanha_id obrigatorio" }, 400);
    }
    if (!prompt?.trim()) {
      return json({ error: "prompt obrigatorio" }, 400);
    }
    if (prompt.length > MAX_PROMPT_CHARS) {
      return json({
        error: `prompt excede limite de ${MAX_PROMPT_CHARS} caracteres`,
      }, 413);
    }
    if (systemInstruction && systemInstruction.length > MAX_SYSTEM_CHARS) {
      return json({
        error: `systemInstruction excede limite de ${MAX_SYSTEM_CHARS} caracteres`,
      }, 413);
    }

    // RLS: só enxerga campanha se for dono/membro
    const { data: campanha, error: campErr } = await userClient
      .from("campanhas")
      .select("id")
      .eq("id", campanha_id)
      .single();

    if (campErr || !campanha) {
      return json({ error: "Campanha nao encontrada ou sem acesso" }, 404);
    }

    await consumeUsage(userClient, campanha_id, "ai_requests");

    const { text, model, finishReason } = await callGeminiDetailed(prompt, geminiKey, {
      temperature: 0.2,
      maxOutputTokens: 4096,
      responseMimeType,
      systemPrompt: systemInstruction,
      label: "ai-gateway",
    });

    // Se pediu JSON, valida parse estrito antes de devolver sucesso
    if (responseMimeType === "application/json") {
      parseStrictJson(text);
    }

    return json({ text, model, finishReason, campanha_id });
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    const status = msg.includes("Limite mensal") ? 429 : 500;
    return json({ error: msg }, status);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
