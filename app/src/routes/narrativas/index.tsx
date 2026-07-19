import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect, useMemo } from "react";
import {
  Megaphone,
  Sparkles,
  Send,
  Copy,
  Check,
  BrainCircuit,
  UserCheck,
  AlertTriangle,
  ShieldAlert,
  ShieldCheck,
  FileCheck2,
  FolderPlus
} from "lucide-react";
import { useCampanha } from "~/hooks/useCampanha";
import { useInteligencia } from "~/hooks/useInteligencia";
import { useCandidatoPerfil } from "~/hooks/useCandidatoPerfil";
import { supabase } from "~/lib/supabase";
import { invokeEdgeFunction } from "~/lib/edgeHelpers";
import { saveBibliotecaItem, getBibliotecaItems } from "~/lib/biblioteca";
import { SinalVerdeModal } from "~/components/ui/SinalVerdeModal";
import { DataQualityBadge } from "~/components/ui/DataQualityBadge";
import { DATA_SOURCES } from "~/lib/dataQuality";

interface GenerativaNarrativa {
  roteiro_video_curto: {
    titulo: string;
    hook: string;
    desenvolvimento: string;
    cta: string;
  };
  teleprompter: string;
  legenda_curta: string;
  legenda_longa: string;
  anuncio_trafego: string;
  discurso_comicio: string;
  resposta_crise: string;
  ideia_criativo: string;
  carrossel: {
    slide1: string;
    slide2: string;
    slide3: string;
    slide4: string;
    slide5: string;
  };
  cta_geral: string;
  degradado?: boolean;
}

const PERFIL_VAZIO = {
  arquetipo: "Nao configurado",
  temas_principais: [] as any[],
  tom_comunicacao: "Nao configurado",
  espectro_ideologico: "Nao configurado",
};

type FormatoTab =
  | "video"
  | "tp"
  | "legenda_curta"
  | "legenda_longa"
  | "anuncio"
  | "discurso"
  | "crise"
  | "criativo"
  | "carrossel"
  | "cta";

function NarrativasPage() {
  const { campanha, loading: loadingCampanha } = useCampanha();
  const { noticias, loading: loadingNoticias } = useInteligencia(campanha?.id ?? null, campanha?.sg_uf ?? null);
  const { perfil: perfilDb, loading: loadingPerfil } = useCandidatoPerfil(campanha?.id ?? null);

  const candidatoDna = useMemo(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("radar_candidato_dna");
      if (saved) {
        try {
          return JSON.parse(saved);
        } catch (e) {
          console.error(e);
        }
      }
    }
    if (perfilDb) {
      return {
        arquetipo: perfilDb.arquetipo ?? PERFIL_VAZIO.arquetipo,
        temas_principais: (perfilDb.temas_principais as any[]) ?? PERFIL_VAZIO.temas_principais,
        tom_comunicacao: perfilDb.tom_comunicacao ?? PERFIL_VAZIO.tom_comunicacao,
        espectro_ideologico: perfilDb.espectro_ideologico ?? PERFIL_VAZIO.espectro_ideologico,
      };
    }
    return PERFIL_VAZIO;
  }, [perfilDb]);

  const [selectedDorId, setSelectedDorId] = useState<string>("custom");
  const [customTema, setCustomTema] = useState("");
  const [customBairro, setCustomBairro] = useState("");
  const [classificacaoTerritorio, setClassificacaoTerritorio] = useState<"Base" | "Expansão" | "Defesa" | "Oportunidade emergente">("Base");
  const [customCidade, setCustomCidade] = useState("");
  
  const [gerando, setGerando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [narrativaGerada, setNarrativaGerada] = useState<GenerativaNarrativa | null>(null);
  
  // Abas de resultados
  const [activeResultTab, setActiveResultTab] = useState<FormatoTab>("video");
  const [copiadoIdx, setCopiadoIdx] = useState<string | null>(null);

  // Sinal Verde Modal State
  const [isSinalVerdeOpen, setIsSinalVerdeOpen] = useState(false);
  const [complianceSalvo, setComplianceSalvo] = useState(false);
  const [ultimoParecer, setUltimoParecer] = useState<any>(null);

  // Escopo eleitoral lock
  const ufLock = campanha?.sg_uf ?? "Nao configurada";
  const cidadeLock = campanha?.nm_municipio ?? "Nao configurado";

  useEffect(() => {
    if (campanha?.nm_municipio) {
      setCustomCidade(campanha.nm_municipio);
    }
  }, [campanha]);

  // Auto-preenche bairro baseado na dor selecionada
  useEffect(() => {
    if (selectedDorId && selectedDorId !== "custom") {
      const dor = noticias.find((n) => n.id === selectedDorId);
      if (dor) {
        setCustomTema(`[${(dor.tema ?? "SEM TEMA").toUpperCase()}] ${dor.titulo}`);
        setCustomBairro(dor.bairro ?? "");
      }
    } else {
      setCustomTema("");
      setCustomBairro("");
    }
    setComplianceSalvo(false);
    setUltimoParecer(null);
  }, [selectedDorId, noticias]);

  const handleCopiar = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiadoIdx(id);
    setTimeout(() => setCopiadoIdx(null), 2000);
  };

  // Riscos mockados baseados no conteúdo e no tema
  const riscos = useMemo(() => {
    if (!narrativaGerada) return null;
    const lowerTema = customTema.toLowerCase();
    const hasLegalRisk = lowerTema.includes("impugna") || lowerTema.includes("processo") || lowerTema.includes("acusação") || lowerTema.includes("ataque");
    const hasPoliticalRisk = lowerTema.includes("polêmica") || lowerTema.includes("crise") || lowerTema.includes("oposição");
    const hasCommsRisk = lowerTema.includes("desinformação") || lowerTema.includes("boato") || lowerTema.includes("crítica");

    return {
      politico: (hasPoliticalRisk ? "Alto" : "Médio") as "Baixo" | "Médio" | "Alto",
      juridico: (hasLegalRisk ? "Alto" : "Baixo") as "Baixo" | "Médio" | "Alto",
      comunicacional: (hasCommsRisk ? "Alto" : "Médio") as "Baixo" | "Médio" | "Alto",
    };
  }, [narrativaGerada, customTema]);

  const handleGerarNarrativa = async () => {
    if (!campanha?.id) return;
    if (!customTema.trim() || !customBairro.trim()) {
      setErro("Tema/Dor e Bairro são campos obrigatórios.");
      return;
    }

    setGerando(true);
    setErro(null);
    setNarrativaGerada(null);
    setComplianceSalvo(false);
    setUltimoParecer(null);

    const payload = {
      campanha_id: campanha.id,
      bairro: customBairro,
      dor: customTema,
      candidato_dna: candidatoDna,
    };

    const { data, error } = await invokeEdgeFunction<GenerativaNarrativa>("gerar-narrativa", {
      body: payload,
    });

    if (error) {
      setErro(`Falha ao gerar narrativa: ${error.message}`);
      setNarrativaGerada(null);
    } else if (!data) {
      setErro("O motor não retornou narrativa válida - tente novamente.");
      setNarrativaGerada(null);
    } else {
      setNarrativaGerada(data);
    }
    
    setGerando(false);
  };

  // Salva no LocalStorage / Biblioteca
  const handleSaveToLibrary = (complianceResult?: any) => {
    if (!campanha?.id || !narrativaGerada || !riscos) return;

    let txtConteudo = "";
    if (activeResultTab === "video") {
      txtConteudo = `TÍTULO: ${narrativaGerada.roteiro_video_curto.titulo}\nHook: ${narrativaGerada.roteiro_video_curto.hook}\nDesenvolvimento: ${narrativaGerada.roteiro_video_curto.desenvolvimento}\nCTA: ${narrativaGerada.roteiro_video_curto.cta}`;
    } else if (activeResultTab === "tp") {
      txtConteudo = narrativaGerada.teleprompter;
    } else if (activeResultTab === "legenda_curta") {
      txtConteudo = narrativaGerada.legenda_curta;
    } else if (activeResultTab === "legenda_longa") {
      txtConteudo = narrativaGerada.legenda_longa;
    } else if (activeResultTab === "anuncio") {
      txtConteudo = narrativaGerada.anuncio_trafego;
    } else if (activeResultTab === "discurso") {
      txtConteudo = narrativaGerada.discurso_comicio;
    } else if (activeResultTab === "crise") {
      txtConteudo = narrativaGerada.resposta_crise;
    } else if (activeResultTab === "criativo") {
      txtConteudo = narrativaGerada.ideia_criativo;
    } else if (activeResultTab === "carrossel") {
      txtConteudo = `Slide 1: ${narrativaGerada.carrossel.slide1}\nSlide 2: ${narrativaGerada.carrossel.slide2}\nSlide 3: ${narrativaGerada.carrossel.slide3}\nSlide 4: ${narrativaGerada.carrossel.slide4}\nSlide 5: ${narrativaGerada.carrossel.slide5}`;
    } else {
      txtConteudo = narrativaGerada.cta_geral;
    }

    const typeMapping: Record<FormatoTab, any> = {
      video: "Roteiro",
      tp: "Roteiro",
      legenda_curta: "Narrativa",
      legenda_longa: "Narrativa",
      anuncio: "Anúncio",
      discurso: "Discurso",
      crise: "Crise",
      criativo: "Criativo",
      carrossel: "Criativo",
      cta: "Narrativa"
    };

    const parsedStatus = complianceResult?.status_juridico || "Sem validação";

    saveBibliotecaItem(campanha.id, {
      titulo: `Narrativa [${classificacaoTerritorio}] - ${customBairro} (${activeResultTab.toUpperCase()})`,
      conteudo: txtConteudo,
      tipo: typeMapping[activeResultTab] || "Narrativa",
      tema: customTema.split("]")[0]?.replace("[", "") || "CAMPANHA",
      territorio: `${customBairro} (${classificacaoTerritorio})`,
      data: new Date().toISOString(),
      status: parsedStatus === "Aprovado" ? "Aprovado" : parsedStatus === "Atenção" ? "Atenção" : parsedStatus === "Risco" ? "Risco" : "Rascunho",
      risco: riscos.juridico,
      origem: "Central de Narrativas",
      tags: [classificacaoTerritorio, activeResultTab, ufLock, cidadeLock],
      status_juridico: parsedStatus,
      resultado_mockado: complianceResult?.resultado_mockado,
      autor: "Coordenador de Comunicação"
    });

    setComplianceSalvo(true);
  };

  const getPrincipalProfile = (platform: string) => {
    if (!campanha?.links_redes) return null;
    const list = campanha.links_redes[platform];
    if (Array.isArray(list)) {
      const principal = list.find((p: any) => p.principal);
      if (principal) return principal;
      if (list.length > 0) return list[0];
    }
    return null;
  };

  const loading = loadingCampanha || loadingNoticias || loadingPerfil;

  if (loading) {
    return (
      <div className="h-[calc(100vh-80px)] bg-[#050505] flex flex-col items-center justify-center border border-surface-border">
        <div className="p-8 border border-primary/30 flex flex-col items-center max-w-sm w-full bg-[#0E0E0E]" style={{ boxShadow: "0 0 20px rgba(88, 255, 58, 0.15)" }}>
          <div className="w-12 h-12 border-2 border-primary border-t-transparent animate-spin mb-4" />
          <span className="text-label-caps text-primary tracking-widest text-sm animate-pulse">SINCRONIZANDO COM A CENTRAL...</span>
          <span className="text-data-sm text-on-surface-variant opacity-60 mt-2 font-mono">CARREGANDO COMUNICAÇÃO</span>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-12 gap-6 h-[calc(100vh-6rem)] overflow-hidden font-mono text-xs">
      
      {/* ── PAINEL ESQUERDO: INPUT & CONTEXTO (4 colunas) ── */}
      <div className="col-span-12 lg:col-span-4 border border-surface-border bg-[#0E0E0E] flex flex-col justify-between overflow-y-auto">
        <div className="p-4 border-b border-surface-border bg-surface-low flex justify-between items-center">
          <div className="flex items-center gap-2">
            <Megaphone className="w-4 h-4 text-primary" />
            <span className="text-label-caps text-primary font-bold">PARAMETRIZAÇÃO TÁTICA</span>
          </div>
          <span className="text-[9px] px-1.5 py-0.5 bg-primary/10 border border-primary/20 text-primary">LIVE_INPUT</span>
        </div>

        <div className="p-4 space-y-4 flex-1">
          <DataQualityBadge sources={[DATA_SOURCES.tse, DATA_SOURCES.midiaLocal, DATA_SOURCES.simulacao]} />
          {/* Seletor de Dores Detectadas */}
          <div className="space-y-1">
            <label className="text-[10px] text-outline uppercase font-bold tracking-wider block">SELECIONAR DOR DETECTADA NO TERRITÓRIO</label>
            <select
              value={selectedDorId}
              onChange={(e) => setSelectedDorId(e.target.value)}
              className="w-full bg-[#050505] border border-surface-border p-2.5 text-on-surface font-mono outline-none focus:border-primary text-xs"
            >
              <option value="custom">-- CRIAR TEMA PERSONALIZADO --</option>
              {noticias.map((n) => (
                <option key={n.id} value={n.id}>
                  [{n.bairro || "Geral"}] {n.titulo.substring(0, 45)}... ({n.urgencia}/10)
                </option>
              ))}
            </select>
          </div>

          {/* Input Dor / Tema */}
          <div className="space-y-1">
            <label className="text-[10px] text-outline uppercase font-bold tracking-wider block">TEMA / DOR PRINCIPAL</label>
            <textarea
              rows={3}
              value={customTema}
              onChange={(e) => setCustomTema(e.target.value)}
              placeholder="Ex: Falta de médicos na UPA de Itaipuaçu ou Demora nos ônibus do Centro..."
              className="w-full bg-[#050505] border border-surface-border p-2 text-on-surface font-mono outline-none focus:border-primary text-xs resize-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            {/* Input Bairro */}
            <div className="space-y-1">
              <label className="text-[10px] text-outline uppercase font-bold tracking-wider block">BAIRRO</label>
              <input
                type="text"
                value={customBairro}
                onChange={(e) => setCustomBairro(e.target.value)}
                placeholder="Ex: Itaipuaçu"
                className="w-full bg-[#050505] border border-surface-border p-2 text-on-surface font-mono outline-none focus:border-primary text-xs"
              />
            </div>
            {/* Input Cidade (Locked to Escopo Eleitoral) */}
            <div className="space-y-1">
              <label className="text-[10px] text-outline uppercase font-bold tracking-wider block">CIDADE (TRAVADA UF/ESCOPO)</label>
              <input
                type="text"
                value={`${cidadeLock} (${ufLock})`}
                disabled
                className="w-full bg-[#050505]/40 border border-surface-border/50 p-2 text-outline font-mono text-xs cursor-not-allowed"
              />
            </div>
          </div>

          {/* Classificação do Território */}
          <div className="space-y-1">
            <label className="text-[10px] text-outline uppercase font-bold tracking-wider block">CLASSIFICAÇÃO DO TERRITÓRIO</label>
            <select
              value={classificacaoTerritorio}
              onChange={(e) => setClassificacaoTerritorio(e.target.value as any)}
              className="w-full bg-[#050505] border border-surface-border p-2.5 text-on-surface font-mono outline-none focus:border-primary text-xs"
            >
              <option value="Base">Base Eleitoral</option>
              <option value="Expansão">Expansão</option>
              <option value="Defesa">Defesa</option>
              <option value="Oportunidade emergente">Oportunidade Emergente</option>
            </select>
          </div>

          {/* DNA Resumido do Candidato (Feedback de visualização do Módulo) */}
          <div className="border border-surface-border bg-surface-subtle p-3 space-y-2">
            <div className="flex items-center gap-1.5 text-primary text-[10px] font-bold">
              <UserCheck className="w-3.5 h-3.5" />
              <span>DNA OPERACIONAL ATIVO</span>
            </div>
            <div className="space-y-1 text-[11px]">
              <div>
                <span className="text-outline">Arquétipo:</span>{" "}
                <span className="text-on-surface font-bold">{candidatoDna.arquetipo}</span>
              </div>
              <div>
                <span className="text-outline">Espectro:</span>{" "}
                <span className="text-on-surface font-bold">{candidatoDna.espectro_ideologico}</span>
              </div>
              <div className="line-clamp-2">
                <span className="text-outline">Tom:</span>{" "}
                <span className="text-on-surface-variant italic font-bold">"{candidatoDna.tom_comunicacao}"</span>
              </div>
            </div>
          </div>
        </div>

        {/* Botão de Geração */}
        <div className="p-4 border-t border-surface-border bg-surface-low space-y-2">
          {erro && (
            <p className="text-critical text-[10px] font-bold text-center leading-tight">
              ERRO: {erro}
            </p>
          )}
          <button
            onClick={handleGerarNarrativa}
            disabled={gerando}
            className="w-full border border-primary text-primary py-3 text-label-caps tracking-widest hover:bg-primary hover:text-background transition-all font-bold flex items-center justify-center gap-2"
            style={{ boxShadow: "0 0 10px rgba(88, 255, 58, 0.15)" }}
          >
            <Sparkles className="w-4 h-4" />
            {gerando ? "ANALISANDO & GERANDO..." : "GERAR DIRETRIZ DE NARRATIVA"}
          </button>
        </div>
      </div>

      {/* ── PAINEL CENTRAL/DIREITO: RESULTADOS (8 colunas) ── */}
      <div className="col-span-12 lg:col-span-8 border border-surface-border bg-[#0E0E0E] flex flex-col justify-between overflow-y-auto">
        {/* Header de Resultados */}
        <div className="p-4 border-b border-surface-border bg-surface-low flex justify-between items-center">
          <div className="flex items-center gap-2">
            <BrainCircuit className="w-4 h-4 text-primary" />
            <span className="text-label-caps text-on-surface font-bold">UPLINK ESTRATÉGICO IA</span>
          </div>
          <div className="flex gap-1.5 overflow-x-auto max-w-[70%]">
            {narrativaGerada && (
              (Object.keys(narrativaGerada) as Array<keyof GenerativaNarrativa>).map((key) => {
                const mapTab: Record<string, FormatoTab> = {
                  roteiro_video_curto: "video",
                  teleprompter: "tp",
                  legenda_curta: "legenda_curta",
                  legenda_longa: "legenda_longa",
                  anuncio_trafego: "anuncio",
                  discurso_comicio: "discurso",
                  resposta_crise: "crise",
                  ideia_criativo: "criativo",
                  carrossel: "carrossel",
                  cta_geral: "cta"
                };
                const tab = mapTab[key];
                if (!tab) return null;
                return (
                  <button
                    key={tab}
                    onClick={() => setActiveResultTab(tab)}
                    className={`px-2 py-1 font-bold text-[9px] uppercase tracking-wider ${
                      activeResultTab === tab ? "bg-primary text-[#050505]" : "text-on-surface-variant hover:text-on-surface"
                    }`}
                  >
                    {tab.replace("_", " ")}
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Corpo Principal / Geração */}
        <div className="p-6 flex-1 flex flex-col justify-center">
          {gerando ? (
            <div className="flex flex-col items-center justify-center gap-4">
              <div className="w-10 h-10 border-2 border-primary border-t-transparent animate-spin" />
              <span className="text-label-caps text-primary tracking-widest animate-pulse font-bold">ALINHANDO NARRATIVA AO DNA...</span>
              <span className="text-outline text-[10px]">VERIFICANDO BASE DE DORES E VETORES DO CLIENTE...</span>
            </div>
          ) : narrativaGerada ? (
            <div className="space-y-4">
              {narrativaGerada.degradado && (
                <div className="p-2 border border-amber-500/50 bg-amber-500/10 text-amber-500 text-[10px] font-bold tracking-widest uppercase inline-block">
                  ANÁLISE PARCIAL (FALLBACK)
                </div>
              )}
              {/* CONTROLES DE RISCO */}
              {riscos && (
                <div className="grid grid-cols-3 gap-3 border border-surface-border p-3.5 bg-surface-subtle">
                  <div>
                    <span className="text-[10px] text-outline font-bold uppercase block mb-1">Risco Político</span>
                    <span className={`px-2 py-0.5 font-bold border text-[9px] uppercase ${
                      riscos.politico === "Alto" ? "text-critical border-critical/30 bg-critical/5 animate-pulse" : "text-primary border-primary/20 bg-primary/5"
                    }`}>
                      {riscos.politico}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-outline font-bold uppercase block mb-1">Risco Jurídico</span>
                    <span className={`px-2 py-0.5 font-bold border text-[9px] uppercase ${
                      riscos.juridico === "Alto" ? "text-critical border-critical/30 bg-critical/5 animate-pulse" : "text-primary border-primary/20 bg-primary/5"
                    }`}>
                      {riscos.juridico}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-outline font-bold uppercase block mb-1">Risco Comunicacional</span>
                    <span className={`px-2 py-0.5 font-bold border text-[9px] uppercase ${
                      riscos.comunicacional === "Alto" ? "text-critical border-critical/30 bg-critical/5 animate-pulse" : "text-primary border-primary/20 bg-primary/5"
                    }`}>
                      {riscos.comunicacional}
                    </span>
                  </div>
                </div>
              )}

              {/* Alertas específicos de risco */}
              {riscos?.juridico === "Alto" && (
                <div className="p-3 border border-critical bg-critical/10 text-critical font-bold text-[10px] flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  <span>Este conteúdo exige validação jurídica antes de qualquer publicação.</span>
                </div>
              )}
              {riscos?.politico === "Alto" && (
                <div className="p-3 border border-warning bg-warning/15 text-warning font-bold text-[10px] flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>Este conteúdo pode gerar reação adversa. Revise tom, contexto e território antes de usar.</span>
                </div>
              )}

              {/* ROTEIRO VIDEO */}
              {activeResultTab === "video" && (
                <div className="space-y-4">
                  <div className="border border-primary bg-primary/5 p-4 space-y-2">
                    <div className="flex justify-between items-center border-b border-primary/20 pb-2">
                      <div>
                        <span className="text-[10px] text-primary font-bold uppercase tracking-wider block">ROTEIRO DE VÍDEO CURTO // {narrativaGerada.roteiro_video_curto.titulo}</span>
                        <span className="text-[9px] text-outline font-mono uppercase tracking-wider block mt-1">
                          TERRITÓRIO: {customBairro} ({classificacaoTerritorio}) | CANAL: REELS/TIKTOK
                        </span>
                      </div>
                      <button
                        onClick={() => handleCopiar(
                          `TÍTULO: ${narrativaGerada.roteiro_video_curto.titulo}\nHook: ${narrativaGerada.roteiro_video_curto.hook}\nDesenvolvimento: ${narrativaGerada.roteiro_video_curto.desenvolvimento}\nCTA: ${narrativaGerada.roteiro_video_curto.cta}`,
                          "video"
                        )}
                        className="text-primary hover:underline flex items-center gap-1 text-[10px] font-bold"
                      >
                        {copiadoIdx === "video" ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        {copiadoIdx === "video" ? "COPIADO" : "COPIAR ROTEIRO"}
                      </button>
                    </div>
                    <div className="space-y-3 pt-2 leading-relaxed text-on-surface font-sans">
                      <div>
                        <span className="text-primary font-bold text-[10px] block mb-0.5 font-mono">[0-3s] GANCHO (HOOK):</span>
                        <p className="bg-[#050505] p-2.5 border border-surface-border italic text-[11px]">"{narrativaGerada.roteiro_video_curto.hook}"</p>
                      </div>
                      <div>
                        <span className="text-primary font-bold text-[10px] block mb-0.5 font-mono">DESENVOLVIMENTO:</span>
                        <p className="bg-[#050505] p-2.5 border border-surface-border text-[11px] whitespace-pre-wrap">{narrativaGerada.roteiro_video_curto.desenvolvimento}</p>
                      </div>
                      <div>
                        <span className="text-primary font-bold text-[10px] block mb-0.5 font-mono">CHAMADA PARA AÇÃO (CTA):</span>
                        <p className="bg-[#050505] p-2.5 border border-primary/30 font-bold text-[11px]">"{narrativaGerada.roteiro_video_curto.cta}"</p>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TELEPROMPTER */}
              {activeResultTab === "tp" && (
                <div className="space-y-4">
                  <div className="border border-surface-border p-4 bg-surface-subtle space-y-2">
                    <div className="flex justify-between items-center border-b border-surface-border pb-2">
                      <span className="text-[10px] text-primary font-bold uppercase tracking-wider">TEXTO PARA TELEPROMPTER (PAUSAS COMINATIVAS)</span>
                      <button
                        onClick={() => handleCopiar(narrativaGerada.teleprompter, "tp")}
                        className="text-primary hover:underline flex items-center gap-1 text-[10px] font-bold"
                      >
                        {copiadoIdx === "tp" ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        {copiadoIdx === "tp" ? "COPIADO" : "COPIAR TEXTO"}
                      </button>
                    </div>
                    <p className="bg-[#050505] p-3 border border-surface-border text-[12px] leading-relaxed whitespace-pre-wrap font-sans text-on-surface">
                      {narrativaGerada.teleprompter}
                    </p>
                  </div>
                </div>
              )}

              {/* LEGENDA CURTA */}
              {activeResultTab === "legenda_curta" && (
                <div className="space-y-4">
                  <div className="border border-surface-border p-4 bg-surface-subtle space-y-2">
                    <div className="flex justify-between items-center border-b border-surface-border pb-2">
                      <span className="text-[10px] text-primary font-bold uppercase tracking-wider">LEGENDA CURTA (ATÉ 150 CARACTERES)</span>
                      <button
                        onClick={() => handleCopiar(narrativaGerada.legenda_curta, "legenda_curta")}
                        className="text-primary hover:underline flex items-center gap-1 text-[10px] font-bold"
                      >
                        {copiadoIdx === "legenda_curta" ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        {copiadoIdx === "legenda_curta" ? "COPIADO" : "COPIAR"}
                      </button>
                    </div>
                    <p className="bg-[#050505] p-3 border border-surface-border text-[11px] leading-relaxed font-sans italic text-on-surface">
                      "{narrativaGerada.legenda_curta}"
                    </p>
                  </div>
                </div>
              )}

              {/* LEGENDA LONGA */}
              {activeResultTab === "legenda_longa" && (
                <div className="space-y-4">
                  <div className="border border-surface-border p-4 bg-surface-subtle space-y-2">
                    <div className="flex justify-between items-center border-b border-surface-border pb-2">
                      <span className="text-[10px] text-primary font-bold uppercase tracking-wider">LEGENDA LONGA DE CAMPANHA (3 PARÁGRAFOS)</span>
                      <button
                        onClick={() => handleCopiar(narrativaGerada.legenda_longa, "legenda_longa")}
                        className="text-primary hover:underline flex items-center gap-1 text-[10px] font-bold"
                      >
                        {copiadoIdx === "legenda_longa" ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        {copiadoIdx === "legenda_longa" ? "COPIADO" : "COPIAR"}
                      </button>
                    </div>
                    <p className="bg-[#050505] p-3 border border-surface-border text-[11px] leading-relaxed font-sans whitespace-pre-wrap text-on-surface">
                      {narrativaGerada.legenda_longa}
                    </p>
                  </div>
                </div>
              )}

              {/* ANUNCIO TRÁFEGO */}
              {activeResultTab === "anuncio" && (
                <div className="space-y-4">
                  <div className="border border-surface-border p-4 bg-surface-subtle space-y-2">
                    <div className="flex justify-between items-center border-b border-surface-border pb-2">
                      <span className="text-[10px] text-primary font-bold uppercase tracking-wider">COPY PARA ANÚNCIO DE TRÁFEGO PAGO</span>
                      <button
                        onClick={() => handleCopiar(narrativaGerada.anuncio_trafego, "anuncio")}
                        className="text-primary hover:underline flex items-center gap-1 text-[10px] font-bold"
                      >
                        {copiadoIdx === "anuncio" ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        {copiadoIdx === "anuncio" ? "COPIADO" : "COPIAR"}
                      </button>
                    </div>
                    <p className="bg-[#050505] p-3 border border-surface-border text-[11px] leading-relaxed font-sans whitespace-pre-wrap text-on-surface">
                      {narrativaGerada.anuncio_trafego}
                    </p>
                  </div>
                </div>
              )}

              {/* DISCURSO COMICIO */}
              {activeResultTab === "discurso" && (
                <div className="space-y-4">
                  <div className="border border-surface-border p-4 bg-surface-subtle space-y-2">
                    <div className="flex justify-between items-center border-b border-surface-border pb-2">
                      <span className="text-[10px] text-primary font-bold uppercase tracking-wider">DISCURSO PARA COMÍCIO / RUA</span>
                      <button
                        onClick={() => handleCopiar(narrativaGerada.discurso_comicio, "discurso")}
                        className="text-primary hover:underline flex items-center gap-1 text-[10px] font-bold"
                      >
                        {copiadoIdx === "discurso" ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        {copiadoIdx === "discurso" ? "COPIADO" : "COPIAR"}
                      </button>
                    </div>
                    <p className="bg-[#050505] p-3 border border-surface-border text-[11px] leading-relaxed font-sans whitespace-pre-wrap text-on-surface">
                      {narrativaGerada.discurso_comicio}
                    </p>
                  </div>
                </div>
              )}

              {/* RESPOSTA CRISE */}
              {activeResultTab === "crise" && (
                <div className="space-y-4">
                  <div className="border border-surface-border p-4 bg-surface-subtle space-y-2">
                    <div className="flex justify-between items-center border-b border-surface-border pb-2">
                      <span className="text-[10px] text-primary font-bold uppercase tracking-wider">RESPOSTA RÁPIDA DE CRISE (TOM FIRME/DEFENSIVO)</span>
                      <button
                        onClick={() => handleCopiar(narrativaGerada.resposta_crise, "crise")}
                        className="text-primary hover:underline flex items-center gap-1 text-[10px] font-bold"
                      >
                        {copiadoIdx === "crise" ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        {copiadoIdx === "crise" ? "COPIADO" : "COPIAR"}
                      </button>
                    </div>
                    <p className="bg-[#050505] p-3 border border-surface-border text-[11px] leading-relaxed font-sans whitespace-pre-wrap text-on-surface">
                      {narrativaGerada.resposta_crise}
                    </p>
                  </div>
                </div>
              )}

              {/* IDEIA CRIATIVO */}
              {activeResultTab === "criativo" && (
                <div className="space-y-4">
                  <div className="border border-surface-border p-4 bg-surface-subtle space-y-2">
                    <div className="flex justify-between items-center border-b border-surface-border pb-2">
                      <span className="text-[10px] text-primary font-bold uppercase tracking-wider">DIRETRIZ VISUAL / IDEIA DE CRIATIVO</span>
                      <button
                        onClick={() => handleCopiar(narrativaGerada.ideia_criativo, "criativo")}
                        className="text-primary hover:underline flex items-center gap-1 text-[10px] font-bold"
                      >
                        {copiadoIdx === "criativo" ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        {copiadoIdx === "criativo" ? "COPIADO" : "COPIAR"}
                      </button>
                    </div>
                    <p className="bg-[#050505] p-3 border border-surface-border text-[11px] leading-relaxed font-sans whitespace-pre-wrap text-on-surface">
                      {narrativaGerada.ideia_criativo}
                    </p>
                  </div>
                </div>
              )}

              {/* CARROSSEL */}
              {activeResultTab === "carrossel" && (
                <div className="space-y-4">
                  <div className="flex justify-between items-center border-b border-surface-border pb-2">
                    <span className="text-[10px] text-primary font-bold uppercase tracking-wider">CARROSSEL (5 SLIDES)</span>
                    <button
                      onClick={() => handleCopiar(
                        `SLIDE 1: ${narrativaGerada.carrossel.slide1}\nSLIDE 2: ${narrativaGerada.carrossel.slide2}\nSLIDE 3: ${narrativaGerada.carrossel.slide3}\nSLIDE 4: ${narrativaGerada.carrossel.slide4}\nSLIDE 5: ${narrativaGerada.carrossel.slide5}`,
                        "carrossel"
                      )}
                      className="text-primary hover:underline flex items-center gap-1 text-[10px] font-bold"
                    >
                      {copiadoIdx === "carrossel" ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiadoIdx === "carrossel" ? "COPIADO" : "COPIAR DECK"}
                    </button>
                  </div>
                  <div className="grid grid-cols-5 gap-2">
                    {[
                      { num: 1, label: "CAPA / TÍTULO", val: narrativaGerada.carrossel.slide1 },
                      { num: 2, label: "PROBLEMA", val: narrativaGerada.carrossel.slide2 },
                      { num: 3, label: "IMPACTO", val: narrativaGerada.carrossel.slide3 },
                      { num: 4, label: "SOLUÇÃO", val: narrativaGerada.carrossel.slide4 },
                      { num: 5, label: "CHAMADA / CTA", val: narrativaGerada.carrossel.slide5 },
                    ].map((s) => (
                      <div key={s.num} className="bg-surface border border-surface-border p-2.5 flex flex-col justify-between min-h-[160px]">
                        <div>
                          <span className="text-[9px] font-bold text-primary block border-b border-surface-border pb-1 mb-1 font-mono">SLIDE {s.num}</span>
                          <span className="text-[8px] text-outline block mb-1 font-mono">{s.label}</span>
                          <p className="text-[10px] leading-relaxed text-on-surface line-clamp-6">{s.val}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* CTA GERAL */}
              {activeResultTab === "cta" && (
                <div className="space-y-4">
                  <div className="border border-surface-border p-4 bg-surface-subtle space-y-2">
                    <div className="flex justify-between items-center border-b border-surface-border pb-2">
                      <span className="text-[10px] text-primary font-bold uppercase tracking-wider">CHAMADA PARA AÇÃO ELEITORAL (CTA)</span>
                      <button
                        onClick={() => handleCopiar(narrativaGerada.cta_geral, "cta")}
                        className="text-primary hover:underline flex items-center gap-1 text-[10px] font-bold"
                      >
                        {copiadoIdx === "cta" ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        {copiadoIdx === "cta" ? "COPIADO" : "COPIAR"}
                      </button>
                    </div>
                    <p className="bg-[#050505] p-3 border border-surface-border text-[11px] leading-relaxed font-sans text-on-surface font-bold">
                      "{narrativaGerada.cta_geral}"
                    </p>
                  </div>
                </div>
              )}

              {/* INTEGRAÇÕES & AÇÕES */}
              <div className="flex justify-between items-center border-t border-surface-border pt-4 mt-2">
                <button
                  onClick={() => setIsSinalVerdeOpen(true)}
                  className="px-4 py-2 border border-primary text-primary hover:bg-primary hover:text-background transition-all font-bold flex items-center gap-2 uppercase text-[10px]"
                >
                  <FileCheck2 className="w-4 h-4" />
                  Enviar para Validação no Sinal Verde
                </button>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleSaveToLibrary(ultimoParecer)}
                    disabled={complianceSalvo}
                    className={`px-4 py-2 border font-bold flex items-center gap-2 uppercase text-[10px] ${
                      complianceSalvo
                        ? "border-outline text-outline bg-surface-low cursor-not-allowed"
                        : "border-primary text-primary hover:bg-primary hover:text-background transition-all"
                    }`}
                  >
                    <FolderPlus className="w-4 h-4" />
                    {complianceSalvo ? "Salvo na Biblioteca" : "Salvar na Biblioteca"}
                  </button>
                </div>
              </div>

              {/* Status da validação ativa */}
              {ultimoParecer && (
                <div className={`p-3 border mt-3 flex items-center justify-between ${
                  ultimoParecer.status_juridico === "Aprovado" ? "border-[#58FF3A] bg-[#58FF3A]/5 text-[#58FF3A]" : "border-[#FFB800] bg-[#FFB800]/5 text-[#FFB800]"
                }`}>
                  <div className="flex items-center gap-2">
                    {ultimoParecer.status_juridico === "Aprovado" ? <ShieldCheck className="w-4 h-4" /> : <ShieldAlert className="w-4 h-4" />}
                    <span className="font-bold text-[10px] uppercase">Compliance Sinal Verde: {ultimoParecer.status_juridico}</span>
                  </div>
                  <span className="text-[9px] italic">Parecer mockado gerado e anexado à biblioteca.</span>
                </div>
              )}
            </div>
          ) : (
            <div className="text-center space-y-3">
              <Megaphone className="w-12 h-12 text-surface-border mx-auto mb-2" />
              <p className="text-on-surface-variant text-sm font-bold">NENHUMA DIRETRIZ ESTRUTURADA</p>
              <p className="text-outline text-[11px] max-w-sm mx-auto">
                Selecione uma dor territorial detectada à esquerda e execute o motor IA para gerar as narrativas eleitorais de conversão.
              </p>
            </div>
          )}
        </div>

        {/* Footer de Telemetria */}
        <div className="h-8 border-t border-surface-border bg-[#0E0E0E] flex items-center px-4 justify-between text-[9px] text-outline font-mono">
          <span>SYNC: ESTÁVEL</span>
          <span className="text-primary">ALPHA_GEN_ENGINE_ACTIVE</span>
        </div>
      </div>

      {/* SINAL VERDE MODAL INTEGRADO */}
      <SinalVerdeModal
        isOpen={isSinalVerdeOpen}
        onClose={() => setIsSinalVerdeOpen(false)}
        conteudo={
          narrativaGerada
            ? activeResultTab === "video"
              ? narrativaGerada.roteiro_video_curto.desenvolvimento
              : activeResultTab === "tp"
              ? narrativaGerada.teleprompter
              : activeResultTab === "legenda_curta"
              ? narrativaGerada.legenda_curta
              : activeResultTab === "legenda_longa"
              ? narrativaGerada.legenda_longa
              : activeResultTab === "anuncio"
              ? narrativaGerada.anuncio_trafego
              : activeResultTab === "discurso"
              ? narrativaGerada.discurso_comicio
              : activeResultTab === "crise"
              ? narrativaGerada.resposta_crise
              : activeResultTab === "criativo"
              ? narrativaGerada.ideia_criativo
              : activeResultTab === "carrossel"
              ? narrativaGerada.carrossel.slide4
              : narrativaGerada.cta_geral
            : ""
        }
        tipo={activeResultTab}
        tema={customTema.split("]")[0]?.replace("[", "") || "CAMPANHA"}
        territorio={`${customBairro} (${classificacaoTerritorio})`}
        onSaveToLibrary={(result) => {
          setUltimoParecer(result);
          handleSaveToLibrary(result);
        }}
      />

    </div>
  );
}

export const Route = createFileRoute("/narrativas/")({
  component: NarrativasPage,
});
