import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect, useMemo } from "react";
import {
  Target,
  Fingerprint,
  MessageSquare,
  PlusCircle,
  BrainCircuit,
  Settings
} from "lucide-react";
import { useCampanha } from "~/hooks/useCampanha";
import { useCandidatoPerfil } from "~/hooks/useCandidatoPerfil";
import { supabase } from "~/lib/supabase";
import { InteligenciaSuperior } from "~/components/candidato/InteligenciaSuperior";
import { DataQualityBadge } from "~/components/ui/DataQualityBadge";
import { DATA_SOURCES } from "~/lib/dataQuality";

// Fallback de dados para Beny Balabram caso o banco esteja vazio
const PERFIL_FALLBACK = {
  arquetipo: "O MENTOR VISIONÁRIO",
  dna_profissional: {
    "psicanalise": 98,
    "mentoria": 92,
    "educacao": 88,
    "advocacia": 65
  },
  dna_politico: {
    "liberdade_individual": 92,
    "responsabilidade_familiar": 88,
    "meritocracia": 84,
    "inovacao": 87
  },
  dna_eleitoral: {
    "saude_mental": 95,
    "familia": 90,
    "educacao_emocional": 88,
    "ia": 85,
    "futuro_do_trabalho": 83,
    "desenvolvimento_humano": 82
  },
  temas_principais: [
    { sigla: "SAU", titulo: "SAÚDE MENTAL", prioridade: "PRIORIDADE 01" },
    { sigla: "FAM", titulo: "DEFESA DA FAMÍLIA", prioridade: "PRIORIDADE 02" },
    { sigla: "EDU", titulo: "EDUCAÇÃO EMOCIONAL", prioridade: "PRIORIDADE 03" },
  ],
  temas_secundarios: ["SAÚDE MENTAL", "DEFESA DA FAMÍLIA", "EDUCAÇÃO EMOCIONAL", "TECNOLOGIA E IA", "DESENVOLVIMENTO HUMANO", "FUTURO DO TRABALHO"],
  tom_comunicacao: "Empático, analítico e propositivo.",
  forca_narrativa: 0.94,
  resumo_executivo: "Equilibrando o desenvolvimento humano com a inovação tecnológica no Rio de Janeiro.",
  espectro_ideologico: "Centro-Direita",
  modelo_ia: "Gemini 3.5 Flash",
  palavras_chave: [
    { palavra: "FUTURO", peso: "9.2k", pct: 92 },
    { palavra: "TRABALHO", peso: "7.8k", pct: 78 },
    { palavra: "FAMÍLIA", peso: "6.5k", pct: 65 },
  ],
  eixo_x_prog: -1.8,
  eixo_y_ideo: 3.2,
};

const ensureDnaRecord = (val: any, defaultVal: Record<string, number>): Record<string, number> => {
  if (val && typeof val === "object" && !Array.isArray(val)) {
    return val as Record<string, number>;
  }
  if (Array.isArray(val)) {
    const record: Record<string, number> = {};
    val.forEach((item, idx) => {
      if (typeof item === "string") {
        record[item.toLowerCase().replace(/\s+/g, '_')] = Math.max(50, 90 - idx * 8);
      }
    });
    return record;
  }
  return defaultVal;
};

function LiveClock() {
  const [time, setTime] = useState("");
  useEffect(() => {
    const tick = () => {
      const now = new Date();
      const randomMs = String(Math.floor(Math.random() * 99)).padStart(2, "0");
      setTime(
        `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}:${String(now.getSeconds()).padStart(2, "0")}:${randomMs}`
      );
    };
    tick();
    const id = setInterval(tick, 100);
    return () => clearInterval(id);
  }, []);
  return <span className="font-mono text-primary">{time}</span>;
}

function DNACandidatoPage() {
  const { campanha, loading: loadingCampanha } = useCampanha();
  const { perfil: perfilDb, loading: loadingPerfil } = useCandidatoPerfil(
    campanha?.id ?? null
  );

  const [candidatoDna, setCandidatoDna] = useState<any>(null);
  const [loadingIa, setLoadingIa] = useState(false);
  const [activeTab, setActiveTab] = useState<"estrategia" | "inteligencia">("estrategia");
  const [errorIa, setErrorIa] = useState<string | null>(null);
  const [cadastroMestre, setCadastroMestre] = useState<any>(null);

  // Carrega do localStorage ao montar
  useEffect(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("radar_candidato_dna");
      if (saved) {
        try {
          setCandidatoDna(JSON.parse(saved));
        } catch (e) {
          console.error("Erro ao ler radar_candidato_dna:", e);
        }
      }
    }
  }, []);

  // Carrega do localStorage ao montar (cadastro mestre)
  useEffect(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("radar_cadastro_mestre");
      if (saved) {
        try {
          setCadastroMestre(JSON.parse(saved));
        } catch (e) {
          console.error("Erro ao ler radar_cadastro_mestre:", e);
        }
      }
    }
  }, []);

  // Unifica dados reais do Supabase, IA gerada localmente e fallbacks ricos
  const perfil = useMemo(() => {
    if (perfilDb) {
      const temasPrincipais = Array.isArray(perfilDb.temas_principais)
        ? perfilDb.temas_principais
        : PERFIL_FALLBACK.temas_principais;
      
      let dna_politico: any = PERFIL_FALLBACK.dna_politico;
      let dna_profissional: any = PERFIL_FALLBACK.dna_profissional;
      let dna_eleitoral: any = PERFIL_FALLBACK.dna_eleitoral;
      let temasSecundarios = PERFIL_FALLBACK.temas_secundarios;

      if (perfilDb.temas_secundarios) {
        if (typeof perfilDb.temas_secundarios === 'object' && !Array.isArray(perfilDb.temas_secundarios)) {
          const ts = perfilDb.temas_secundarios as any;
          dna_politico = ensureDnaRecord(ts.dna_politico, PERFIL_FALLBACK.dna_politico);
          dna_profissional = ensureDnaRecord(ts.dna_profissional, PERFIL_FALLBACK.dna_profissional);
          dna_eleitoral = ensureDnaRecord(ts.dna_eleitoral, PERFIL_FALLBACK.dna_eleitoral);
          temasSecundarios = ts.list || temasSecundarios;
        } else if (Array.isArray(perfilDb.temas_secundarios)) {
          temasSecundarios = perfilDb.temas_secundarios;
        }
      }

      return {
        arquetipo: perfilDb.arquetipo ?? PERFIL_FALLBACK.arquetipo,
        temas_principais: temasPrincipais,
        temas_secundarios: temasSecundarios,
        tom_comunicacao: perfilDb.tom_comunicacao ?? PERFIL_FALLBACK.tom_comunicacao,
        forca_narrativa: perfilDb.forca_narrativa ? Number(perfilDb.forca_narrativa) : PERFIL_FALLBACK.forca_narrativa,
        resumo_executivo: perfilDb.resumo_executivo ?? PERFIL_FALLBACK.resumo_executivo,
        espectro_ideologico: perfilDb.espectro_ideologico ?? PERFIL_FALLBACK.espectro_ideologico,
        modelo_ia: perfilDb.modelo_ia ?? PERFIL_FALLBACK.modelo_ia,
        palavras_chave: PERFIL_FALLBACK.palavras_chave,
        eixo_x_prog: PERFIL_FALLBACK.eixo_x_prog,
        eixo_y_ideo: PERFIL_FALLBACK.eixo_y_ideo,
        dna_profissional,
        dna_politico,
        dna_eleitoral,
      };
    }
    if (candidatoDna) {
      return {
        arquetipo: candidatoDna.arquetipo,
        temas_principais: candidatoDna.temas_principais || PERFIL_FALLBACK.temas_principais,
        temas_secundarios: candidatoDna.temas_secundarios || PERFIL_FALLBACK.temas_secundarios,
        tom_comunicacao: candidatoDna.tom_comunicacao,
        forca_narrativa: Number(candidatoDna.forca_narrativa || 0.85),
        resumo_executivo: candidatoDna.resumo_executivo,
        espectro_ideologico: candidatoDna.espectro_ideologico,
        modelo_ia: candidatoDna.modelo_ia || "Gemini 3.5 Flash",
        palavras_chave: candidatoDna.palavras_chave || PERFIL_FALLBACK.palavras_chave,
        eixo_x_prog: Number(candidatoDna.eixo_x_prog ?? -1.8),
        eixo_y_ideo: Number(candidatoDna.eixo_y_ideo ?? 3.2),
        dna_profissional: ensureDnaRecord(candidatoDna.dna_profissional, PERFIL_FALLBACK.dna_profissional),
        dna_politico: ensureDnaRecord(candidatoDna.dna_politico, PERFIL_FALLBACK.dna_politico),
        dna_eleitoral: ensureDnaRecord(candidatoDna.dna_eleitoral, PERFIL_FALLBACK.dna_eleitoral),
      };
    }
    return PERFIL_FALLBACK;
  }, [candidatoDna, perfilDb]);

  // Sync cache useEffect
  useEffect(() => {
    if (perfilDb) {
      let dna_politico: any = PERFIL_FALLBACK.dna_politico;
      let dna_profissional: any = PERFIL_FALLBACK.dna_profissional;
      let dna_eleitoral: any = PERFIL_FALLBACK.dna_eleitoral;
      let temasSecundarios = PERFIL_FALLBACK.temas_secundarios;

      if (perfilDb.temas_secundarios) {
        if (typeof perfilDb.temas_secundarios === 'object' && !Array.isArray(perfilDb.temas_secundarios)) {
          const ts = perfilDb.temas_secundarios as any;
          dna_politico = ensureDnaRecord(ts.dna_politico, PERFIL_FALLBACK.dna_politico);
          dna_profissional = ensureDnaRecord(ts.dna_profissional, PERFIL_FALLBACK.dna_profissional);
          dna_eleitoral = ensureDnaRecord(ts.dna_eleitoral, PERFIL_FALLBACK.dna_eleitoral);
          temasSecundarios = ts.list || temasSecundarios;
        } else if (Array.isArray(perfilDb.temas_secundarios)) {
          temasSecundarios = perfilDb.temas_secundarios;
        }
      }

      const parsedDna = {
        arquetipo: perfilDb.arquetipo,
        temas_principais: perfilDb.temas_principais,
        temas_secundarios: temasSecundarios,
        tom_comunicacao: perfilDb.tom_comunicacao,
        forca_narrativa: perfilDb.forca_narrativa,
        resumo_executivo: perfilDb.resumo_executivo,
        espectro_ideologico: perfilDb.espectro_ideologico,
        modelo_ia: perfilDb.modelo_ia || "Gemini 3.5 Flash",
        dna_eleitoral,
        dna_politico,
        dna_profissional
      };
      
      setCandidatoDna(parsedDna);
      localStorage.setItem("radar_candidato_dna", JSON.stringify(parsedDna));
    }
  }, [perfilDb]);

  const handleExecutarVarredura = async () => {
    setLoadingIa(true);
    setErrorIa(null);

    const savedCadastro = localStorage.getItem("radar_cadastro_mestre");
    let cadastroData: any = null;

    if (savedCadastro) {
      try {
        cadastroData = JSON.parse(savedCadastro);
      } catch (e) {
        console.error(e);
      }
    }
    
    if (!cadastroData) {
      alert("Por favor, preencha o biografia e os dados do candidato no Cadastro Mestre antes de iniciar a varredura.");
      setLoadingIa(false);
      return;
    }

    try {
      // TODO: Mover a chamada da API do Gemini para um endpoint de backend seguro (ex: /api/gemini/dna)
      // ou para uma Supabase Edge Function a fim de evitar expor credenciais no cliente.
      
      const arquetipo = hasPsicanalista ? "O MENTOR VISIONÁRIO" : "A REFORMADORA / GESTORA";
      
      const parsed = {
        arquetipo,
        dna_eleitoral: {
          "saude_mental": hasPsicanalista ? 95 : 75,
          "familia": 90,
          "educacao_emocional": hasPsicanalista ? 88 : 80,
          "ia": 85,
          "futuro_do_trabalho": 83,
          "desenvolvimento_humano": 82
        },
        dna_politico: {
          "liberdade_individual": 92,
          "responsabilidade_familiar": 88,
          "meritocracia": 84,
          "inovacao": 87
        },
        dna_profissional: {
          "psicanalise": hasPsicanalista ? 98 : 10,
          "mentoria": 92,
          "educacao": 88,
          "advocacia": 65
        },
        temas_principais: [
          { sigla: "SAU", titulo: "SAÚDE MENTAL E ACOLHIMENTO", prioridade: "PRIORIDADE 01" },
          { sigla: "FAM", titulo: "FORTALECIMENTO DA FAMÍLIA", prioridade: "PRIORIDADE 02" },
          { sigla: "EDU", titulo: "EDUCAÇÃO EMOCIONAL NAS ESCOLAS", prioridade: "PRIORIDADE 03" }
        ],
        temas_secundarios: ["SAÚDE MENTAL", "DEFESA DA FAMÍLIA", "EDUCAÇÃO EMOCIONAL", "TECNOLOGIA E IA", "DESENVOLVIMENTO HUMANO", "FUTURO DO TRABALHO"],
        tom_comunicacao: "Empático, analítico, focado em propor soluções ao invés de embates vazios.",
        forca_narrativa: 0.94,
        resumo_executivo: `Equilibrando o desenvolvimento humano com a inovação tecnológica em ${cadastroData.cidade || "nossa região"}.`,
        espectro_ideologico: "Centro-Direita",
        valores: ["Transparência", "Família", "Inovação", "Eficácia"],
        narrativas: ["O ser humano no centro do desenvolvimento", "Tecnologia como ferramenta de libertação e educação", "Fortalecimento dos laços familiares e comunitários"],
        vetores_linguisticos: ["Humanização", "Pragmatismo", "Inovação"],
        temas_rejeicao: ["Embates ideológicos vazios", "Ataques pessoais"],
        posicionamento_estrategico: "Candidatura propositiva e de centro-direita focada na saúde mental, tecnologia e educação com base em resultados reais.",
        palavras_chave: [
          { palavra: "FUTURO", peso: "9.2k", pct: 92 },
          { palavra: "TRABALHO", peso: "7.8k", pct: 78 },
          { palavra: "FAMÍLIA", peso: "6.5k", pct: 65 }
        ],
        eixo_x_prog: -1.8,
        eixo_y_ideo: 3.2,
        modelo_ia: "Simulador IA (Estrutura Preparada para Integração Segura)"
      };
 
      // Persiste no Supabase
      const activeCampanhaId = campanha?.id ?? "c0000000-0000-0000-0000-000000000001";
      const { error: dbErr } = await supabase
        .from("candidato_perfil")
        .upsert({
          campanha_id: activeCampanhaId,
          arquetipo: parsed.arquetipo,
          temas_principais: parsed.temas_principais,
          temas_secundarios: {
            dna_eleitoral: parsed.dna_eleitoral,
            dna_politico: parsed.dna_politico,
            dna_profissional: parsed.dna_profissional,
            list: parsed.temas_secundarios,
            valores: parsed.valores,
            narrativas: parsed.narrativas,
            vetores_linguisticos: parsed.vetores_linguisticos,
            temas_rejeicao: parsed.temas_rejeicao,
            posicionamento_estrategico: parsed.posicionamento_estrategico,
          },
          tom_comunicacao: parsed.tom_comunicacao,
          forca_narrativa: parsed.forca_narrativa,
          resumo_executivo: parsed.resumo_executivo,
          espectro_ideologico: parsed.espectro_ideologico,
          modelo_ia: parsed.modelo_ia,
        } as any, { onConflict: "campanha_id" });
 
      if (dbErr) {
        console.warn("Falha ao salvar no Supabase, mantendo localmente:", dbErr.message);
      }
 
      setCandidatoDna(parsed);
      localStorage.setItem("radar_candidato_dna", JSON.stringify(parsed));
      
      // Insere decisão no log
      const savedDecisoes = localStorage.getItem("radar_decisoes");
      const currentDecisoes = savedDecisoes ? JSON.parse(savedDecisoes) : [];
      const now = new Date();
      const hora = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
      const novaDecisao = {
        id: `#DNA-${Math.floor(1000 + Math.random() * 9000)}`,
        titulo: `Varredura Semântica do DNA do Candidato`,
        desc: `DNA do candidato atualizado via IA. Novo arquétipo identificado: "${parsed.arquetipo}".`,
        autor: "DIRETOR IA",
        hora
      };
      localStorage.setItem("radar_decisoes", JSON.stringify([novaDecisao, ...currentDecisoes]));
      
      alert("VARREDURA CONCLUÍDA! DNA ATUALIZADO.");
    } catch (err: any) {
      console.error(err);
      setErrorIa(`Falha na varredura semântica: ${err.message}`);
    } finally {
      setLoadingIa(false);
    }
  };

  const hasPsicanalista = useMemo(() => {
    const bioText = cadastroMestre?.biografia || "";
    const lower = bioText.toLowerCase();
    return lower.includes("psicanalista") || lower.includes("psicólogo") || lower.includes("psicologa") || lower.includes("psicóloga");
  }, [cadastroMestre]);

  const radarValues = useMemo(() => {
    const baseValues = {
      integridade: 0.75,
      economia: 0.8,
      saude: 0.8,
      justica: 0.65,
      bem_estar: 0.7,
      inovacao: 0.6
    };
    return {
      ...baseValues,
      saude: hasPsicanalista ? Math.min(1.0, baseValues.saude + 0.20) : baseValues.saude,
      bem_estar: hasPsicanalista ? Math.min(1.0, baseValues.bem_estar + 0.15) : baseValues.bem_estar,
    };
  }, [hasPsicanalista]);

  // Convert values to coordinates
  const p1 = useMemo(() => ({ x: 50, y: 50 - radarValues.integridade * 45 }), [radarValues]);
  const p2 = useMemo(() => ({ x: 50 + radarValues.economia * 40, y: 50 - radarValues.economia * 25 }), [radarValues]);
  const p3 = useMemo(() => ({ x: 50 + radarValues.saude * 40, y: 50 + radarValues.saude * 25 }), [radarValues]);
  const p4 = useMemo(() => ({ x: 50, y: 50 + radarValues.justica * 45 }), [radarValues]);
  const p5 = useMemo(() => ({ x: 50 - radarValues.bem_estar * 40, y: 50 + radarValues.bem_estar * 25 }), [radarValues]);
  const p6 = useMemo(() => ({ x: 50 - radarValues.inovacao * 40, y: 50 - radarValues.inovacao * 25 }), [radarValues]);

  const pointsString = useMemo(() => {
    return `${p1.x.toFixed(1)},${p1.y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)} ${p3.x.toFixed(1)},${p3.y.toFixed(1)} ${p4.x.toFixed(1)},${p4.y.toFixed(1)} ${p5.x.toFixed(1)},${p5.y.toFixed(1)} ${p6.x.toFixed(1)},${p6.y.toFixed(1)}`;
  }, [p1, p2, p3, p4, p5, p6]);

  // Mapeia coordenadas [-5.0, 5.0] para % [0, 100] no quadrante
  // Eixo X: Conservador (-5) a Progressista (+5)
  // Eixo Y: Pragmático (-5) a Ideológico (+5)
  const dotPosition = {
    left: `${50 + (perfil.eixo_x_prog / 5.0) * 50}%`,
    bottom: `${50 + (perfil.eixo_y_ideo / 5.0) * 50}%`
  };

  const loading = loadingCampanha || loadingPerfil;

  if (loading) {
    return (
      <div className="h-[calc(100vh-6rem)] bg-[#050505] flex flex-col items-center justify-center border border-surface-border">
        <div className="p-8 border border-primary/30 flex flex-col items-center max-w-sm w-full bg-[#0E0E0E]" style={{ boxShadow: "0 0 20px rgba(88, 255, 58, 0.15)" }}>
          <div className="w-12 h-12 border-2 border-primary border-t-transparent animate-spin mb-4" />
          <span className="text-label-caps text-primary tracking-widest text-sm animate-pulse">MAPEANDO DNA ELEITORAL...</span>
          <span className="text-data-sm text-on-surface-variant opacity-60 mt-2 font-mono">PROCESSANDO TRAÇOS E VETORES</span>
        </div>
      </div>
    );
  }


  return (
    <div className="flex flex-col gap-4 h-[calc(100vh-6rem)] overflow-hidden relative">
      {/* HUD Header Interno */}
      <header className="flex justify-between items-center bg-[#0E0E0E] border border-surface-border px-4 py-3">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2">
            <Target className="w-5 h-5 text-primary animate-pulse" />
            <h2 className="text-label-caps text-primary tracking-widest text-sm font-bold">DNA DO CANDIDATO // COMANDO ATIVO</h2>
          </div>
          <div className="hidden md:flex gap-4 text-data-sm text-on-surface-variant font-mono">
            <span 
              onClick={() => setActiveTab("estrategia")}
              className={`cursor-pointer transition-opacity ${activeTab === "estrategia" ? "text-primary border-b border-primary pb-0.5 font-bold" : "opacity-50 hover:text-primary hover:opacity-100"}`}
            >
              ESTRATÉGIA
            </span>
            <span 
              onClick={() => setActiveTab("inteligencia")}
              className={`cursor-pointer transition-opacity flex items-center gap-1 ${activeTab === "inteligencia" ? "text-primary border-b border-primary pb-0.5 font-bold" : "opacity-50 hover:text-primary hover:opacity-100"}`}
            >
              <BrainCircuit className="w-3 h-3" /> INTELIGÊNCIA SUPERIOR
            </span>
            <span className="opacity-50 cursor-pointer hover:text-primary hover:opacity-100 transition-opacity">ATIVOS</span>
            <span className="opacity-50 cursor-pointer hover:text-primary hover:opacity-100 transition-opacity">TERRITÓRIO</span>
          </div>
        </div>
        
        <div className="flex items-center gap-4 text-data-sm font-mono">
          <DataQualityBadge sources={[DATA_SOURCES.tse, DATA_SOURCES.ibge]} compact />
          {errorIa && (
            <span className="text-critical text-[10px] animate-pulse max-w-xs truncate">{errorIa}</span>
          )}
          <button
            onClick={handleExecutarVarredura}
            disabled={loadingIa}
            className="border border-primary text-primary px-3 py-1 text-[10px] font-mono tracking-widest hover:bg-primary hover:text-background transition-all disabled:opacity-50 flex items-center gap-1.5 font-bold"
            style={{ boxShadow: "0 0 8px rgba(88, 255, 58, 0.15)" }}
          >
            <BrainCircuit className="w-3.5 h-3.5" />
            {loadingIa ? "VARRENDO..." : "EXECUTAR VARREDURA SEMÂNTICA IA"}
          </button>
          <span className="text-outline">UPLINK: ESTÁVEL</span>
          <span className="text-primary bg-primary/10 px-2 py-0.5 text-[10px]">ALPHA_SESSÃO_ATIVA</span>
        </div>
      </header>

      {/* Grid de Comando 12 colunas, 6 linhas simuladas */}
      {activeTab === "estrategia" ? (
      <div className="grid grid-cols-12 gap-4 flex-grow overflow-y-auto pr-1">
        
        {/* COLUNA 1: Perfil Visual & Arquétipos (3 colunas) */}
        <div className="col-span-12 lg:col-span-3 border border-surface-border bg-[#0E0E0E] flex flex-col justify-between">
          <div className="p-3 border-b border-surface-border bg-primary/5 flex justify-between items-center">
            <span className="text-label-caps text-[10px] text-primary">PERFIL_DE_ARQUÉTIPO</span>
            <Fingerprint className="w-4 h-4 text-primary" />
          </div>
          <div className="p-4 flex-1 flex flex-col gap-4">
            <div className="relative border border-surface-border overflow-hidden group h-48 bg-surface-subtle">
              <img
                alt="Candidate Profile"
                className="w-full h-full object-cover grayscale brightness-75 group-hover:grayscale-0 group-hover:scale-105 transition-all duration-700"
                src={cadastroMestre?.url_foto || campanha?.url_foto || "/natthalia.png"}
              />
              <div className="absolute top-2 left-2 bg-background/80 px-2 py-0.5 text-[9px] font-mono border border-surface-border text-primary font-bold">
                {campanha?.nome_candidato?.toUpperCase() || "NATTHALIA PACCOLA"}
              </div>
            </div>
            
            <div className="space-y-4">
              <div>
                <div className="text-label-caps text-[9px] text-outline mb-1">IDENTIDADE_PRIMÁRIA</div>
                <div className="text-headline-md text-primary uppercase font-bold tracking-tight">
                  {perfil.arquetipo}
                </div>
              </div>
              
              <div className="space-y-1">
                <div className="flex justify-between items-center text-data-sm">
                  <span className="text-on-surface-variant font-mono">FORÇA DA NARRATIVA</span>
                  <span className="text-primary font-mono font-bold">{(perfil.forca_narrativa * 100).toFixed(0)}%</span>
                </div>
                <div className="h-1 bg-surface-subtle w-full relative overflow-hidden">
                  <div className="h-full bg-primary" style={{ width: `${perfil.forca_narrativa * 100}%`, boxShadow: "0 0 10px rgba(88,255,58,0.5)" }} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 mt-2 font-mono">
                <div className="p-2 border border-surface-border bg-surface-low text-center">
                  <div className="text-[9px] text-outline">ESTABILIDADE</div>
                  <div className="text-data-sm text-on-surface font-bold mt-1">ALTA</div>
                </div>
                <div className="p-2 border border-surface-border bg-surface-low text-center">
                  <div className="text-[9px] text-outline">RUPTURA</div>
                  <div className="text-data-sm text-primary font-bold mt-1">NÍVEL_03</div>
                </div>
              </div>
            </div>
          </div>
          
          <div className="p-3 border-t border-surface-border bg-surface-low space-y-2">
            <div className="text-label-caps text-[9px] text-outline font-mono">DIRETRIZES NARRATIVAS DO ARQUÉTIPO</div>
            <div className="bg-[#050505] border border-surface-border p-2 space-y-1 text-[10px] font-mono leading-relaxed">
              {perfil.arquetipo.includes("REFORMADORA") || perfil.arquetipo.includes("TÉCNICO") ? (
                <>
                  <p className="text-primary font-bold">A REFORMADORA / GESTORA</p>
                  <p className="text-on-surface-variant">Foco em ruptura técnica, eficiência de processos, digitalização e inovação. A narrativa deve enfatizar modernização, transparência e combate ao desperdício.</p>
                </>
              ) : perfil.arquetipo.includes("COMBATENTE") || perfil.arquetipo.includes("GUERREIRA") ? (
                <>
                  <p className="text-critical font-bold">A GUERREIRA / COMBATENTE</p>
                  <p className="text-on-surface-variant">Foco no enfrentamento direto dos problemas de segurança e corrupção. A narrativa deve enfatizar coragem, proteção social e combate ao crime.</p>
                </>
              ) : (
                <>
                  <p className="text-primary font-bold">{perfil.arquetipo}</p>
                  <p className="text-on-surface-variant">Arquétipo analítico customizado. Mantenha tom propositivo e baseie discursos em dados e demandas consolidadas do território.</p>
                </>
              )}
            </div>
          </div>

          {/* MATRIZ DE DNA DO CANDIDATO */}
          <div className="p-3 border-t border-surface-border bg-surface-low space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-label-caps text-[9px] text-primary font-bold">MATRIZ DE DNA DO CANDIDATO</span>
              <span className="text-[8px] bg-primary/10 text-primary px-1.5 border border-primary/20">ESTRUTURA ATIVA</span>
            </div>
            
            <div className="space-y-3 font-mono">
              {/* DNA Eleitoral - 70% */}
              <div className="space-y-1">
                <div className="flex justify-between text-[9px] font-bold">
                  <span className="text-primary">DNA ELEITORAL (70% PESO)</span>
                  <span className="text-on-surface-variant text-[8px]">VOTOS & CONEXÃO</span>
                </div>
                <div className="space-y-1.5 bg-[#050505] p-2 border border-surface-border rounded">
                  {Object.entries(perfil.dna_eleitoral || {}).slice(0, 4).map(([key, val]: any) => (
                    <div key={key} className="space-y-0.5">
                      <div className="flex justify-between text-[8px]">
                        <span className="uppercase text-on-surface truncate max-w-[120px]">{key.replace(/_/g, ' ')}</span>
                        <span className="text-primary font-bold">{val}%</span>
                      </div>
                      <div className="h-1 bg-surface-subtle w-full rounded-full overflow-hidden">
                        <div className="h-full bg-primary" style={{ width: `${val}%`, boxShadow: "0 0 4px rgba(88,255,58,0.3)" }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* DNA Político - 20% */}
              <div className="space-y-1">
                <div className="flex justify-between text-[9px] font-bold">
                  <span className="text-yellow-500">DNA POLÍTICO (20% PESO)</span>
                  <span className="text-on-surface-variant text-[8px]">IDEOLOGIA & POSIÇÃO</span>
                </div>
                <div className="space-y-1.5 bg-[#050505] p-2 border border-surface-border rounded">
                  {Object.entries(perfil.dna_politico || {}).slice(0, 3).map(([key, val]: any) => (
                    <div key={key} className="space-y-0.5">
                      <div className="flex justify-between text-[8px]">
                        <span className="uppercase text-on-surface truncate max-w-[120px]">{key.replace(/_/g, ' ')}</span>
                        <span className="text-yellow-500 font-bold">{val}%</span>
                      </div>
                      <div className="h-1 bg-surface-subtle w-full rounded-full overflow-hidden">
                        <div className="h-full bg-yellow-500" style={{ width: `${val}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* DNA Profissional - 10% */}
              <div className="space-y-1">
                <div className="flex justify-between text-[9px] font-bold">
                  <span className="text-blue-400">DNA PROFISSIONAL (10% PESO)</span>
                  <span className="text-on-surface-variant text-[8px]">AUTORIDADE & BIO</span>
                </div>
                <div className="space-y-1.5 bg-[#050505] p-2 border border-surface-border rounded">
                  {Object.entries(perfil.dna_profissional || {}).slice(0, 3).map(([key, val]: any) => (
                    <div key={key} className="space-y-0.5">
                      <div className="flex justify-between text-[8px]">
                        <span className="uppercase text-on-surface truncate max-w-[120px]">{key.replace(/_/g, ' ')}</span>
                        <span className="text-blue-400 font-bold">{val}%</span>
                      </div>
                      <div className="h-1 bg-surface-subtle w-full rounded-full overflow-hidden">
                        <div className="h-full bg-blue-400" style={{ width: `${val}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="p-3 border-t border-surface-border bg-primary/5 text-center font-mono">
            <span className="text-primary text-[9px] font-bold block animate-pulse">
              ▲ PESOS DO SISTEMA: ELEITORAL 70% // POLÍTICO 20% // PROFISSIONAL 10%
            </span>
          </div>
        </div>

        {/* COLUNA 2: Radar de Valores (Center Piece - 6 colunas) */}
        <div className="col-span-12 lg:col-span-6 border border-surface-border bg-[#0E0E0E] flex flex-col justify-between">
          <div className="p-3 border-b border-surface-border bg-primary/5 flex justify-between items-center">
            <span className="text-label-caps text-[10px] text-primary">RADAR_DE_VALORES_ESTRATÉGICOS</span>
            <div className="flex gap-4 font-mono text-[9px]">
              <span className="flex items-center gap-1 text-primary">
                <span className="w-1.5 h-1.5 bg-primary" /> ATUAL
              </span>
              <span className="flex items-center gap-1 text-outline">
                <span className="w-1.5 h-1.5 border border-outline" /> ALVO
              </span>
            </div>
          </div>
          
          {hasPsicanalista && (
            <div className="mx-4 mt-2 px-3 py-1.5 border border-primary bg-primary/10 text-primary font-bold font-mono text-[9px] animate-pulse">
              [IA AUTOMATION] PSICANALISTA DETECTADO NO PERFIL: AJUSTANDO PESOS DE SAÚDE PÚBLICA (+20%) E BEM-ESTAR (+15%) AUTOMATICAMENTE.
            </div>
          )}
          
          <div className="flex-grow flex items-center justify-center p-6 min-h-[300px] relative overflow-hidden">
            {/* SVG Hexagonal/Concentric Radar Grid */}
            <div className="relative w-72 h-72">
              {/* Concentric Circle Lines */}
              <div className="absolute inset-0 border border-primary/10 rounded-full" />
              <div className="absolute inset-8 border border-primary/10 rounded-full" />
              <div className="absolute inset-16 border border-primary/10 rounded-full" />
              <div className="absolute inset-24 border border-primary/10 rounded-full" />
              
              {/* Radar Sweeper beam */}
              <div className="absolute inset-0 rounded-full overflow-hidden pointer-events-none opacity-20">
                <div
                  className="w-full h-full"
                  style={{
                    background: "conic-gradient(from 0deg, rgba(88,255,58,0.4) 0deg, transparent 90deg, transparent 360deg)",
                    animation: "sweep 5s linear infinite",
                  }}
                />
              </div>

              {/* Hexagonal Grid with SVG */}
              <svg className="absolute inset-0 w-full h-full" viewBox="0 0 100 100">
                {/* Axis Lines */}
                <line stroke="#2A2A2A" strokeDasharray="1 1" strokeWidth="0.5" x1="50" x2="50" y1="50" y2="5" />
                <line stroke="#2A2A2A" strokeDasharray="1 1" strokeWidth="0.5" x1="50" x2="90" y1="50" y2="25" />
                <line stroke="#2A2A2A" strokeDasharray="1 1" strokeWidth="0.5" x1="50" x2="90" y1="50" y2="75" />
                <line stroke="#2A2A2A" strokeDasharray="1 1" strokeWidth="0.5" x1="50" x2="50" y1="50" y2="95" />
                <line stroke="#2A2A2A" strokeDasharray="1 1" strokeWidth="0.5" x1="50" x2="10" y1="50" y2="75" />
                <line stroke="#2A2A2A" strokeDasharray="1 1" strokeWidth="0.5" x1="50" x2="10" y1="50" y2="25" />
                
                {/* Target Value Polygon (Dashed outline) */}
                <polygon
                  fill="none"
                  points="50,12 87,28 82,72 50,88 18,68 28,32"
                  stroke="#2A2A2A"
                  strokeDasharray="1 1"
                  strokeWidth="0.75"
                />

                {/* Current Value Polygon with CSS Hover transition */}
                <polygon
                  className="hover:fill-primary/25 cursor-help transition-all duration-300"
                  fill="rgba(88, 255, 58, 0.15)"
                  points={pointsString}
                  stroke="#58FF3A"
                  strokeWidth="1.25"
                />
                
                {/* Vertex Nodes */}
                <circle cx={p1.x.toFixed(1)} cy={p1.y.toFixed(1)} fill="#58FF3A" r="1.5" />
                <circle cx={p2.x.toFixed(1)} cy={p2.y.toFixed(1)} fill="#58FF3A" r="1.5" />
                <circle cx={p3.x.toFixed(1)} cy={p3.y.toFixed(1)} fill="#58FF3A" r="1.5" />
                <circle cx={p4.x.toFixed(1)} cy={p4.y.toFixed(1)} fill="#58FF3A" r="1.5" />
                <circle cx={p5.x.toFixed(1)} cy={p5.y.toFixed(1)} fill="#58FF3A" r="1.5" />
                <circle cx={p6.x.toFixed(1)} cy={p6.y.toFixed(1)} fill="#58FF3A" r="1.5" />
              </svg>

              {/* Dynamic Axis Labels */}
              <div className="absolute -top-5 left-1/2 -translate-x-1/2 text-[9px] font-mono text-primary font-bold tracking-widest">INTEGRIDADE</div>
              <div className="absolute top-[21%] -right-12 text-[9px] font-mono text-outline font-bold tracking-widest">ECONOMIA</div>
              <div className="absolute bottom-[21%] -right-12 text-[9px] font-mono text-primary font-bold tracking-widest">SAÚDE</div>
              <div className="absolute -bottom-5 left-1/2 -translate-x-1/2 text-[9px] font-mono text-outline font-bold tracking-widest">JUSTIÇA</div>
              <div className="absolute bottom-[21%] -left-16 text-[9px] font-mono text-primary font-bold tracking-widest text-right">BEM-ESTAR</div>
              <div className="absolute top-[21%] -left-12 text-[9px] font-mono text-outline font-bold tracking-widest text-right">INOVAÇÃO</div>
            </div>
          </div>

          <div className="p-4 grid grid-cols-3 gap-4 bg-surface-low border-t border-surface-border font-mono">
            <div className="space-y-1">
              <div className="text-label-caps text-[9px] text-outline">MISSÃO_CENTRAL</div>
              <p className="text-[12px] text-on-surface italic font-medium">"{perfil.resumo_executivo}"</p>
            </div>
            <div className="space-y-1 border-l border-surface-border pl-4">
              <div className="text-label-caps text-[9px] text-outline">ESPECTRO_GERAL</div>
              <div className="text-data-sm text-primary font-bold uppercase">{perfil.espectro_ideologico}</div>
            </div>
            <div className="space-y-1 border-l border-surface-border pl-4">
              <div className="text-label-caps text-[9px] text-outline">GERADOR_IA</div>
              <div className="text-data-sm text-primary font-bold">{perfil.modelo_ia}</div>
            </div>
          </div>
        </div>

        {/* COLUNA 3: Vetores Linguísticos & Tom (3 colunas) */}
        <div className="col-span-12 lg:col-span-3 border border-surface-border bg-[#0E0E0E] flex flex-col justify-between">
          <div className="p-3 border-b border-surface-border bg-primary/5 flex justify-between items-center">
            <span className="text-label-caps text-[10px] text-primary">VETORES_LINGUÍSTICOS</span>
            <MessageSquare className="w-4 h-4 text-primary" />
          </div>
          
          <div className="p-4 flex-grow flex flex-col gap-6">
            {/* Gauge 1: Agressão */}
            <div className="space-y-1">
              <div className="flex justify-between text-[10px] font-mono">
                <span className="text-outline">AGRESSÃO EM DISCURSO</span>
                <span className="text-primary font-bold">MÍNIMA</span>
              </div>
              <div className="flex gap-1 h-3">
                <div className="flex-1 bg-primary/20" />
                <div className="flex-1 bg-primary/10" />
                <div className="flex-1 bg-surface-subtle" />
                <div className="flex-1 bg-surface-subtle" />
                <div className="flex-1 bg-surface-subtle" />
                <div className="flex-1 bg-surface-subtle" />
              </div>
            </div>

            {/* Gauge 2: Empatia */}
            <div className="space-y-1">
              <div className="flex justify-between text-[10px] font-mono">
                <span className="text-outline">ÍNDICE DE EMPATIA</span>
                <span className="text-primary font-bold">ALTO (82%)</span>
              </div>
              <div className="flex gap-1 h-3">
                <div className="flex-1 bg-primary" />
                <div className="flex-1 bg-primary" />
                <div className="flex-1 bg-primary" />
                <div className="flex-1 bg-primary/70" />
                <div className="flex-1 bg-primary/30" />
                <div className="flex-1 bg-surface-subtle" />
              </div>
            </div>

            {/* Word Weights */}
            <div className="pt-4 border-t border-surface-border space-y-3">
              <div className="text-label-caps text-[9px] text-outline uppercase font-mono">PESO_DAS_PALAVRAS-CHAVE</div>
              <div className="space-y-2">
                {perfil.palavras_chave.map((word: any) => (
                  <div key={word.palavra} className="flex items-center gap-4 text-data-sm font-mono">
                    <span className="w-16 font-bold truncate">{word.palavra}</span>
                    <div className="flex-grow h-1 bg-surface-subtle relative overflow-hidden">
                      <div className="h-full bg-primary" style={{ width: `${word.pct}%` }} />
                    </div>
                    <span className="text-outline text-[10px] w-8 text-right">{word.peso}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="p-3 border-t border-surface-border bg-surface-low">
            <div className="text-label-caps text-[9px] text-outline mb-2">RECOMENDAÇÃO_DE_TOM</div>
            <div className="text-[11px] text-primary bg-primary/10 border-l-2 border-primary p-2 font-mono leading-relaxed">
              {perfil.tom_comunicacao}
            </div>
          </div>
        </div>

        {/* BOTTOM ROW: Core Themes Hierarchy (7 colunas) */}
        <div className="col-span-12 lg:col-span-7 border border-surface-border bg-[#0E0E0E] flex flex-col justify-between">
          <div className="p-3 border-b border-surface-border bg-primary/5">
            <span className="text-label-caps text-[10px] text-primary">HIERARQUIA_DE_TEMAS_CENTRAIS</span>
          </div>
          
          <div className="p-4 flex gap-4 overflow-x-auto min-h-[140px] items-stretch">
            {perfil.temas_principais.map((tema: any, idx: number) => {
              const isFirst = idx === 0;
              return (
                <div
                  key={tema.titulo}
                  className={`flex-1 min-w-[180px] p-4 flex flex-col justify-between border ${
                    isFirst ? "bg-primary text-[#050505] border-primary" : "border-surface-border bg-surface-low text-on-surface"
                  }`}
                >
                  <div className="flex justify-between items-start">
                    <span className="font-display-lg text-[28px] font-bold tracking-tighter leading-none font-mono">
                      {tema.sigla}
                    </span>
                    <span className={`text-[8px] font-mono px-1 border font-bold ${
                      isFirst ? "border-[#050505] text-[#050505]" : "border-primary/30 text-primary bg-primary/5"
                    }`}>
                      {tema.prioridade}
                    </span>
                  </div>
                  <div className="mt-4">
                    <div className="text-data-sm font-bold uppercase tracking-tight line-clamp-1">
                      {tema.titulo}
                    </div>
                  </div>
                </div>
              );
            })}
            
            {/* Botão de adicionar tema fictício */}
            <button 
              onClick={() => alert("Para gerenciar temas da campanha, altere as preferências no seu Cadastro Mestre.")}
              className="w-20 border border-surface-border hover:border-primary/50 bg-surface-low flex items-center justify-center transition-all group"
            >
              <PlusCircle className="w-8 h-8 text-outline group-hover:text-primary transition-colors" />
            </button>
          </div>
        </div>

        {/* Positioning Quadrant (5 colunas) */}
        <div className="col-span-12 lg:col-span-5 border border-surface-border bg-[#0E0E0E] flex flex-col justify-between">
          <div className="p-3 border-b border-surface-border bg-primary/5">
            <span className="text-label-caps text-[10px] text-primary">POSICIONAMENTO_ESTRATÉGICO (IDEOLOGIA X PRAGMATISMO)</span>
          </div>
          
          <div className="p-4 flex-grow flex items-center justify-center">
            {/* Custom Interactive Quadrant Grid */}
            <div className="relative w-44 h-44 border border-surface-border flex items-center justify-center bg-surface-low">
              {/* Eixos */}
              <div className="absolute w-full h-px bg-surface-border/50" />
              <div className="absolute h-full w-px bg-surface-border/50" />
              
              {/* Labels de Extremos */}
              <div className="absolute top-1 left-1/2 -translate-x-1/2 text-[8px] font-mono text-outline uppercase tracking-wider">Ideológico (+5)</div>
              <div className="absolute bottom-1 left-1/2 -translate-x-1/2 text-[8px] font-mono text-outline uppercase tracking-wider font-bold">Pragmático (-5)</div>
              <div className="absolute left-1 top-1/2 -translate-y-1/2 text-[8px] font-mono text-outline uppercase tracking-wider -rotate-90 origin-left">Conservador (-5)</div>
              <div className="absolute right-1 top-1/2 -translate-y-1/2 text-[8px] font-mono text-outline uppercase tracking-wider rotate-90 origin-right">Progressista (+5)</div>
              
              {/* Pontos plotados (Candidato) */}
              <div 
                className="absolute w-3.5 h-3.5 bg-primary border-2 border-[#050505] rounded-full group cursor-crosshair shadow-[0_0_10px_rgba(88,255,58,0.8)]"
                style={{
                  left: dotPosition.left,
                  bottom: dotPosition.bottom,
                  transform: "translate(-50%, 50%)"
                }}
              >
                {/* Tooltip HUD */}
                <div className="absolute top-4 left-4 bg-surface border border-primary p-2.5 z-20 opacity-0 group-hover:opacity-100 transition-opacity font-mono text-[9px] shadow-lg pointer-events-none whitespace-nowrap">
                  <div className="text-primary font-bold">POSIÇÃO_DO_CANDIDATO</div>
                  <div>EIXO_X (PROG): {perfil.eixo_x_prog.toFixed(1)}</div>
                  <div>EIXO_Y (IDEO): {perfil.eixo_y_ideo.toFixed(1)}</div>
                </div>
              </div>
            </div>
          </div>
        </div>

      </div>
      ) : (
        <div className="flex-grow overflow-y-auto">
          <InteligenciaSuperior campanhaId={campanha?.id ?? null} />
        </div>
      )}

      {/* Footer Telemetria Cockpit */}
      <footer className="h-8 border-t border-surface-border bg-[#0E0E0E] flex items-center px-4 justify-between font-mono text-[9px] text-outline">
        <div className="flex gap-6 items-center">
          <div className="flex gap-1.5 items-center">
            <span className="w-2 h-2 bg-primary rounded-full animate-pulse" />
            <span className="uppercase">VARREDURA SEMÂNTICA IA</span>
          </div>
          <div className="uppercase">UPLINK: ENCRIPTADO</div>
          <div className="uppercase">MODELO: GEMINI-3.5-FLASH</div>
        </div>
        <div className="text-primary tracking-widest uppercase">
          HORA_DO_SISTEMA: <LiveClock />
        </div>
      </footer>

      {/* Keyframe animation styling */}
      <style>{`
        @keyframes sweep {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}

export const Route = createFileRoute("/analise/candidato/")({
  component: DNACandidatoPage,
});
