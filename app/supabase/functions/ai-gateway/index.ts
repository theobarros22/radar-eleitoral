import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";

const GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent";

// NOTA: sem consumo de usage/rate-limit por campanha — os call sites atuais
// (warroom, diretor-midia, config) chamam fetchGemini() sem campanha_id.
// Ver docs/PLANO_EXECUCAO_AGENTES.md P5: encaixar consumeUsage() exige
// threading de campanha_id nesses 3 pontos (tarefa separada, fora deste fix).

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const authorization = req.headers.get("Authorization");
    if (!authorization) throw new Error("Usuario nao autenticado");

    const userClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authorization } } },
    );
    const { data: userData } = await userClient.auth.getUser();
    if (!userData.user) throw new Error("Usuario nao autenticado");

    const geminiKey = Deno.env.get("GEMINI_API_KEY");
    if (!geminiKey) throw new Error("GEMINI_API_KEY nao configurada");

    const { prompt, systemInstruction, responseMimeType = "text/plain" } = await req.json();
    if (!prompt || typeof prompt !== "string") {
      throw new Error("prompt e obrigatorio");
    }

    const parts = [];
    if (systemInstruction) {
      parts.push({ text: String(systemInstruction) });
    }
    parts.push({ text: prompt });

    const geminiResponse = await fetch(`${GEMINI_URL}?key=${geminiKey}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts }],
        generationConfig: {
          temperature: 0.2,
          maxOutputTokens: responseMimeType === "application/json" ? 4096 : 2048,
          responseMimeType,
        },
      }),
    });

    const geminiData = await geminiResponse.json();
    const text = geminiData?.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!text) {
      throw new Error("Gemini nao retornou conteudo");
    }

    return new Response(
      JSON.stringify({ text }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (e: any) {
    return new Response(
      JSON.stringify({ error: e.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
