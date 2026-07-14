import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
import { consumeUsage } from "../_shared/usage.ts";

const GEMINI_URL =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent";

// Tons bloqueados para narrativas
const TONS_BLOQUEADOS_CRISE = ["combativo"];

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    // 1. AUTH
    const authorization = req.headers.get("Authorization");
    if (!authorization) throw new Error("Usuario nao autenticado");

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      (Deno.env.get("SB_SECRET_KEY") ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"))!,
    );

    const supabaseUser = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authorization } } },
    );

    const { data: userData } = await supabaseUser.auth.getUser();
    if (!userData.user) throw new Error("Usuario nao autenticado");

    // 2. INPUT
    const {
      campanha_id,
      tipo,
      tema,
      tom,
      territorio,
      contexto_adicional,
      salvar_biblioteca = false,
    } = await req.json();

    if (!campanha_id || !tipo || !tom) {
      throw new Error("campanha_id, tipo e tom sao obrigatorios");
    }

    // 3. VALIDAR ACESSO À CAMPANHA (RLS)
    const { data: campanha, error: campanhaError } = await supabaseUser
      .from("campanhas")
      .select("id, nome_candidato, sg_partido, sg_uf, cargo, product")
      .eq("id", campanha_id)
      .single();

    if (campanhaError || !campanha) {
      throw new Error(
        `Campanha nao encontrada ou sem acesso${campanhaError ? `: ${campanhaError.message}` : ""}`,
      );
    }
    if (campanha.product && campanha.product !== "radar_eleitoral") {
      throw new Error("Esta funcao e exclusiva do Radar Eleitoral");
    }

    await consumeUsage(supabaseUser, campanha_id, "ai_requests");

    // 4. UF_LOCK — Validar território se informado
    if (territorio) {
      const { data: terr } = await supabaseAdmin
        .from("campanha_territorios")
        .select("id")
        .eq("campanha_id", campanha_id)
        .ilike("nm_municipio", `%${territorio}%`)
        .limit(1);

      // Se territorio informado mas nao está vinculado, apenas avisa (não bloqueia)
      if (!terr || terr.length === 0) {
        console.warn(`Territorio "${territorio}" nao vinculado à campanha ${campanha_id}`);
      }
    }

    // 5. BUSCAR INTELIGÊNCIA TERRITORIAL
    let contexto_territorial = "";
    const { data: intel } = await supabaseAdmin
      .from("inteligencia_territorial")
      .select("titulo, resumo, tema, sentimento, urgencia")
      .eq("campanha_id", campanha_id)
      .order("created_at", { ascending: false })
      .limit(10);

    if (intel && intel.length > 0) {
      contexto_territorial = intel
        .map((i: any) => `[${i.tema}/${i.sentimento}] ${i.titulo}: ${i.resumo}`)
        .join("\n");
    }

    // 6. MONTAR PROMPT SEGURO
    const prompt = `Voce e um estrategista de comunicacao politica.
Gere conteudo para o candidato ${campanha.nome_candidato} (${campanha.cargo_enum ?? "deputado"}, ${campanha.sg_partido} - ${campanha.sg_uf}).

REGRAS OBRIGATORIAS:
- NAO prometer vitoria ou resultado certo
- NAO atacar adversarios com linguagem pessoal
- NAO gerar fake news ou informacao nao verificada
- NAO usar linguagem de manipulacao eleitoral
- NAO fazer disparos em massa ou microsegmentacao sensivel
- USAR apenas dados publicos e agregados
- Tom: ${tom}
- Tema: ${tema ?? "geral"}
- Territorio: ${territorio ?? campanha.nm_municipio_base ?? campanha.sg_uf}
- Formato: ${tipo}

${contexto_adicional ? `CONTEXTO ADICIONAL: ${contexto_adicional}` : ""}

CONTEXTO TERRITORIAL (dados reais):
${contexto_territorial || "Sem dados territoriais disponiveis."}

Responda EXCLUSIVAMENTE em JSON valido com esta estrutura:
{
  "titulo": "titulo do conteudo",
  "conteudo": "texto completo gerado",
  "hashtags": ["lista", "de", "hashtags"],
  "risco_politico": 0-10,
  "risco_juridico": 0-10,
  "risco_comunicacional": 0-10,
  "recomendacao_compliance": "texto se risco > 7",
  "resumo_executivo": "1 frase resumo"
}`;

    // 7. CHAMAR GEMINI
    const geminiKey = Deno.env.get("GEMINI_API_KEY");
    if (!geminiKey) throw new Error("GEMINI_API_KEY nao configurada");

    const geminiResponse = await fetch(`${GEMINI_URL}?key=${geminiKey}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.4,
          maxOutputTokens: 4096,
          responseMimeType: "application/json",
        },
      }),
    });

    const geminiData = await geminiResponse.json();
    if (!geminiResponse.ok) {
      throw new Error(geminiData?.error?.message ?? "Falha na geracao Gemini");
    }

    const text = geminiData?.candidates?.[0]?.content?.parts?.[0]?.text ?? "{}";
    const cleaned = text.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
    const resultado = JSON.parse(cleaned);

    // 8. SALVAR NARRATIVA
    const { data: narrativa, error: narrError } = await supabaseAdmin
      .from("narratives")
      .insert({
        campanha_id,
        tipo,
        titulo: resultado.titulo ?? `${tipo} - ${tema ?? "geral"}`,
        conteudo: resultado.conteudo,
        tom,
        tema: tema ?? null,
        territorio: territorio ?? null,
        sg_uf: campanha.sg_uf,
        prompt_usado: prompt.substring(0, 2000),
        risco_politico: resultado.risco_politico ?? 0,
        risco_juridico: resultado.risco_juridico ?? 0,
        risco_comunicacional: resultado.risco_comunicacional ?? 0,
        compliance_status: Math.max(
          resultado.risco_politico ?? 0,
          resultado.risco_juridico ?? 0,
          resultado.risco_comunicacional ?? 0
        ) > 7 ? "atencao" : "aguardando_validacao",
        salvo_biblioteca: salvar_biblioteca,
        metadata: { hashtags: resultado.hashtags ?? [] },
      })
      .select("id")
      .single();

    if (narrError) console.error("Erro ao salvar narrativa:", narrError);

    // 9. SALVAR NA BIBLIOTECA se solicitado
    if (salvar_biblioteca && narrativa) {
      await supabaseAdmin.from("library_assets").insert({
        campanha_id,
        titulo: resultado.titulo ?? `${tipo} - ${tema ?? "geral"}`,
        tipo,
        tema: tema ?? null,
        territorio: territorio ?? null,
        sg_uf: campanha.sg_uf,
        conteudo: resultado.conteudo,
        origem: "generate-narrative",
        origem_id: narrativa.id,
        risco_politico: resultado.risco_politico ?? 0,
        risco_juridico: resultado.risco_juridico ?? 0,
        risco_comunicacional: resultado.risco_comunicacional ?? 0,
      });
    }

    // 10. AUDIT LOG
    await supabaseAdmin.from("audit_logs").insert({
      user_id: userData.user.id,
      campanha_id,
      acao: "generate_narrative",
      tabela: "narratives",
      registro_id: narrativa?.id ?? null,
      dados_novos: { tipo, tom, tema, territorio },
    });

    // 11. RESPOSTA
    return new Response(
      JSON.stringify({
        ok: true,
        narrativa_id: narrativa?.id,
        resultado,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (error) {
    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : "Erro interno",
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }
});
