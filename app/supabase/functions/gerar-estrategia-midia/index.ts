import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
import { consumeUsage } from "../_shared/usage.ts";

const GEMINI_URL =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent";
const CACHE_TTL_HOURS = 24;

function hashPrompt(input: string) {
  let hash = 2166136261;
  for (let index = 0; index < input.length; index++) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return `cache_${(hash >>> 0).toString(16)}`;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const authorization = req.headers.get("Authorization");
    if (!authorization) throw new Error("Usuario nao autenticado");

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authorization } } },
    );

    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) throw new Error("Usuario nao autenticado");

    const { campanha_id, prompt } = await req.json();
    if (!campanha_id || !prompt) throw new Error("campanha_id e prompt sao obrigatorios");

    const geminiKey = Deno.env.get("GEMINI_API_KEY");
    if (!geminiKey) throw new Error("GEMINI_API_KEY nao configurada");

    const { data: campanha } = await supabase
      .from("campanhas")
      .select("id")
      .eq("id", campanha_id)
      .single();
    if (!campanha) throw new Error("Campanha nao encontrada ou sem acesso");

    const cacheKey = hashPrompt(`${campanha_id}:${prompt.trim()}`);
    const { data: cachedResult } = await supabase
      .from("ia_cache")
      .select("result")
      .eq("cache_key", cacheKey)
      .gt("expires_at", new Date().toISOString())
      .maybeSingle();

    if (cachedResult?.result) {
      return new Response(JSON.stringify({ ok: true, estrategia: JSON.parse(cachedResult.result), cached: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    await consumeUsage(supabase, campanha_id, "ai_requests");

    const geminiResponse = await fetch(`${GEMINI_URL}?key=${geminiKey}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.3,
          maxOutputTokens: 8192,
          responseMimeType: "application/json",
        },
      }),
    });

    const geminiData = await geminiResponse.json();
    if (!geminiResponse.ok) {
      throw new Error(geminiData?.error?.message ?? "Falha ao gerar estrategia");
    }

    const text = geminiData?.candidates?.[0]?.content?.parts?.[0]?.text ?? "{}";
    const cleaned = text.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
    const estrategia = JSON.parse(cleaned);

    await supabase.from("ia_cache").upsert({
      cache_key: cacheKey,
      prompt,
      result: JSON.stringify(estrategia),
      campaign_id: campanha_id,
      user_id: userData.user.id,
      expires_at: new Date(Date.now() + CACHE_TTL_HOURS * 60 * 60 * 1000).toISOString(),
    });

    return new Response(JSON.stringify({ ok: true, estrategia }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : "Erro interno" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
