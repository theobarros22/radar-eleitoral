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
  dna_politico?: any;
  dna_profissional?: any;
  dna_eleitoral?: any;
}

interface AnaliseCriseInput {
  campanha_id: string;
  noticia_titulo: string;
  noticia_resumo: string;
  noticia_fonte: string;
  noticia_bairro: string;
  noticia_municipio: string;
  noticia_tema: string;
  noticia_urgencia: number;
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

    const {
      campanha_id,
      noticia_titulo,
      noticia_resumo,
      noticia_fonte,
      noticia_bairro,
      noticia_municipio,
      noticia_tema,
      noticia_urgencia,
      candidato_dna,
    }: AnaliseCriseInput = await req.json();

    if (!campanha_id || !noticia_titulo) {
      return new Response(
        JSON.stringify({ error: "campanha_id e noticia_titulo são obrigatórios" }),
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

    // 2. Buscar perfil do candidato se não passado
    let dna = candidato_dna;
    if (!dna) {
      const { data: perfilDb } = await adminClient
        .from("candidato_perfil")
        .select("*")
        .eq("campanha_id", campanha_id)
        .maybeSingle();

      if (perfilDb) {
        let dna_politico: any = {};
        let dna_profissional: any = {};
        let dna_eleitoral: any = {};
        if (perfilDb.temas_secundarios) {
          if (typeof perfilDb.temas_secundarios === 'object' && !Array.isArray(perfilDb.temas_secundarios)) {
            const ts = perfilDb.temas_secundarios as any;
            dna_politico = ts.dna_politico || {};
            dna_profissional = ts.dna_profissional || {};
            dna_eleitoral = ts.dna_eleitoral || {};
          }
        }
        dna = {
          arquetipo: perfilDb.arquetipo ?? "A REFORMADORA",
          temas_principais: (perfilDb.temas_principais as any[]) ?? [],
          tom_comunicacao: perfilDb.tom_comunicacao ?? "",
          espectro_ideologico: perfilDb.espectro_ideologico ?? "Centro-Esquerda",
          dna_politico,
          dna_profissional,
          dna_eleitoral,
        };
      } else {
        dna = {
          arquetipo: "A REFORMADORA",
          temas_principais: [
            { sigla: "TECH", titulo: "ID DIGITAL", prioridade: "PRIORIDADE 01" },
            { sigla: "EDU", titulo: "ENSINO STEM", prioridade: "PRIORIDADE 02" },
            { sigla: "ECON", titulo: "INCENTIVOS TRIBUTÁRIOS", prioridade: "PRIORIDADE 03" },
          ],
          tom_comunicacao: "Aumentar menções diretas à responsabilidade nos distritos de Nível-2.",
          espectro_ideologico: "Pragmático-Visionário",
          dna_politico: { "liberdade_individual": 90, "responsabilidade_familiar": 88 },
          dna_profissional: { "psicanalise": 95, "mentoria": 92 },
          dna_eleitoral: { "saude_mental": 95, "familia": 90 },
        };
      }
    }

    const getDnaString = (val: any) => {
      if (!val) return "Nenhum";
      if (typeof val === "object" && !Array.isArray(val)) {
        return Object.entries(val).map(([k, v]) => `${k}: ${v}%`).join(", ");
      }
      if (Array.isArray(val)) return val.join(", ");
      return String(val);
    };

    const prompt = `Você é um assessor de crise político-eleitoral e consultor jurídico de compliance eleitoral no Brasil (TSE).
    Analise o seguinte incidente/alerta crítico de oposição contra a campanha e elabore um plano completo de contenção de danos e compliance.
    
    CANDIDATO EM FOCO:
    Nome: ${nomeCandidato}
    Cargo: ${cargo}
    Partido: ${partido}
    Arquétipo de Comunicação: ${dna.arquetipo}
    Espectro: ${dna.espectro_ideologico}
    
    MATRIZ DE DNA PONDERADA DO CANDIDATO:
    1. DNA ELEITORAL (PESO GERAL 70% - Direciona toda a defesa com contra-narrativas de valor e conexão com o eleitor):
       ${getDnaString(dna.dna_eleitoral)}
    2. DNA POLÍTICO (PESO GERAL 20% - Define a ideologia e o posicionamento de palanque):
       ${getDnaString(dna.dna_politico)}
    3. DNA PROFISSIONAL (PESO GERAL 10% - Apoio biográfico e de sustentação técnica):
       ${getDnaString(dna.dna_profissional)}
    
    ALERTA DETECTADO:
    Título da Notícia: "${noticia_titulo}"
    Resumo/Conteúdo: "${noticia_resumo}"
    Fonte de Divulgação: "${noticia_fonte}"
    Localização: Bairro ${noticia_bairro}, Cidade: ${noticia_municipio}
    Tema do Alerta: ${noticia_tema}
    Urgência Indicada: ${noticia_urgencia}/10
    
    DIRETRIZES DE POSICIONAMENTO EM CRISE:
    1. A resposta de crise, contrapontos e narrativas de defesa devem ser ancoradas 70% no DNA Eleitoral (votos & conexão emocional) e 20% no DNA Político.
       - Exemplo: Se o ataque adversário atingir a biografia/profissão (como psicanalista, mentor, advogado ou autor), use a âncora do DNA Eleitoral (como saúde mental, família, educação emocional, inteligência artificial) para formular respostas públicas focadas em causas reais e propostas para a vida das pessoas, desviando do ataque biográfico/pessoal.
       - Não se perca em debates técnicos jurídicos ou corporativos da profissão. Traga a resposta de volta para a conexão do eleitor e as bandeiras de saúde mental e família.
    2. O DNA profissional (10%) deve servir apenas como pano de fundo de credibilidade (ex: justificar seu compromisso com a saúde mental com base na sua formação de psicanalista), sem ditar a linha central de resposta.
    
    Gere um objeto JSON estruturado contendo exatamente os seguintes campos em português:
    {
      "analise_risco": {
        "impacto_eleitoral": "Como isso impacta a intenção de voto do candidato",
        "impacto_regional": "O impacto específico no bairro/município alvo",
        "potencial_viralizacao": "Estimativa (Ex: Alto, Médio, Baixo) com justificativa de tráfego orgânico/pago",
        "potencial_oposicao": "Como a oposição pode se aproveitar politicamente desse fato"
      },
      "contraponto": {
        "posicionamento_sugerido": "A postura verbal e de linguagem que o candidato deve adotar",
        "resposta_oficial": "Texto de resposta curta oficial para ser divulgado ou enviado para a imprensa",
        "narrativa_defesa": "Mensagem central de defesa focada em desarmar o ataque técnico ou ideológico"
      },
      "plano_acao": {
        "assessoria": "Ação imediata para a assessoria de imprensa e comunicação",
        "redes_sociais": "Ação digital (stories, nota de esclarecimento, etc.)",
        "mobilizacao_local": "Instruções para os cabos eleitorais e voluntários do bairro",
        "imprensa": "Diretrizes de posicionamento perante portais locais de notícias",
        "liderancas": "O que falar para as lideranças e apoiadores do WhatsApp"
      },
      "tempo_resposta": "Indicação de tempo: Imediato, 24h, 72h ou Apenas Monitorar",
      "compliance": {
        "analise_juridica": "Nota sobre a legalidade jurídica do fato e possíveis direitos de resposta",
        "limites_tse": "Diretriz sobre regras do TSE aplicáveis a este caso específico (ex: propaganda eleitoral, desinformação)",
        "diretrizes_meta": "Alerta sobre políticas de anúncios da Meta/Facebook para este tipo de assunto de cunho político"
      }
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
                temperature: 0.4,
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
    console.error("Erro analisar-crise:", e);
    return new Response(
      JSON.stringify({ error: e.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
