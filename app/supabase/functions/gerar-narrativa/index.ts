import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
import { consumeUsage } from "../_shared/usage.ts";

interface TemaPrincipal {
  sigla: string;
  titulo: string;
  prioridade: string;
}

interface CandidatoDna {
  arquetipo: string;
  temas_principais: TemaPrincipal[];
  tom_comunicacao: string;
  espectro_ideologico: string;
  dna_politico?: string[];
  dna_profissional?: string[];
}

interface NarrativaInput {
  campanha_id: string;
  bairro: string;
  dor: string;
  candidato_dna?: CandidatoDna;
}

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

    const adminClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      (Deno.env.get("SB_SECRET_KEY") ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"))!
    );
    const GEMINI_KEY = Deno.env.get("GEMINI_API_KEY")!;

    const { campanha_id, bairro, dor, candidato_dna }: NarrativaInput = await req.json();

    if (!campanha_id || !bairro || !dor) {
      return new Response(
        JSON.stringify({ error: "campanha_id, bairro e dor são obrigatórios" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // 1. Buscar campanha
    const { data: campanha } = await userClient
      .from("campanhas")
      .select("*")
      .eq("id", campanha_id)
      .single();
    if (!campanha) throw new Error("Campanha nao encontrada ou sem acesso");

    await consumeUsage(userClient, campanha_id, "ai_requests");

    const nomeCandidato = campanha?.nome_candidato ?? "Natthalia Paccola";
    const cargo = campanha?.cargo ?? "Deputada Federal";
    const partido = campanha?.sg_partido ?? "SOLIDARIEDADE";

    // 2. Buscar perfil do candidato se não passado no payload
    let dna = candidato_dna;
    if (!dna) {
      const { data: perfilDb } = await adminClient
        .from("candidato_perfil")
        .select("*")
        .eq("campanha_id", campanha_id)
        .maybeSingle();

      if (perfilDb) {
        let dna_politico: string[] = [];
        let dna_profissional: string[] = [];
        if (perfilDb.temas_secundarios) {
          if (typeof perfilDb.temas_secundarios === 'object' && !Array.isArray(perfilDb.temas_secundarios)) {
            const ts = perfilDb.temas_secundarios as any;
            dna_politico = ts.dna_politico || [];
            dna_profissional = ts.dna_profissional || [];
          }
        }
        dna = {
          arquetipo: perfilDb.arquetipo ?? "A REFORMADORA",
          temas_principais: (perfilDb.temas_principais as any[]) ?? [],
          tom_comunicacao: perfilDb.tom_comunicacao ?? "",
          espectro_ideologico: perfilDb.espectro_ideologico ?? "Centro-Esquerda",
          dna_politico,
          dna_profissional,
        };
      } else {
        // Fallback genérico
        dna = {
          arquetipo: "A REFORMADORA",
          temas_principais: [
            { sigla: "TECH", titulo: "ID DIGITAL", prioridade: "PRIORIDADE 01" },
            { sigla: "EDU", titulo: "ENSINO STEM", prioridade: "PRIORIDADE 02" },
            { sigla: "ECON", titulo: "INCENTIVOS TRIBUTÁRIOS", prioridade: "PRIORIDADE 03" },
          ],
          tom_comunicacao: "Aumentar menções diretas à responsabilidade nos distritos de Nível-2.",
          espectro_ideologico: "Pragmático-Visionário",
          dna_politico: ["Saúde Mental", "Família", "Educação Emocional", "Inteligência Artificial", "Futuro do Trabalho", "Tecnologia com Consciência"],
          dna_profissional: ["Psicanalista", "Mentor", "Educador", "Autor", "Advogado"],
        };
      }
    }

    const dnaInfo = `
    Arquétipo do Candidato: ${dna.arquetipo}
    Espectro Ideológico: ${dna.espectro_ideologico}
    Tom de Comunicação Recomendado: ${dna.tom_comunicacao}
    Temas de Campanha Prioritários:
    ${dna.temas_principais?.map(t => `- [${t.sigla}] ${t.titulo} (${t.prioridade})`).join("\n") || "Não especificado"}
    DNA POLÍTICO DO CANDIDATO (PRIORITÁRIO - Conduz a estratégia principal):
    ${dna.dna_politico?.join(", ") || "Saúde Mental, Família, Educação Emocional, Inteligência Artificial, Desenvolvimento Humano, Futuro do Trabalho"}
    DNA PROFISSIONAL DO CANDIDATO (APOIO/CONTEXTO - Apenas para credibilidade e origem da autoridade):
    ${dna.dna_profissional?.join(", ") || "Psicanalista, Mentor, Educador, Autor, Advogado"}
    `;

    const prompt = `Você é um estrategista político sênior de marketing eleitoral e diretor de comunicação digital.
    Gere um plano de comunicação tática integrando a dor do eleitor com o DNA do candidato.
    
    INFORMAÇÕES DA CAMPANHA:
    Candidato: ${nomeCandidato}
    Cargo: ${cargo}
    Partido: ${partido}
    Bairro/Território: ${bairro}
    Dor Territorial Detectada: "${dor}"
    
    DNA DO CANDIDATO:
    ${dnaInfo}
    
    DIRETRIZES DE POSICIONAMENTO E CONEXÃO DE NARRATIVA:
    1. Baseie a roteirização do Reels, Carrossel, WhatsApp e Instagram prioritariamente nas pautas do DNA POLÍTICO (saúde mental, família, educação emocional, IA, futuro do trabalho, tecnologia com consciência).
    2. O DNA PROFISSIONAL (como psicanalista, mentor, educador, autor, advogado) serve apenas para dar credibilidade e suporte de autoridade à pauta política defendida na narrativa (por exemplo, explicar a origem da credibilidade do candidato ao falar de saúde mental ou desenvolvimento humano), mas nunca deve ser o tema central que comanda a mensagem.
    
    Gere um objeto JSON estruturado contendo EXATAMENTE os seguintes campos em português:
    {
      "roteiro_video_curto": {
        "titulo": "Título curto e provocativo",
        "hook": "Gancho inicial impactante (0 a 3 segundos)",
        "desenvolvimento": "Solução prática vinculada ao DNA do candidato",
        "cta": "Chamada para ação do vídeo"
      },
      "teleprompter": "Texto corrido formatado com barras de pausa [/] para leitura fluida no teleprompter de até 45 segundos",
      "legenda_curta": "Legenda concisa e direta para redes sociais (até 150 caracteres)",
      "legenda_longa": "Legenda longa explicativa de 3 parágrafos com o tom oficial da campanha",
      "anuncio_trafego": "Texto de copy focado em conversão de cliques para anúncio patrocinado (Facebook/Instagram/Google Ads)",
      "discurso_comicio": "Roteiro de discurso para comício ou ato público, com tom forte, pausas para aplauso e chamado de união",
      "resposta_crise": "Posicionamento rápido e esclarecedor em tom firme/defensivo para rebater a dor/crise local",
      "ideia_criativo": "Instruções visuais para o designer criar o criativo/post estático (ex: cores, layout sugerido)",
      "carrossel": {
        "slide1": "Capa do Carrossel (Título chamativo)",
        "slide2": "Apresentação do Problema no Bairro",
        "slide3": "Impacto na Comunidade Local",
        "slide4": "A Proposta e Solução do Candidato",
        "slide5": "Chamada para Ação final"
      },
      "cta_geral": "Chamada para ação geral de alta conversão"
    }
    
    Retorne APENAS o JSON estruturado acima. Não inclua nenhuma formatação markdown (como \`\`\`json ou \`\`\`), explicações adicionais ou cabeçalhos.`;

    const fetchGeminiWithFallback = async (promptText: string) => {
      const models = ["gemini-3.5-flash", "gemini-2.5-flash"];
      let lastError = null;

      for (const model of models) {
        try {
          const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${GEMINI_KEY}`;
          const response = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [{ parts: [{ text: promptText }] }],
              generationConfig: {
                temperature: 0.6,
                maxOutputTokens: 2048,
                responseMimeType: "application/json",
              },
            }),
          });

          if (!response.ok) {
            const errText = await response.text();
            throw new Error(`Model ${model} status ${response.status}: ${errText}`);
          }

          const data = await response.json();
          const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (!text) throw new Error(`Model ${model} returned empty response`);
          return text;
        } catch (err: any) {
          console.warn(`Failed with model ${model}:`, err.message);
          lastError = err;
        }
      }
      throw lastError || new Error("All models failed");
    };

    const text = await fetchGeminiWithFallback(prompt);
    
    const cleaned = text.replace(/\`\`\`json\n?/g, "").replace(/\`\`\`\n?/g, "").trim();
    const parsed = JSON.parse(cleaned);

    return new Response(
      JSON.stringify(parsed),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (e: any) {
    console.error("Erro gerar-narrativa:", e);
    return new Response(
      JSON.stringify({ error: e.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
