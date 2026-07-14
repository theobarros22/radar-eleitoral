import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect, useRef, useMemo } from "react";
import {
  Search,
  Layers,
  ChevronRight,
  Users,
  TrendingUp,
  AlertTriangle,
  Crosshair,
  Eye,
  EyeOff,
  Newspaper,
  ExternalLink,
} from "lucide-react";
import { TEMAS, TEMAS_LIST, SENTIMENTO_CORES, getTema, type TemaTerritorial } from "~/lib/temas";
import { useCampanha } from "~/hooks/useCampanha";
import { useLocaisVotacao, type LocalVotacaoEnriquecido } from "~/hooks/useLocaisVotacao";
import { useInteligencia, type NoticiaLocal } from "~/hooks/useInteligencia";
import { usePois, type POI } from "~/hooks/usePois";
import { supabase } from "~/lib/supabase";
import L from "~/lib/leaflet-global";
// NÃƒO importar "leaflet.markercluster" estaticamente: o plugin espera o global
// `L` no momento em que seu mÃ³dulo Ã© avaliado. Como o routeTree importa as rotas
// de forma estÃ¡tica, esse import rodaria no startup (antes de qualquer coisa
// definir window.L) e quebraria o app INTEIRO com "L is not defined". Carregamos
// o plugin dinamicamente abaixo, jÃ¡ com globalThis.L definido por leaflet-global.
import { DataQualityBadge } from "~/components/ui/DataQualityBadge";
import { DATA_SOURCES } from "~/lib/dataQuality";
import { FeedNoticias } from "~/components/radar/FeedNoticias";
import { useEspectro, type IdeologiaZona } from "~/hooks/useEspectro";
import { useScoreSnapshots } from "~/hooks/useScoreSnapshots";
import { LeafletMap, type ViewMode } from "~/components/mapa/LeafletMap";
import { LocalPanel } from "~/components/mapa/LocalPanel";
import { NoticiaPanel } from "~/components/mapa/NoticiaPanel";
import { ZonaPanel } from "~/components/mapa/ZonaPanel";

type Classificacao = "OURO" | "PRATA" | "BRONZE" | "OBSERVAR";
type CamadaKey = "ioc" | "iat" | "risco" | "score";


const CAMADAS: { key: CamadaKey; label: string; cor: string }[] = [
  { key: "ioc", label: "Oportunidade (IOC)", cor: "#58FF3A" },
  { key: "iat", label: "Afinidade (IAT)", cor: "#3A9BFF" },
  { key: "risco", label: "Risco", cor: "#FF5C5C" },
  { key: "score", label: "Score Total", cor: "#FFB800" },
];

const CLASS_COLORS: Record<Classificacao, string> = {
  OURO: "#58FF3A",
  PRATA: "#A0A0A0",
  BRONZE: "#FFB800",
  OBSERVAR: "#FF5C5C",
};

function scoreColor(v: number): string {
  if (v >= 75) return "#58FF3A";
  if (v >= 50) return "#FFB800";
  if (v >= 25) return "#FF8C00";
  return "#FF5C5C";
}

function ideologiaCor(idx: number | null): string {
  if (idx === null) return "#555555";
  const clamped = Math.max(-5, Math.min(5, idx));
  if (clamped < -3) return "#FF3A3A"; // extrema esquerda
  if (clamped < -1) return "#FF7070"; // esquerda
  if (clamped < 0)  return "#FFB0B0"; // centro-esquerda
  if (clamped === 0) return "#BD40FA"; // centro puro
  if (clamped < 1)  return "#B0C4FF"; // centro-direita
  if (clamped < 3)  return "#5C8AFF"; // direita
  return "#1A40FF";                    // extrema direita
}

function ideologiaLabel(idx: number | null): string {
  if (idx === null) return "Sem dados";
  const clamped = Math.max(-5, Math.min(5, idx));
  if (clamped < -3) return "Extrema Esquerda";
  if (clamped < -1) return "Esquerda";
  if (clamped < -0.5) return "Centro-Esquerda";
  if (clamped <= 0.5) return "Centro";
  if (clamped <= 1.5) return "Centro-Direita";
  if (clamped <= 3) return "Direita";
  return "Extrema Direita";
}
// â”€â”€ Main Page â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
function MapaPage() {
  const { campanha, loading: loadingCampanha } = useCampanha();
  const { locais, loading: loadingLocais } = useLocaisVotacao(campanha?.id ?? null, campanha?.sg_uf ?? null);
  const { snapshots, loading: loadingSnapshots } = useScoreSnapshots(campanha?.id ?? null);
  const [varrendo, setVarrendo] = useState(false);
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const { noticias, loading: loadingNoticias } = useInteligencia(campanha?.id ?? null, campanha?.sg_uf ?? null, refreshTrigger);
  const { pois, error: poisError } = usePois(campanha?.sg_uf ?? null, campanha?.nm_municipio ?? null);

  const [selectedLocalId, setSelectedLocalId] = useState<string | number | null>(null);
  const [selectedNoticiaId, setSelectedNoticiaId] = useState<string | null>(null);
  const [selectedSnapshotId, setSelectedSnapshotId] = useState<string | null>(null);
  const [camadaAtiva, setCamadaAtiva] = useState<any>("ioc");
  const [showHeatmap, setShowHeatmap] = useState(true);
  const [showControls, setShowControls] = useState(true);
  const [viewMode, setViewMode] = useState<ViewMode | "scores_v1">("ambos" as any);
  const [rightSidebarView, setRightSidebarView] = useState<"dores" | "feed">("dores");
  const [searchQuery, setSearchQuery] = useState("");
  const [temasAtivos, setTemasAtivos] = useState<Set<TemaTerritorial>>(
    new Set(TEMAS_LIST.map((t) => t.key))
  );

  const { zonas, municipio: ideologiaMun } = useEspectro(campanha?.sg_uf ?? null, campanha?.nm_municipio ?? null);

  const [socialLayers, setSocialLayers] = useState({
    ist: true,
    conteudo: false,
    engajamento: false,
    eventos: false,
    crises: false,
    influenciadores: false,
    campanha: false,
  });

  const [poiCategories, setPoiCategories] = useState<Record<string, boolean>>({
    igreja: false,
    escola: false,
    mercado: false,
    saude: false,
  });
  const isSP = campanha?.sg_uf === "SP";
  const cidadeBase = campanha?.nm_municipio?.trim() || null;
  const centerCoords = useMemo<[number, number]>(() => {
    if (!cidadeBase) {
      return isSP ? [-23.5505, -46.6333] : [-22.9194, -42.8183];
    }
    const lower = cidadeBase.toLowerCase();
    if (lower.includes("campinas")) return [-22.9064, -47.0616];
    if (lower.includes("indaiatuba")) return [-23.0888, -47.2223];
    if (lower.includes("niter")) return [-22.8858, -43.1153];
    if (lower.includes("maric")) return [-22.9194, -42.8183];
    return isSP ? [-23.0902, -47.2181] : [-22.8858, -43.1153];
  }, [cidadeBase, isSP]);

  // Estados para o Modal de EstratÃ©gia por IA do TerritÃ³rio
  const [selectedLocalForEstrategia, setSelectedLocalForEstrategia] = useState<any | null>(null);
  const [iaEstrategia, setIaEstrategia] = useState<any | null>(null);
  const [iaEstrategiaLoading, setIaEstrategiaLoading] = useState(false);
  const [iaEstrategiaError, setIaEstrategiaError] = useState<string | null>(null);

  const handleGerarEstrategia = async (local: any) => {
    setSelectedLocalForEstrategia(local);
    setIaEstrategiaLoading(true);
    setIaEstrategia(null);
    setIaEstrategiaError(null);

    try {
      const noticiaBase = noticiasProximas[0];
      if (!noticiaBase) {
        throw new Error("Nao ha noticia territorial real proxima a este local.");
      }
      // 1. Chamar a Edge Function gerar-narrativa via cliente Supabase (sem expor a chave de API no frontend)
      const { data: edgeData, error: edgeError } = await supabase.functions.invoke("gerar-narrativa", {
        body: {
          campanha_id: campanha?.id || "",
          bairro: local.bairro,
          dor: noticiaBase.titulo
        }
      });

      if (edgeError) throw edgeError;

      // 2. Mapear o retorno da Edge Function para a estrutura que a tela espera
      if (!edgeData) throw new Error("A funcao gerar-narrativa retornou resposta vazia.");
      const mapped = {
        narrativa_chave: edgeData?.roteiro_video_curto?.hook || edgeData?.roteiro_video_curto || "Nao retornado",
        agenda_rua: edgeData?.discurso_comicio || "Nao retornado",
        segmentacao_digital: edgeData?.anuncio_trafego || "Nao retornado",
        discurso_comercio: edgeData?.roteiro_video_curto?.cta || "Nao retornado",
        mitigacao_risco: edgeData?.resposta_crise || "Nao retornado"
      };

      setIaEstrategia(mapped);
    } catch (err: any) {
      setIaEstrategia(null);
      setIaEstrategiaError(`Falha ao gerar estrategia real: ${err?.message ?? "servico indisponivel"}`);
    } finally {
      setIaEstrategiaLoading(false);
    }
  };

  const selectedLocal = useMemo(() => locais.find((l) => l.id === selectedLocalId) ?? null, [locais, selectedLocalId]);
  const selectedNoticia = useMemo(() => noticias.find((n) => n.id === selectedNoticiaId) ?? null, [noticias, selectedNoticiaId]);

  // NotÃ­cias prÃ³ximas ao local selecionado (raio ~2km aprox)
  const noticiasProximas = useMemo(() => {
    if (!selectedLocal) return [];
    return noticias.filter((n) => {
      const dist = Math.sqrt(Math.pow(n.lat - selectedLocal.lat, 2) + Math.pow(n.lng - selectedLocal.lng, 2));
      return dist < 0.025; // ~2.5km
    }).sort((a, b) => b.urgencia - a.urgencia);
  }, [selectedLocal, noticias]);

  const filteredLocais = useMemo(() => {
    if (!searchQuery) return locais;
    const q = searchQuery.toLowerCase();
    return locais.filter((l) => l.nome.toLowerCase().includes(q) || l.bairro.toLowerCase().includes(q));
  }, [searchQuery, locais]);

  function toggleTema(tema: TemaTerritorial) {
    setTemasAtivos((prev) => {
      const next = new Set(prev);
      if (next.has(tema)) next.delete(tema);
      else next.add(tema);
      return next;
    });
  }

  function handleSelectLocal(id: string | number) {
    setSelectedLocalId(id);
    setSelectedNoticiaId(null);
  }

  function handleSelectNoticia(id: string) {
    setSelectedNoticiaId(id);
    setSelectedLocalId(null);
  }

  async function executarVarredura() {
    if (!campanha?.id) return;
    setVarrendo(true);
    try {
      const { data, error } = await supabase.functions.invoke("varrer-noticias", {
        body: { campanha_id: campanha.id },
      });
      if (!error) {
        setRefreshTrigger((prev) => prev + 1);
      } else {
        console.error("Erro na varredura:", error);
      }
    } catch (err) {
      console.error("Erro chamando varrer-noticias:", err);
    } finally {
      setVarrendo(false);
    }
  }

  // Stats
  const temaCount = useMemo(() => {
    const counts: Partial<Record<TemaTerritorial, number>> = {};
    noticias.forEach((n) => { counts[n.tema] = (counts[n.tema] ?? 0) + 1; });
    return counts;
  }, [noticias]);

  const negativas = noticias.filter((n) => n.sentimento === "negativo").length;

  if (loadingCampanha || loadingLocais || loadingNoticias || loadingSnapshots) {
    return (
      <div className="h-[calc(100vh-80px)] bg-[#050505] flex flex-col items-center justify-center border border-surface-border">
        <div className="p-8 border border-primary/30 flex flex-col items-center max-w-sm w-full bg-[#0E0E0E]" style={{ boxShadow: "0 0 20px rgba(88, 255, 58, 0.15)" }}>
          <div className="w-12 h-12 border-2 border-primary border-t-transparent animate-spin mb-4" />
          <span className="text-label-caps text-primary tracking-widest text-sm animate-pulse">CARREGANDO COMANDO...</span>
          <span className="text-data-sm text-on-surface-variant opacity-60 mt-2 font-mono">SINCRONIZANDO COM O SUPABASE</span>
        </div>
      </div>
    );
  }

  return (
    <div className="h-[calc(100vh-80px)] flex">
      <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
      <link rel="stylesheet" href="https://unpkg.com/leaflet.markercluster@1.5.3/dist/MarkerCluster.css" />
      <link rel="stylesheet" href="https://unpkg.com/leaflet.markercluster@1.5.3/dist/MarkerCluster.Default.css" />
      <style>{`
        .leaflet-tooltip-custom{background:transparent!important;border:none!important;box-shadow:none!important;padding:0!important;}
        .leaflet-tooltip-custom::before{display:none!important;}
        .custom-marker{background:transparent!important;border:none!important;}
      `}</style>

      {/* â”€â”€ Map â”€â”€ */}
      <div className="flex-1 relative">
        <LeafletMap
          locais={filteredLocais}
          noticias={noticias}
          selectedLocal={selectedLocalId}
          selectedNoticia={selectedNoticiaId}
          onSelectLocal={handleSelectLocal}
          onSelectNoticia={handleSelectNoticia}
          camadaAtiva={camadaAtiva}
          showHeatmap={showHeatmap}
          viewMode={viewMode}
          temasAtivos={temasAtivos}
          socialLayers={socialLayers}
          centerCoords={centerCoords}
          isSP={isSP}
          campanha={campanha}
          zonas={zonas}
          pois={pois}
          poiCategories={poiCategories}
        />

        {/* HUD Top Bar & Search */}
        <div className="absolute top-4 left-4 right-4 bg-[#0E0E0E]/90 border border-surface-border px-4 py-2 flex flex-col md:flex-row md:items-center justify-between gap-4 z-[1000]" style={{ backdropFilter: "blur(8px)" }}>
          <div className="flex flex-wrap items-center gap-6">
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 bg-primary animate-pulse" style={{ boxShadow: "0 0 6px rgba(88,255,58,0.5)" }} />
              <span className="text-label-caps text-primary" style={{ fontSize: "10px" }}>MAPA TÃTICO</span>
            </div>
            <span className="text-data-sm text-on-surface-variant">
              LOCAIS: <span className="text-on-surface font-bold">{locais.length}</span>
            </span>
            <span className="text-data-sm text-on-surface-variant">
              ALERTAS: <span className="text-[#FF5C5C] font-bold">{negativas}</span>
            </span>

            {/* View mode toggle */}
            <div className="flex border border-surface-border">
              {(["scores", "scores_v1", "noticias", "espectro", "ambos"] as any[]).map((m) => (
                <button
                  key={m}
                  onClick={() => setViewMode(m)}
                  className={`px-2 py-0.5 text-[10px] font-mono tracking-wider transition-colors ${
                    viewMode === m ? "bg-primary text-[#050505] font-bold" : "text-on-surface-variant hover:text-on-surface"
                  }`}
                >
                  {m === "scores" ? "MOTOR V0" : m === "scores_v1" ? "MOTOR V1" : m === "noticias" ? "DORES" : m === "espectro" ? "ESPECTRO" : "AMBOS"}
                </button>
              ))}
            </div>

            {/* Ideologia Badge */}
            {ideologiaMun && (
              <div className="flex items-center gap-2 border border-surface-border px-3 py-1 bg-[#050505]">
                <div className="w-2 h-2 rounded-full" style={{ background: ideologiaCor(ideologiaMun.indice) }} />
                <span className="text-[10px] font-mono text-on-surface">
                  {ideologiaMun.nm_municipio} Ã© <span className="font-bold" style={{ color: ideologiaCor(ideologiaMun.indice) }}>
                    {ideologiaMun.classificacao}
                  </span>
                  <span className="text-on-surface-variant ml-1">
                    (Ã­ndice {ideologiaMun.indice > 0 ? "+" : ""}{ideologiaMun.indice.toFixed(2)})
                  </span>
                </span>
              </div>
            )}

            {/* Executar Varredura button */}
            <button
              onClick={executarVarredura}
              disabled={varrendo}
              className="border border-primary text-primary px-3 py-1 text-[10px] font-mono tracking-widest hover:bg-primary hover:text-[#050505] transition-all disabled:opacity-50"
              style={{ boxShadow: "0 0 8px rgba(88, 255, 58, 0.15)" }}
            >
              {varrendo ? "VARRENDO..." : "EXECUTAR VARREDURA"}
            </button>
          </div>

          {/* Search bar inside the bar */}
          <div className="bg-[#050505] border border-surface-border flex items-center gap-2 px-3 py-1.5 w-full md:w-72">
            <Search className="w-4 h-4 text-on-surface-variant shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar local, bairro..."
              className="bg-transparent text-sm text-on-surface placeholder:text-on-surface-variant/50 outline-none flex-1 font-mono"
            />
          </div>
        </div>

        {/* Controls Left */}
        <div className="absolute top-16 left-4 z-[1000]">
          <button
            onClick={() => setShowControls(!showControls)}
            className="bg-[#0E0E0E]/90 border border-surface-border p-2 hover:border-primary transition-colors mb-2"
            style={{ backdropFilter: "blur(8px)" }}
          >
            <Layers className="w-4 h-4 text-on-surface-variant" />
          </button>

          {showControls && (
            <div className="bg-[#0E0E0E]/90 border border-surface-border p-3 w-56" style={{ backdropFilter: "blur(8px)" }}>
              {/* Score layers */}
              {(viewMode === "scores" || viewMode === "scores_v1" || viewMode === "ambos") && (
                <>
                  <p className="text-label-caps text-on-surface-variant mb-2" style={{ fontSize: "9px" }}>CAMADA DE SCORE</p>
                  {CAMADAS.map((c) => (
                    <button
                      key={c.key}
                      onClick={() => setCamadaAtiva(c.key)}
                      className={`flex items-center gap-2 text-xs w-full text-left px-2 py-1.5 transition-colors ${
                        camadaAtiva === c.key ? "text-on-surface bg-surface-high" : "text-on-surface-variant hover:text-on-surface"
                      }`}
                    >
                      <div className="w-2.5 h-2.5" style={{ background: c.cor }} />
                      {c.label}
                    </button>
                  ))}
                  <div className="border-t border-surface-border my-2" />
                </>
              )}

              {/* Tema filters */}
              {(viewMode === "noticias" || viewMode === "ambos") && (
                <>
                  <p className="text-label-caps text-on-surface-variant mb-2" style={{ fontSize: "9px" }}>FILTRAR TEMAS</p>
                  <div className="space-y-1 max-h-48 overflow-y-auto">
                    {TEMAS_LIST.map((t) => (
                      <button
                        key={t.key}
                        onClick={() => toggleTema(t.key)}
                        className={`flex items-center gap-2 text-xs w-full text-left px-2 py-1 transition-colors ${
                          temasAtivos.has(t.key) ? "text-on-surface" : "text-on-surface-variant/40"
                        }`}
                      >
                        <div className="w-2.5 h-2.5 rotate-45 shrink-0" style={{
                          background: temasAtivos.has(t.key) ? t.cor : "#333",
                          boxShadow: temasAtivos.has(t.key) ? `0 0 4px ${t.corGlow}` : "none",
                        }} />
                        <span className="truncate">{t.label}</span>
                        {temaCount[t.key] && (
                          <span className="ml-auto text-[10px] font-mono" style={{ color: t.cor }}>{temaCount[t.key]}</span>
                        )}
                      </button>
                    ))}
                  </div>
                  <div className="border-t border-surface-border my-2" />
                </>
              )}

              {/* Heatmap toggle */}
              <button
                onClick={() => setShowHeatmap(!showHeatmap)}
                className="flex items-center gap-2 text-xs text-on-surface-variant hover:text-on-surface w-full px-2 py-1 mb-2"
              >
                {showHeatmap ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                Heatmap {showHeatmap ? "ON" : "OFF"}
              </button>

              <div className="border-t border-surface-border my-2" />
              <p className="text-label-caps text-on-surface-variant mb-2" style={{ fontSize: "9px" }}>CALOR SOCIAL (TERRITÃ“RIO DIGITAL)</p>
              <div className="space-y-1.5">
                {[
                  { key: "ist", label: "ðŸ”¥ INTEL. SOCIAL (IST)", color: "#FF5C5C" },
                  { key: "conteudo", label: "ðŸŸ¢ CONTEÃšDO", color: "#58FF3A" },
                  { key: "engajamento", label: "ðŸ”µ ENGAJAMENTO", color: "#3A9BFF" },
                  { key: "eventos", label: "ðŸŸ¡ EVENTOS", color: "#FFB800" },
                  { key: "crises", label: "ðŸ”´ CRISES", color: "#FF5C5C" },
                  { key: "influenciadores", label: "ðŸŸ£ INFLUENCE", color: "#BD40FA" },
                  { key: "campanha", label: "âšª CAMPANHA", color: "#FFFFFF" },
                ].map((sl) => (
                  <label key={sl.key} className="flex items-center gap-2 text-xs text-on-surface-variant hover:text-on-surface cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={(socialLayers as any)[sl.key]}
                      onChange={(e) => setSocialLayers((prev) => ({ ...prev, [sl.key]: e.target.checked }))}
                      className="accent-primary"
                    />
                    <span style={{ color: (socialLayers as any)[sl.key] ? sl.color : "inherit" }}>{sl.label}</span>
                  </label>
                ))}
              </div>

              <div className="border-t border-surface-border my-2" />
              <p className="text-label-caps text-on-surface-variant mb-2" style={{ fontSize: "9px" }}>PONTOS DE INTERESSE (POI)</p>
              {poisError ? (
                <div className="bg-critical/10 border border-critical/30 p-2 mt-1">
                  <p className="text-[9px] text-critical font-mono leading-relaxed">
                    {poisError}
                  </p>
                </div>
              ) : (
                <div className="space-y-1.5">
                  {[
                    { key: "igreja", label: "✝️ Igrejas/Templos" },
                    { key: "escola", label: "📚 Escolas" },
                    { key: "mercado", label: "🛒 Mercados" },
                    { key: "saude", label: "🏥 Saúde/Postos" },
                  ].map((poi) => (
                    <label key={poi.key} className="flex items-center gap-2 text-xs text-on-surface-variant hover:text-on-surface cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={poiCategories[poi.key]}
                        onChange={(e) => setPoiCategories((prev) => ({ ...prev, [poi.key]: e.target.checked }))}
                        className="accent-primary"
                      />
                      <span style={{ color: poiCategories[poi.key] ? "#FFFFFF" : "inherit" }}>{poi.label}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Search has been merged into the HUD Top Bar above to prevent layout overlapping */}

        {/* Legend */}
        <div className="absolute bottom-4 left-4 bg-[#0E0E0E]/90 border border-surface-border px-3 py-2 z-[1000] flex items-center gap-4"
          style={{ backdropFilter: "blur(8px)" }}>
          <div className="flex items-center gap-1.5">
            <div className="w-2.5 h-2.5 bg-on-surface-variant" />
            <span className="text-[10px] text-on-surface-variant">Local de votaÃ§Ã£o</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-2.5 h-2.5 rotate-45 bg-on-surface-variant" />
            <span className="text-[10px] text-on-surface-variant">Dor/notÃ­cia local</span>
          </div>
        </div>
      </div>

      {/* â”€â”€ Right Sidebar â”€â”€ */}
      {rightSidebarView === "feed" ? (
        <div className="relative">
          <FeedNoticias sg_uf={campanha?.sg_uf ?? "PR"} />
          <button
            onClick={() => setRightSidebarView("dores")}
            className="absolute top-4 right-4 text-[9px] border border-surface-border px-2 py-1 text-on-surface-variant hover:text-primary hover:border-primary transition-colors font-mono"
          >
            VOLTAR PARA DORES
          </button>
        </div>
      ) : (
        <div className="w-[360px] bg-[#0E0E0E] border-l border-surface-border overflow-y-auto p-4">
          <div className="flex items-center justify-between mb-4">
            <div className="flex gap-4 items-center">
              <p className="text-label-caps text-on-surface-variant" style={{ fontSize: "10px" }}>
                {selectedLocal ? "DETALHES DO LOCAL" : selectedNoticia ? "INTELIGÃŠNCIA LOCAL" : selectedSnapshotId ? "INTELIGÃŠNCIA DA ZONA" : "RADAR DE DORES"}
              </p>
              {!selectedLocal && !selectedNoticia && !selectedSnapshotId && (
                <button
                  onClick={() => setRightSidebarView("feed")}
                  className="text-[9px] border border-primary/40 text-primary px-2 py-0.5 hover:bg-primary/10 transition-colors font-mono"
                >
                  VER FEED RECENTE
                </button>
              )}
            </div>
          {(selectedLocal || selectedNoticia) && (
            <button
              onClick={() => { setSelectedLocalId(null); setSelectedNoticiaId(null); }}
              className="text-data-sm text-on-surface-variant hover:text-primary transition-colors"
            >
              VOLTAR Ã—
            </button>
          )}
        </div>

        {selectedLocal ? (
          <LocalPanel
            local={selectedLocal}
            noticiasProximas={noticiasProximas}
            onSelectNoticia={handleSelectNoticia}
            onGerarEstrategia={handleGerarEstrategia}
          />
        ) : selectedNoticia ? (
          <NoticiaPanel noticia={selectedNoticia} />
        ) : (
          <div className="space-y-3">
            <DataQualityBadge sources={[DATA_SOURCES.tse, DATA_SOURCES.ibge, DATA_SOURCES.midiaLocal]} />
            <p className="text-sm text-on-surface-variant mt-2">
              {noticias.length} alertas em {new Set(noticias.map((n) => n.bairro)).size} bairros
            </p>

            {/* Resumo por tema */}
            <div className="grid grid-cols-2 gap-2">
              {TEMAS_LIST.filter((t) => temaCount[t.key]).map((t) => (
                <div key={t.key} className="p-2 border border-surface-border" style={{ borderLeftColor: t.cor, borderLeftWidth: 3 }}>
                  <p className="text-[10px] font-mono" style={{ color: t.cor }}>{t.label.toUpperCase()}</p>
                  <p className="text-lg font-bold text-on-surface font-mono">{temaCount[t.key]}</p>
                </div>
              ))}
            </div>

            {/* InteligÃªncia Social Territorial (IST) Widget */}
            <div className="border border-primary/20 bg-surface-subtle p-3 space-y-2">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-primary" />
                <span className="text-[10px] text-primary uppercase font-mono font-bold tracking-widest">RANKING DE BAIRROS POR ISC (IST)</span>
              </div>
              <p className="text-[10px] text-on-surface-variant leading-relaxed">
                Ranking de insatisfaÃ§Ã£o comunitÃ¡ria calculada (Ãndice Social ComunitÃ¡rio - ISC). Bairros com maior score exigem atenÃ§Ã£o urgente.
              </p>
              <div className="space-y-1.5">
                {(cidadeBase?.toLowerCase().includes("niter")
                  ? [
                      { rank: 1, bairro: "Fonseca", isc: 89, cor: "#FF5C5C", obs: "PavimentaÃ§Ã£o & IluminaÃ§Ã£o" },
                      { rank: 2, bairro: "Centro", isc: 81, cor: "#FF5C5C", obs: "PopulaÃ§Ã£o de Rua & Roubos" },
                      { rank: 3, bairro: "IcaraÃ­", isc: 72, cor: "#FFB800", obs: "TrÃ¢nsito & SeguranÃ§a" },
                      { rank: 4, bairro: "Santa Rosa", isc: 68, cor: "#FFB800", obs: "Vagas em Creches" },
                      { rank: 5, bairro: "Pendotiba", isc: 62, cor: "#58FF3A", obs: "Transporte Coletivo" },
                    ]
                  : cidadeBase?.toLowerCase().includes("maric") || !isSP
                  ? [
                      { rank: 1, bairro: "ItaipuaÃ§u", isc: 85, cor: "#FF5C5C", obs: "Ãgua & Transporte" },
                      { rank: 2, bairro: "InoÃ£", isc: 78, cor: "#FFB800", obs: "Saneamento & Buracos" },
                      { rank: 3, bairro: "Ponta Negra", isc: 70, cor: "#FFB800", obs: "Policiamento & Lixo" },
                      { rank: 4, bairro: "Centro", isc: 65, cor: "#FFB800", obs: "TrÃ¢nsito & SaÃºde" },
                    ]
                  : [
                      { rank: 1, bairro: "Jardim Morada do Sol", isc: 92, cor: "#FF5C5C", obs: "Falta de MÃ©dicos" },
                      { rank: 2, bairro: "Centro", isc: 75, cor: "#FFB800", obs: "Roubos & Vagas" },
                    ]
                ).map((b) => (
                  <div key={b.bairro} className="flex justify-between items-center bg-[#050505] p-2 border border-surface-border text-[11px] font-mono">
                    <span className="text-on-surface">
                      {b.rank}. {b.bairro} <span className="opacity-40 text-[9px]">({b.obs})</span>
                    </span>
                    <span style={{ color: b.cor }} className="font-bold">ISC: {b.isc}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Oportunidades de Visibilidade Widget */}
            <div className="border border-primary/20 bg-surface-subtle p-3 space-y-2">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-primary" />
                <span className="text-[10px] text-primary uppercase font-mono font-bold tracking-widest">OPORTUNIDADES DE VISIBILIDADE</span>
              </div>
              <div className="space-y-2">
                {noticias
                  .filter((n) => n.sentimento === "negativo" || n.sentimento === "positivo")
                  .slice(0, 3)
                  .map((op, idx) => (
                    <div key={idx} className="bg-[#050505] p-2 border border-surface-border space-y-1">
                      <div className="flex justify-between items-center text-[9px] font-mono">
                        <span className="text-primary font-bold">{op.titulo}</span>
                        <span className="opacity-50 px-1 border border-surface-border">{getTema(op.tema).label}</span>
                      </div>
                      <p className="text-[10px] text-on-surface-variant leading-relaxed">
                        {op.resumo || `Sinal real em ${op.bairro || "geral"} com fonte ${op.fonte}.`}
                      </p>
                    </div>
                  ))}
                {noticias.filter((n) => n.sentimento === "negativo" || n.sentimento === "positivo").length === 0 && (
                  <div className="bg-[#050505] p-2 border border-dashed border-surface-border text-[10px] text-outline">
                    Nenhuma oportunidade de visibilidade derivada de noticia real neste momento.
                  </div>
                )}
              </div>
            </div>

            <div className="border-t border-surface-border pt-3">
              <p className="text-label-caps text-on-surface-variant mb-2" style={{ fontSize: "10px" }}>ÃšLTIMOS ALERTAS</p>
            </div>

            {[...noticias].sort((a, b) => b.urgencia - a.urgencia).map((n) => {
              const tema = getTema(n.tema);
              return (
                <button
                  key={n.id}
                  onClick={() => handleSelectNoticia(n.id)}
                  className="w-full text-left p-3 border border-surface-border hover:border-opacity-60 transition-all group"
                  style={{ borderLeftColor: tema.cor, borderLeftWidth: 3 }}
                >
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-[9px] font-bold tracking-wider px-1.5 py-0.5"
                      style={{ background: tema.corBg, color: tema.cor }}>{tema.label.toUpperCase()}</span>
                    <span className="text-[10px] font-mono" style={{ color: SENTIMENTO_CORES[n.sentimento] }}>
                      {n.sentimento === "negativo" ? "â–¼" : n.sentimento === "positivo" ? "â–²" : "â—"}
                    </span>
                    <span className="text-[10px] text-on-surface-variant ml-auto font-mono">URG {n.urgencia}</span>
                  </div>
                  <p className="text-sm text-on-surface group-hover:text-primary transition-colors line-clamp-2">{n.titulo}</p>
                  <p className="text-[11px] text-on-surface-variant mt-1">{n.bairro} Â· {n.fonte} Â· {n.dataPublicacao}</p>
                </button>
              );
            })}
          </div>
        )}
      </div>
      )}

      {/* Modal de EstratÃ©gia por IA do TerritÃ³rio */}
      {selectedLocalForEstrategia && (
        <div className="fixed inset-0 z-[2000] flex items-center justify-center bg-[#050505]/80 backdrop-blur-sm p-4 font-mono">
          <div className="border border-primary bg-[#0E0E0E] max-w-2xl w-full max-h-[85vh] flex flex-col justify-between" style={{ boxShadow: "0 0 30px rgba(88, 255, 58, 0.2)" }}>
            
            {/* Modal Header */}
            <div className="p-4 border-b border-surface-border bg-surface-low flex justify-between items-center">
              <span className="text-label-caps text-primary font-bold text-xs uppercase tracking-wider">
                [UPLINK IA] PLANO ESTRATÃ‰GICO TERRITORIAL
              </span>
              <button 
                onClick={() => { setSelectedLocalForEstrategia(null); setIaEstrategia(null); }}
                className="text-on-surface hover:text-primary transition-colors text-sm font-bold"
              >
                FECHAR Ã—
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 overflow-y-auto flex-1 space-y-4 text-xs">
              <div className="border-l-2 border-primary bg-primary/5 p-3 mb-2">
                <span className="text-[10px] text-primary font-bold uppercase tracking-wider block mb-1">
                  LOCAL // {selectedLocalForEstrategia.nome}
                </span>
                <p className="text-[12px] text-on-surface font-bold">{selectedLocalForEstrategia.bairro}</p>
              </div>

              {iaEstrategiaLoading && (
                <div className="flex flex-col items-center justify-center py-12 gap-3">
                  <div className="w-8 h-8 border-2 border-primary border-t-transparent animate-spin" />
                  <span className="text-label-caps text-primary tracking-widest text-xs animate-pulse">MAPEANDO ESTRATÃ‰GIA LOCAL...</span>
                  <span className="text-outline text-[10px]">CRUZANDO DADOS SOCIOECONÃ”MICOS E COORDENADAS TÃTICAS...</span>
                </div>
              )}

              {iaEstrategiaError && (
                <div className="p-4 border border-critical bg-critical/10 text-critical text-center font-bold">
                  {iaEstrategiaError}
                </div>
              )}

              {iaEstrategia && (
                <div className="space-y-4">
                  {[
                    { title: "NARRATIVA CHAVE", content: iaEstrategia.narrativa_chave },
                    { title: "AGENDA DE RUA", content: iaEstrategia.agenda_rua },
                    { title: "SEGMENTAÃ‡ÃƒO DIGITAL", content: iaEstrategia.segmentacao_digital },
                    { title: "DISCURSO COMÃ‰RCIO", content: iaEstrategia.discurso_comercio },
                    { title: "MITIGAÃ‡ÃƒO DE RISCO", content: iaEstrategia.mitigacao_risco }
                  ].map((field) => (
                    <div key={field.title} className="p-3 bg-surface border border-surface-border space-y-1">
                      <span className="text-[9px] text-primary font-bold tracking-widest uppercase">{field.title}</span>
                      <p className="text-[11px] leading-relaxed text-on-surface whitespace-pre-line">{field.content}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Modal Footer */}
            {iaEstrategia && (
              <div className="p-4 border-t border-surface-border bg-surface-low flex gap-3 justify-end">
                <button
                  onClick={() => { setSelectedLocalForEstrategia(null); setIaEstrategia(null); }}
                  className="px-4 py-2 border border-surface-border text-on-surface hover:bg-surface-high transition-all uppercase text-xs font-bold"
                >
                  Fechar
                </button>
                <button
                  onClick={() => {
                    const saved = localStorage.getItem("radar_decisoes");
                    const current = saved ? JSON.parse(saved) : [];
                    const now = new Date();
                    const hora = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
                    const idNum = Math.floor(1000 + Math.random() * 9000);
                    const nova = {
                      id: `#${idNum}`,
                      titulo: `EstratÃ©gia Local: ${selectedLocalForEstrategia.bairro}`,
                      desc: `Aprovado plano IA para local: "${selectedLocalForEstrategia.nome}". Foco em: ${iaEstrategia.narrativa_chave.substring(0, 80)}...`,
                      autor: "DIRETOR IA",
                      hora,
                    };
                    localStorage.setItem("radar_decisoes", JSON.stringify([nova, ...current]));
                    setSelectedLocalForEstrategia(null);
                    setIaEstrategia(null);
                  }}
                  className="px-4 py-2 border border-primary text-primary hover:bg-primary hover:text-background transition-all uppercase text-xs font-bold"
                >
                  Aprovar & Registrar Movimento
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export const Route = createFileRoute("/mapa/")({
  component: MapaPage,
});
