import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect, useRef, useMemo } from "react";
import {
  AlertTriangle,
  ShieldAlert,
  ShieldCheck,
  BrainCircuit,
  Copy,
  Check,
  Zap,
  Scale,
  FolderPlus,
  FileCheck2
} from "lucide-react";
import { useCampanha } from "~/hooks/useCampanha";
import { useInteligencia, type NoticiaLocal } from "~/hooks/useInteligencia";
import { useCandidatoPerfil } from "~/hooks/useCandidatoPerfil";
import { supabase } from "~/lib/supabase";
import { invokeEdgeFunction } from "~/lib/edgeHelpers";
import { saveBibliotecaItem } from "~/lib/biblioteca";
import { SinalVerdeModal } from "~/components/ui/SinalVerdeModal";
import { DataQualityBadge } from "~/components/ui/DataQualityBadge";
import { DATA_SOURCES } from "~/lib/dataQuality";
import L from "leaflet";

interface AnaliseCrise {
  analise_risco: {
    impacto_eleitoral: string;
    impacto_regional: string;
    potencial_viralizacao: string;
    potencial_oposicao: string;
  };
  contraponto: {
    posicionamento_sugerido: string;
    resposta_oficial: string;
    narrativa_defesa: string;
  };
  plano_acao: {
    assessoria: string;
    redes_sociais: string;
    mobilizacao_local: string;
    imprensa: string;
    liderancas: string;
  };
  tempo_resposta: string;
  compliance: {
    analise_juridica: string;
    limites_tse: string;
    diretrizes_meta: string;
  };
  degradado?: boolean;
}

const PERFIL_FALLBACK = {
  arquetipo: "A REFORMADORA",
  temas_principais: [
    { sigla: "TECH", titulo: "ID DIGITAL", prioridade: "PRIORIDADE 01" },
    { sigla: "EDU", titulo: "ENSINO STEM", prioridade: "PRIORIDADE 02" },
    { sigla: "ECON", titulo: "INCENTIVOS TRIBUTÁRIOS", prioridade: "PRIORIDADE 03" },
  ],
  tom_comunicacao: "Aumentar menções diretas à responsabilidade nos distritos de Nível-2.",
  espectro_ideologico: "Pragmático-Visionário",
};

// Map component
function MiniLeafletMap({ noticias }: { noticias: NoticiaLocal[] }) {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);
  const markersRef = useRef<any[]>([]);

  useEffect(() => {
    if (!mapRef.current) return;
    if ((mapRef.current as any)._leaflet_id) return;

    delete (L.Icon.Default.prototype as any)._getIconUrl;

    const center: [number, number] = noticias.length > 0 && noticias[0].lat && noticias[0].lng
      ? [noticias[0].lat, noticias[0].lng]
      : [-22.92, -42.90];

    const map = L.map(mapRef.current, {
      center,
      zoom: 12,
      zoomControl: false,
      attributionControl: false,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
    }).addTo(map);

    mapInstanceRef.current = map;
    updateMarkers(map);

    const timer = setTimeout(() => {
      if (map) map.invalidateSize();
    }, 250);

    return () => {
      clearTimeout(timer);
      if (map) map.remove();
      mapInstanceRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!mapInstanceRef.current) return;
    updateMarkers(mapInstanceRef.current);
  }, [noticias]);

  function updateMarkers(map: any) {
    markersRef.current.forEach((m) => map.removeLayer(m));
    markersRef.current = [];

    noticias.forEach((n) => {
      if (!n.lat || !n.lng) return;

      const circle = L.circle([n.lat, n.lng], {
        radius: n.urgencia * 100 + 200,
        color: "#FF5C5C",
        fillColor: "#FF5C5C",
        fillOpacity: 0.15,
        weight: 1.5,
      }).addTo(map);

      const icon = L.divIcon({
        className: "custom-marker-crise",
        html: `<div style="
          width:12px;height:12px;background:#FF5C5C;
          border:2px solid #fff;border-radius:50%;
          box-shadow:0 0 8px rgba(255, 92, 92, 0.8);
          animation: pulseCrise 1.5s infinite;
        "></div>`,
        iconSize: [12, 12],
        iconAnchor: [6, 6],
      });

      const marker = L.marker([n.lat, n.lng], { icon }).addTo(map);
      marker.bindTooltip(
        `<div style="font-family:JetBrains Mono,monospace;font-size:10px;background:#0E0E0E;color:#FF5C5C;border:1px solid #FF5C5C;padding:4px 8px;">
          <b>${n.titulo.substring(0, 30)}...</b><br/>
          URGÊNCIA: ${n.urgencia}/10
        </div>`,
        { direction: "top", offset: [0, -6] }
      );

      markersRef.current.push(circle, marker);
    });

    if (noticias.length > 0 && map) {
      const valid = noticias.filter((n) => n.lat && n.lng);
      if (valid.length > 0) {
        map.setView([valid[0].lat, valid[0].lng], 12);
      }
    }
  }

  return (
    <div className="relative w-full h-full min-h-[200px] border border-surface-border bg-[#050505]">
      <style>{`
        @keyframes pulseCrise {
          0% { transform: scale(1); opacity: 1; }
          50% { transform: scale(1.3); opacity: 0.5; }
          100% { transform: scale(1); opacity: 1; }
        }
      `}</style>
      <div ref={mapRef} className="absolute inset-0 z-0" />
    </div>
  );
}

function SalaDeCrisePage() {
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
      let dna_politico = {};
      let dna_profissional = {};
      let dna_eleitoral = {};

      if (perfilDb.temas_secundarios) {
        if (typeof perfilDb.temas_secundarios === 'object' && !Array.isArray(perfilDb.temas_secundarios)) {
          const ts = perfilDb.temas_secundarios as any;
          dna_politico = ts.dna_politico || {};
          dna_profissional = ts.dna_profissional || {};
          dna_eleitoral = ts.dna_eleitoral || {};
        }
      }

      return {
        arquetipo: perfilDb.arquetipo ?? PERFIL_FALLBACK.arquetipo,
        temas_principais: (perfilDb.temas_principais as any[]) ?? PERFIL_FALLBACK.temas_principais,
        tom_comunicacao: perfilDb.tom_comunicacao ?? PERFIL_FALLBACK.tom_comunicacao,
        espectro_ideologico: perfilDb.espectro_ideologico ?? PERFIL_FALLBACK.espectro_ideologico,
        dna_politico,
        dna_profissional,
        dna_eleitoral
      };
    }
    return PERFIL_FALLBACK;
  }, [perfilDb]);

  const [selectedNoticiaId, setSelectedNoticiaId] = useState<string | null>(null);
  const [analisando, setAnalisando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [analise, setAnalise] = useState<AnaliseCrise | null>(null);
  const [copiado, setCopiado] = useState(false);
  
  // Toms permitidos
  const [tomSelecionado, setTomSelecionado] = useState<"Firme/Defensivo" | "Técnico" | "Conciliador" | "Institucional" | "Empático">("Firme/Defensivo");
  
  // Sinal Verde / Biblioteca
  const [isSinalVerdeOpen, setIsSinalVerdeOpen] = useState(false);
  const [bibliotecaSalvo, setBibliotecaSalvo] = useState(false);
  const [ultimoParecer, setUltimoParecer] = useState<any>(null);
  const [incluidoRelatorio, setIncluidoRelatorio] = useState(false);

  // Filtra notícias com sentimento negativo (crises)
  const noticiasNegativas = useMemo(() => {
    return noticias.filter((n) => n.sentimento === "negativo").sort((a, b) => b.urgencia - a.urgencia);
  }, [noticias]);

  const maxUrgencia = useMemo(() => {
    if (noticiasNegativas.length === 0) return 0;
    return noticiasNegativas[0].urgencia;
  }, [noticiasNegativas]);

  const selectedNoticia = useMemo(() => {
    return noticiasNegativas.find((n) => n.id === selectedNoticiaId) ?? null;
  }, [noticiasNegativas, selectedNoticiaId]);

  // Status global de crise
  const statusGlobal = useMemo(() => {
    if (maxUrgencia >= 9) return { label: "CRÍTICO", style: "bg-critical/10 text-critical border-critical glow-red" };
    if (maxUrgencia >= 7) return { label: "ALTO", style: "bg-warning/10 text-warning border-warning" };
    if (maxUrgencia >= 4) return { label: "MÉDIO", style: "bg-primary/10 text-primary border-primary" };
    return { label: "ESTÁVEL", style: "bg-surface-subtle text-on-surface border-surface-border" };
  }, [maxUrgencia]);

  const getClassification = (urg: number) => {
    if (urg >= 9) return { label: "CRÍTICA", color: "text-critical bg-critical/10 border-critical/30" };
    if (urg >= 7) return { label: "ALTA", color: "text-critical/80 bg-critical/5 border-critical/20" };
    if (urg >= 4) return { label: "MÉDIA", color: "text-warning bg-warning/10 border-warning/30" };
    return { label: "BAIXA", color: "text-primary bg-primary/10 border-primary/20" };
  };

  const handleCopiarResposta = (txt: string) => {
    navigator.clipboard.writeText(txt);
    setCopiado(true);
    setTimeout(() => setCopiado(false), 2000);
  };

  const handleAnalisarCrise = async () => {
    if (!campanha?.id || !selectedNoticia) return;

    setAnalisando(true);
    setErro(null);
    setAnalise(null);
    setBibliotecaSalvo(false);
    setUltimoParecer(null);

    const payload = {
      campanha_id: campanha.id,
      noticia_titulo: selectedNoticia.titulo,
      noticia_resumo: selectedNoticia.resumo,
      noticia_fonte: selectedNoticia.fonte,
      noticia_bairro: selectedNoticia.bairro ?? "Geral",
      noticia_municipio: campanha?.nm_municipio ?? "Maricá",
      noticia_tema: selectedNoticia.tema,
      noticia_urgencia: selectedNoticia.urgencia,
      candidato_dna: {
        ...candidatoDna,
        tom_comunicacao: tomSelecionado // Sobrescreve tom
      },
    };

    const { data, error } = await invokeEdgeFunction<AnaliseCrise>("analisar-crise", {
      body: payload,
    });

    if (error) {
      console.error(error);
      setErro(error.message || "Erro na análise da crise.");
    } else if (!data) {
      setErro("O motor não retornou análise válida - tente novamente.");
    } else {
      setAnalise(data);
    }
    
    setAnalisando(false);
  };

  const handleSaveBiblioteca = (complianceResult?: any) => {
    if (!campanha?.id || !analise || !selectedNoticia) return;

    const fullContent = `POSICIONAMENTO: ${analise.contraponto.posicionamento_sugerido}\n\nRESPOSTA OFICIAL: ${analise.contraponto.resposta_oficial}\n\nNARRATIVA DEFESA: ${analise.contraponto.narrativa_defesa}`;
    
    const parsedStatus = complianceResult?.status_juridico || "Sem validação";

    saveBibliotecaItem(campanha.id, {
      titulo: `Contenção de Crise - ${selectedNoticia.titulo.substring(0, 30)}...`,
      conteudo: fullContent,
      tipo: "Crise",
      tema: selectedNoticia.tema,
      territorio: selectedNoticia.bairro || "Geral",
      data: new Date().toISOString(),
      status: parsedStatus === "Aprovado" ? "Aprovado" : parsedStatus === "Atenção" ? "Atenção" : parsedStatus === "Risco" ? "Risco" : "Rascunho",
      risco: selectedNoticia.urgencia >= 7 ? "Alto" : selectedNoticia.urgencia >= 4 ? "Médio" : "Baixo",
      origem: "Radar de Crise",
      tags: [tomSelecionado, "Contenção", campanha.sg_uf || "RJ"],
      status_juridico: parsedStatus,
      resultado_mockado: complianceResult?.resultado_mockado,
      autor: "Assessoria Jurídica / Marketing"
    });

    setBibliotecaSalvo(true);
  };

  const loading = loadingCampanha || loadingNoticias || loadingPerfil;

  if (loading) {
    return (
      <div className="h-[calc(100vh-80px)] bg-[#050505] flex flex-col items-center justify-center border border-surface-border">
        <div className="p-8 border border-primary/30 flex flex-col items-center max-w-sm w-full bg-[#0E0E0E]" style={{ boxShadow: "0 0 20px rgba(88, 255, 58, 0.15)" }}>
          <div className="w-12 h-12 border-2 border-primary border-t-transparent animate-spin mb-4" />
          <span className="text-label-caps text-primary tracking-widest text-sm animate-pulse">SINCRONIZANDO ANÁLISES...</span>
          <span className="text-data-sm text-on-surface-variant opacity-60 mt-2 font-mono">CARREGANDO CONTROLE</span>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-12 gap-6 h-[calc(100vh-6rem)] overflow-hidden font-mono text-xs">
      
      {/* ── PAINEL ESQUERDO: ALERTAS & TIMELINE (5 colunas) ── */}
      <div className="col-span-12 lg:col-span-5 border border-surface-border bg-[#0E0E0E] flex flex-col justify-between overflow-y-auto">
        <div>
          <div className="p-4 border-b border-surface-border bg-surface-low flex justify-between items-center flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-critical animate-pulse" />
              <span className="text-label-caps text-critical font-bold">MONITORAMENTO DE ALERTAS CRÍTICOS</span>
            </div>
            <div className="flex items-center gap-2">
              <DataQualityBadge sources={[DATA_SOURCES.midiaLocal]} />
              {noticiasNegativas.length > 0 && (
                <span className={`px-2 py-0.5 border text-[10px] font-bold ${statusGlobal.style}`}>
                  RISCO {statusGlobal.label}
                </span>
              )}
            </div>
          </div>

          <div className="p-4 space-y-3">
            {noticiasNegativas.length === 0 ? (
              <div className="p-6 text-center border border-dashed border-surface-border text-outline">
                NENHUM INCIDENTE OU ALERTA NEGATIVO ATIVO NO TERRITÓRIO.
              </div>
            ) : (
              noticiasNegativas.map((item) => {
                const isSelected = selectedNoticiaId === item.id;
                const classif = getClassification(item.urgencia);
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setSelectedNoticiaId(item.id);
                      setAnalise(null);
                      setErro(null);
                      setBibliotecaSalvo(false);
                      setUltimoParecer(null);
                    }}
                    className={`w-full text-left p-3.5 border transition-all flex flex-col justify-between ${
                      isSelected
                        ? "border-critical bg-critical/5 shadow-[0_0_10px_rgba(255,92,92,0.1)]"
                        : "border-surface-border bg-surface-low hover:border-critical/40"
                    }`}
                    style={{ borderLeftColor: "#FF5C5C", borderLeftWidth: 3 }}
                  >
                    <div>
                      <div className="flex justify-between items-start gap-2 mb-2">
                        <span className="text-[9px] font-bold text-outline uppercase font-mono">
                          {item.fonte} · {item.bairro || "Geral"}
                        </span>
                        <span className={`text-[8px] font-bold px-1.5 py-0.5 border font-mono ${classif.color}`}>
                          {classif.label} ({item.urgencia}/10)
                        </span>
                      </div>
                      <p className="text-[12px] font-bold text-on-surface leading-tight mb-2">
                        {item.titulo}
                      </p>
                      <p className="text-[11px] text-on-surface-variant line-clamp-2 leading-relaxed">
                        {item.resumo}
                      </p>
                    </div>
                    <span className="text-[9px] text-outline mt-3 block text-right font-mono">
                      DETECTADO EM: {item.dataPublicacao}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Linha do Tempo de Risco Operacional */}
        <div className="p-4 border-t border-surface-border bg-surface-low">
          <span className="text-label-caps text-outline text-[10px] block mb-3 font-bold">LOG DE AÇÕES DE CONTENÇÃO</span>
          <div className="space-y-3">
            <div className="flex gap-3 items-start relative pb-3 before:content-[''] before:absolute before:left-[5px] before:top-4 before:bottom-0 before:w-px before:bg-surface-border">
              <div className="w-2.5 h-2.5 rounded-full bg-critical shrink-0 z-10 mt-1" />
              <div className="flex-1">
                <span className="font-mono text-[9px] text-outline">UPLINK ATIVO</span>
                <p className="text-[11px] text-on-surface font-semibold">Monitoramento de deepfakes e desinformações regionais.</p>
              </div>
            </div>
            <div className="flex gap-3 items-start">
              <div className="w-2.5 h-2.5 rounded-full bg-primary shrink-0 z-10 mt-1" />
              <div className="flex-1">
                <span className="font-mono text-[9px] text-outline">SISTEMA OK</span>
                <p className="text-[11px] text-on-surface-variant">Inteligência territorial sincronizada com o banco da campanha.</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── PAINEL DIREITO: MAPA & IA RESPONSE COCKPIT (7 colunas) ── */}
      <div className="col-span-12 lg:col-span-7 border border-surface-border bg-[#0E0E0E] flex flex-col justify-between overflow-y-auto">
        <div className="p-4 border-b border-surface-border bg-surface-low flex justify-between items-center">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-primary" />
            <span className="text-label-caps text-on-surface font-bold">CENTRAL DE DEFESA E COMPLIANCE</span>
          </div>
          <span className="text-[9px] px-1.5 py-0.5 bg-primary/10 border border-primary/20 text-primary">IA_UPLINK</span>
        </div>

        <div className="p-6 flex-1 flex flex-col justify-between space-y-6">
          {/* Mini Mapa Tático de Riscos */}
          {noticiasNegativas.length > 0 && (
            <div className="space-y-1.5">
              <span className="text-[10px] text-outline uppercase font-bold tracking-wider block">MAPA TÁTICO DE RISCOS (ZONAS AFETADAS)</span>
              <div className="h-44">
                <MiniLeafletMap noticias={noticiasNegativas} />
              </div>
            </div>
          )}

          {/* Seletor de Tom da Resposta */}
          {selectedNoticia && !analise && (
            <div className="bg-surface-subtle p-4 border border-surface-border space-y-2">
              <label className="text-[10px] text-outline uppercase font-bold tracking-wider block">Escolher Tom da Resposta</label>
              <select
                value={tomSelecionado}
                onChange={(e) => setTomSelecionado(e.target.value as any)}
                className="w-full bg-[#050505] border border-surface-border p-2 text-on-surface font-mono outline-none focus:border-primary text-xs"
              >
                <option value="Firme/Defensivo">Firme/Defensivo</option>
                <option value="Técnico">Técnico</option>
                <option value="Conciliador">Conciliador</option>
                <option value="Institucional">Institucional</option>
                <option value="Empático">Empático</option>
              </select>
            </div>
          )}

          {/* Seção IA de Resposta */}
          <div className="flex-1 flex flex-col justify-center">
            {analisando ? (
              <div className="flex flex-col items-center justify-center gap-4 py-8">
                <div className="w-10 h-10 border-2 border-critical border-t-transparent animate-spin" />
                <span className="text-label-caps text-critical tracking-widest animate-pulse font-bold">ANALISANDO CONTENÇÃO DE CRISES...</span>
                <span className="text-outline text-[10px]">REVISANDO REGRAS TSE & DIRETRIZES DE PROPAGANDA...</span>
              </div>
            ) : analise ? (
              <div className="space-y-5">
                {analise.degradado && (
                  <div className="p-2 border border-amber-500/50 bg-amber-500/10 text-amber-500 text-[10px] font-bold tracking-widest uppercase inline-block">
                    ANÁLISE PARCIAL (FALLBACK)
                  </div>
                )}
                {/* Cabeçalho do Alerta Analisado */}
                <div className="border border-critical bg-critical/5 p-4 space-y-3">
                  <div className="flex justify-between items-start border-b border-critical/20 pb-2">
                    <span className="text-[10px] text-critical font-bold uppercase tracking-widest flex items-center gap-1.5">
                      <Zap className="w-4 h-4" /> PLANO DE CONTRAPONTO IMEDIATO ({tomSelecionado.toUpperCase()})
                    </span>
                    <span className="text-[9px] px-2 py-0.5 bg-critical/20 text-critical border border-critical/40 font-bold uppercase font-mono">
                      TEMPO: {analise.tempo_resposta}
                    </span>
                  </div>

                  <div className="space-y-3">
                    <div>
                      <span className="text-critical font-bold block mb-0.5">POSICIONAMENTO SUGERIDO:</span>
                      <p className="text-[11px] text-on-surface leading-relaxed italic">"{analise.contraponto.posicionamento_sugerido}"</p>
                    </div>
                    
                    <div className="bg-[#050505] p-3 border border-surface-border space-y-2">
                      <div className="flex justify-between items-center">
                        <span className="text-primary font-bold text-[10px] font-mono">RESPOSTA OFICIAL DA ASSESSORIA:</span>
                        <button
                          onClick={() => handleCopiarResposta(analise.contraponto.resposta_oficial)}
                          className="text-primary hover:underline flex items-center gap-1 text-[9px] font-bold"
                        >
                          {copiado ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                          {copiado ? "COPIADO" : "COPIAR RESPOSTA"}
                        </button>
                      </div>
                      <p className="text-[11px] text-on-surface whitespace-pre-wrap select-all font-sans leading-relaxed">
                        {analise.contraponto.resposta_oficial}
                      </p>
                    </div>

                    <div>
                      <span className="text-critical font-bold block mb-0.5">NARRATIVA DE DEFESA:</span>
                      <p className="text-[11px] text-on-surface-variant leading-relaxed">"{analise.contraponto.narrativa_defesa}"</p>
                    </div>
                  </div>
                </div>

                {/* Grid 2 colunas: Análise de Risco & Plano de Ação */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="border border-surface-border p-3.5 space-y-2 bg-[#0E0E0E]">
                    <span className="text-[9px] text-primary font-bold font-mono tracking-widest block uppercase border-b border-surface-border pb-1 mb-2">
                      1. AVALIAÇÃO DE IMPACTO
                    </span>
                    <div className="space-y-2 text-[10px] leading-relaxed">
                      <div>
                        <span className="text-outline block font-bold">Eleitoral:</span>
                        <p className="text-on-surface">{analise.analise_risco.impacto_eleitoral}</p>
                      </div>
                      <div>
                        <span className="text-outline block font-bold">Regional:</span>
                        <p className="text-on-surface">{analise.analise_risco.impacto_regional}</p>
                      </div>
                      <div>
                        <span className="text-outline block font-bold">Viralização:</span>
                        <p className="text-on-surface">{analise.analise_risco.potencial_viralizacao}</p>
                      </div>
                      <div>
                        <span className="text-outline block font-bold">Oposição:</span>
                        <p className="text-on-surface">{analise.analise_risco.potencial_oposicao}</p>
                      </div>
                    </div>
                  </div>

                  <div className="border border-surface-border p-3.5 space-y-2 bg-[#0E0E0E]">
                    <span className="text-[9px] text-primary font-bold font-mono tracking-widest block uppercase border-b border-surface-border pb-1 mb-2">
                      2. MATRIZ DE RESPOSTA RÁPIDA
                    </span>
                    <div className="space-y-2 text-[10px] leading-relaxed">
                      <div>
                        <span className="text-outline block font-bold">Redes Sociais:</span>
                        <p className="text-on-surface">{analise.plano_acao.redes_sociais}</p>
                      </div>
                      <div>
                        <span className="text-outline block font-bold">Assessoria:</span>
                        <p className="text-on-surface">{analise.plano_acao.assessoria}</p>
                      </div>
                      <div>
                        <span className="text-outline block font-bold">Mobilização local:</span>
                        <p className="text-on-surface">{analise.plano_acao.mobilizacao_local}</p>
                      </div>
                      <div>
                        <span className="text-outline block font-bold">Lideranças (WhatsApp):</span>
                        <p className="text-on-surface">{analise.plano_acao.liderancas}</p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Compliance TSE e Meta */}
                <div className="border border-primary/20 bg-primary/5 p-4 space-y-2.5">
                  <span className="text-[10px] text-primary font-bold uppercase tracking-wider flex items-center gap-1.5">
                    <Scale className="w-4 h-4" /> PARECER DE COMPLIANCE & LEGISLAÇÃO ELEITORAL
                  </span>
                  <div className="grid grid-cols-3 gap-3 text-[10px] leading-relaxed">
                    <div className="bg-[#050505] p-2.5 border border-surface-border">
                      <span className="text-outline block font-bold mb-1">CUMPRIMENTO TSE:</span>
                      <p className="text-on-surface">{analise.compliance.limites_tse}</p>
                    </div>
                    <div className="bg-[#050505] p-2.5 border border-surface-border">
                      <span className="text-outline block font-bold mb-1">REGULAMENTO META:</span>
                      <p className="text-on-surface">{analise.compliance.diretrizes_meta}</p>
                    </div>
                    <div className="bg-[#050505] p-2.5 border border-surface-border">
                      <span className="text-outline block font-bold mb-1">LEGAL / DIREITO RESPOSTA:</span>
                      <p className="text-on-surface">{analise.compliance.analise_juridica}</p>
                    </div>
                  </div>
                </div>

                {/* Integração Compliance / Biblioteca */}
                <div className="flex justify-between items-center border-t border-surface-border pt-4 mt-2 flex-wrap gap-2">
                  <div className="flex gap-2 flex-wrap">
                    <button
                      onClick={() => setIsSinalVerdeOpen(true)}
                      className="px-4 py-2 border border-primary text-primary hover:bg-primary hover:text-background transition-all font-bold flex items-center gap-2 uppercase text-[10px]"
                    >
                      <FileCheck2 className="w-4 h-4" />
                      Validar Resposta no Sinal Verde
                    </button>
                    <button
                      onClick={() => {
                        setIncluidoRelatorio(true);
                        setTimeout(() => setIncluidoRelatorio(false), 3000);
                      }}
                      className={`px-4 py-2 border font-bold flex items-center gap-2 uppercase text-[10px] ${
                        incluidoRelatorio
                          ? "border-[#58FF3A] text-[#58FF3A] bg-[#58FF3A]/10"
                          : "border-primary text-primary hover:bg-primary hover:text-background transition-all"
                      }`}
                    >
                      <Zap className="w-4 h-4" />
                      {incluidoRelatorio ? "Incluído no Relatório" : "Incluir no Relatório Executivo"}
                    </button>
                  </div>
                  <button
                    onClick={() => handleSaveBiblioteca(ultimoParecer)}
                    disabled={bibliotecaSalvo}
                    className={`px-4 py-2 border font-bold flex items-center gap-2 uppercase text-[10px] ${
                      bibliotecaSalvo
                        ? "border-outline text-outline bg-surface-low cursor-not-allowed"
                        : "border-primary text-primary hover:bg-primary hover:text-background transition-all"
                    }`}
                  >
                    <FolderPlus className="w-4 h-4" />
                    {bibliotecaSalvo ? "Salvo na Biblioteca" : "Salvar Resposta na Biblioteca"}
                  </button>
                </div>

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
            ) : selectedNoticia ? (
              <div className="text-center space-y-4">
                <div className="border border-critical bg-critical/5 p-4 inline-block border-dashed">
                  <span className="text-critical font-bold font-mono text-xs uppercase tracking-wider block">ALERTA SELECIONADO</span>
                  <p className="text-on-surface mt-1 text-[11px] font-bold max-w-md">"{selectedNoticia.titulo}"</p>
                </div>
                <div>
                  <button
                    onClick={handleAnalisarCrise}
                    className="border border-critical text-critical px-6 py-2.5 text-label-caps tracking-widest hover:bg-critical hover:text-on-secondary transition-all font-bold"
                    style={{ boxShadow: "0 0 12px rgba(255, 92, 92, 0.2)" }}
                  >
                    EXECUTAR MOTOR DE ANÁLISE DE CRISE & COMPLIANCE
                  </button>
                </div>
              </div>
            ) : (
              <div className="text-center space-y-3">
                <AlertTriangle className="w-12 h-12 text-surface-border mx-auto mb-2" />
                <p className="text-on-surface-variant text-sm font-bold">CENTRAL DE DEFESA OCUPADA</p>
                <p className="text-outline text-[11px] max-w-sm mx-auto">
                  Selecione um alerta de risco negativo listado à esquerda para acionar os protocolos militares de contenção e compliance da IA.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Footer de Telemetria */}
        <div className="h-8 border-t border-surface-border bg-[#0E0E0E] flex items-center px-4 justify-between text-[9px] text-outline font-mono">
          <span>COMPLIANCE ENGINE: ATIVO</span>
          <span className="text-critical">CRISIS_ROOM_STANDBY</span>
        </div>
      </div>

      <SinalVerdeModal
        isOpen={isSinalVerdeOpen}
        onClose={() => setIsSinalVerdeOpen(false)}
        conteudo={analise ? analise.contraponto.resposta_oficial : ""}
        tipo="Crise"
        tema={selectedNoticia?.tema || "POLÍTICA"}
        territorio={selectedNoticia?.bairro || "Geral"}
        onSaveToLibrary={(result) => {
          setUltimoParecer(result);
          handleSaveBiblioteca(result);
        }}
      />

    </div>
  );
}

export const Route = createFileRoute("/crise/")({
  component: SalaDeCrisePage,
});
