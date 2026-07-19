import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect, useRef } from "react";
import { Layers, Newspaper, Map as MapIcon, BarChart2, RefreshCw } from "lucide-react";
import { supabase } from "~/lib/supabase";
import { useCampanha } from "~/hooks/useCampanha";
import { FeedNoticias } from "~/components/radar/FeedNoticias";
import { EspectroLegenda } from "~/components/radar/EspectroZona";
import L from "leaflet";

// ── Tipos ─────────────────────────────────────────────────────
// Colunas REAIS da vw_indice_ideologico_municipio (conferido no banco 18/07):
// sg_uf, cd_municipio, indice, classificacao, total_votos
interface MunicipioEspectroRaw {
  sg_uf: string;
  cd_municipio: number;
  cargo_grupo: "local" | "estadual_federal";
  indice: number | null;
  classificacao?: string | null;
  total_votos: number;
}

// M-072 (19/07): a view agora traz 2 linhas por município (uma por bloco
// de eleição) em vez de misturar tudo numa média só. "local" = Prefeito +
// Vereador (poder municipal); "estadual_federal" = Presidente + Governador
// + Senador + Dep.Federal + Dep.Estadual. A divergência entre os dois É a
// informação estratégica (ex.: cidade governada pela esquerda localmente
// mas que votou direita pra presidente/governador) — pedido explícito do
// Theo, não é ruído a esconder.
type CargoGrupo = "local" | "estadual_federal";

interface CentroideRaw {
  sg_uf: string;
  cd_municipio: number;
  nm_municipio: string | null;
  latitude: number | null;
  longitude: number | null;
}

interface MunicipioEspectro {
  cd_municipio: number;
  nm_municipio: string;
  indice_ideologico: number | null;
  total_votos: number;
  classificacao: string | null;
  lat: number | null;
  lng: number | null;
}

interface ZonaEspectro {
  sg_uf: string;
  cd_municipio: number;
  nr_zona: number;
  indice_ideologico: number | null;
  total_votos: number;
}

// ── Cores ideológicas ─────────────────────────────────────────
function ideologiaCor(idx: number | null, alpha = 0.35): string {
  if (idx === null) return `rgba(80,80,80,${alpha})`;
  const c = Math.max(-5, Math.min(5, idx));
  if (c < -3) return `rgba(255,58,58,${alpha})`;
  if (c < -1) return `rgba(255,112,112,${alpha})`;
  if (c < -0.5) return `rgba(255,176,176,${alpha})`;
  if (c <= 0.5) return `rgba(189,64,250,${alpha})`;
  if (c <= 1.5) return `rgba(176,196,255,${alpha})`;
  if (c <= 3)   return `rgba(92,138,255,${alpha})`;
  return `rgba(26,64,255,${alpha})`;
}

function ideologiaLabel(idx: number | null): string {
  if (idx === null) return "Sem dados";
  const c = Math.max(-5, Math.min(5, idx));
  if (c < -3)    return "Extrema Esquerda";
  if (c < -1)    return "Esquerda";
  if (c < -0.5)  return "Centro-Esquerda";
  if (c <= 0.5)  return "Centro";
  if (c <= 1.5)  return "Centro-Direita";
  if (c <= 3)    return "Direita";
  return "Extrema Direita";
}

// Centroides agora vêm do banco (vw_municipio_centroide, M-070) — média
// lat/lon dos locais de votação geocodados. Nenhum dicionário hardcoded:
// funciona pra qualquer UF carregada (RJ, PR, SP...).

// ── Mapa Leaflet ──────────────────────────────────────────────
function EspectroMap({
  municipios,
  loading,
}: {
  municipios: MunicipioEspectro[];
  loading: boolean;
}) {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);
  const layersRef = useRef<any[]>([]);

  useEffect(() => {
    if (!mapRef.current) return;
    if ((mapRef.current as any)._leaflet_id) return;

    delete (L.Icon.Default.prototype as any)._getIconUrl;

    const map = L.map(mapRef.current, {
      center: [-22.5, -43.3],
      zoom: 7,
      zoomControl: true,
      attributionControl: false,
    });

    // Uma única camada OSM evita o fundo cinza quando uma das camadas Carto falha.
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "© OpenStreetMap contributors",
    }).addTo(map);

    L.control.attribution({ position: "bottomleft", prefix: false })
      .addAttribution('© <a href="https://carto.com">CARTO</a> · <a href="https://www.openstreetmap.org">OSM</a>')
      .addTo(map);

    mapInstanceRef.current = map;

    const timer = setTimeout(() => map.invalidateSize(), 300);
    return () => {
      clearTimeout(timer);
      map.remove();
      mapInstanceRef.current = null;
    };
  }, []);

  // Renderizar círculos ideológicos
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || municipios.length === 0) return;

    layersRef.current.forEach((l) => { try { map.removeLayer(l); } catch {} });
    layersRef.current = [];

    const bounds: [number, number][] = [];

    municipios.forEach((m) => {
      if (m.lat == null || m.lng == null) return;
      const coords: [number, number] = [m.lat, m.lng];
      bounds.push(coords);

      const cor = ideologiaCor(m.indice_ideologico, 0.5);
      const corBorder = ideologiaCor(m.indice_ideologico, 0.9);
      const label = ideologiaLabel(m.indice_ideologico);
      const idx = m.indice_ideologico !== null ? m.indice_ideologico.toFixed(2) : "N/D";
      const raio = Math.min(Math.max(Math.sqrt(m.total_votos) * 5, 3000), 25000);

      const circle = L.circle(coords, {
        radius: raio,
        color: corBorder,
        fillColor: cor,
        fillOpacity: 0.6,
        weight: 1.5,
        interactive: true,
      }).addTo(map);

      // Rótulo SEMPRE visível (não precisa passar o mouse) — nome do
      // município + espectro colorido, pra bater o olho no mapa e já
      // saber onde é esquerda/centro/direita (pedido explícito do Theo).
      circle.bindTooltip(
        `<div style="font-family:JetBrains Mono,monospace;font-size:10px;line-height:1.3;background:#0A0A0Ae6;color:${corBorder};border:1px solid ${corBorder};padding:2px 6px;border-radius:2px;white-space:nowrap;font-weight:bold;">
          ${m.nm_municipio}
        </div>`,
        {
          permanent: true,
          direction: "center",
          className: "leaflet-tooltip-custom leaflet-tooltip-label",
          offset: [0, 0],
        }
      );

      // Detalhe completo (índice, votos, classe) — clique ou hover no círculo
      circle.bindPopup(
        `<div style="font-family:JetBrains Mono,monospace;font-size:11px;background:#0A0A0A;color:#E8E8E3;border:1px solid ${corBorder};padding:8px 12px;min-width:180px;">
          <div style="color:${corBorder};font-weight:bold;font-size:13px;margin-bottom:6px;">${m.nm_municipio}</div>
          <div style="display:flex;justify-content:space-between;margin-bottom:3px;">
            <span style="opacity:0.5;font-size:10px;">ESPECTRO</span>
            <span style="color:${corBorder};font-weight:bold;font-size:11px;">${label}</span>
          </div>
          <div style="display:flex;justify-content:space-between;margin-bottom:3px;">
            <span style="opacity:0.5;font-size:10px;">ÍNDICE</span>
            <span style="font-weight:bold;">${idx}</span>
          </div>
          <div style="display:flex;justify-content:space-between;margin-bottom:3px;">
            <span style="opacity:0.5;font-size:10px;">VOTOS</span>
            <span>${m.total_votos.toLocaleString("pt-BR")}</span>
          </div>
          <div style="display:flex;justify-content:space-between;">
            <span style="opacity:0.5;font-size:10px;">CLASSE</span>
            <span style="text-transform:uppercase;">${m.classificacao ?? "—"}</span>
          </div>
        </div>`,
        { className: "leaflet-popup-custom", closeButton: true, maxWidth: 220 }
      );

      layersRef.current.push(circle);
    });

    // Enquadra o mapa na UF da campanha (antes ficava fixo no RJ mesmo pra PR/SP)
    if (bounds.length > 0) {
      try { map.fitBounds(bounds, { padding: [30, 30], maxZoom: 9 }); } catch {}
    }
  }, [municipios]);

  return (
    <div className="relative w-full h-full">
      <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
      <style>{`
        .leaflet-tooltip-custom { background:transparent!important;border:none!important;box-shadow:none!important;padding:0!important; }
        .leaflet-tooltip-custom::before { display:none!important; }
        .leaflet-tooltip-label { pointer-events:none; }
        .leaflet-popup-custom .leaflet-popup-content-wrapper,
        .leaflet-popup-custom .leaflet-popup-tip { background:transparent; box-shadow:none; padding:0; }
        .leaflet-popup-custom .leaflet-popup-content { margin:0; }
      `}</style>
      <div ref={mapRef} className="absolute inset-0" />
      {loading && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#050505]/60 z-[999]">
          <div className="flex flex-col items-center gap-2">
            <div className="w-8 h-8 border-2 border-primary border-t-transparent animate-spin" />
            <span className="text-[10px] text-primary font-mono animate-pulse">CARREGANDO ESPECTRO...</span>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Stats por espectro ────────────────────────────────────────
function EspectroStats({ municipios }: { municipios: MunicipioEspectro[] }) {
  const buckets = [
    { label: "Ext. Esq.", cor: "#FF3A3A", fn: (i: number) => i < -3 },
    { label: "Esquerda", cor: "#FF7070", fn: (i: number) => i >= -3 && i < -1 },
    { label: "C-Esq.",   cor: "#FFB0B0", fn: (i: number) => i >= -1 && i < -0.5 },
    { label: "Centro",   cor: "#BD40FA", fn: (i: number) => i >= -0.5 && i <= 0.5 },
    { label: "C-Dir.",   cor: "#B0C4FF", fn: (i: number) => i > 0.5 && i <= 1.5 },
    { label: "Direita",  cor: "#5C8AFF", fn: (i: number) => i > 1.5 && i <= 3 },
    { label: "Ext. Dir.", cor: "#1A40FF", fn: (i: number) => i > 3 },
  ];

  const comDados = municipios.filter((m) => m.indice_ideologico !== null);
  const totalVotos = comDados.reduce((sum, m) => sum + m.total_votos, 0);

  return (
    <div className="space-y-2">
      <p className="text-[9px] text-on-surface-variant font-mono uppercase tracking-widest">
        DISTRIBUIÇÃO IDEOLÓGICA · {comDados.length} MUNICÍPIOS
      </p>
      {buckets.map((b) => {
        const munis = comDados.filter((m) => b.fn(m.indice_ideologico!));
        const votos = munis.reduce((s, m) => s + m.total_votos, 0);
        const pct = totalVotos > 0 ? (votos / totalVotos) * 100 : 0;
        if (munis.length === 0) return null;
        return (
          <div key={b.label}>
            <div className="flex justify-between text-[10px] font-mono mb-0.5">
              <span style={{ color: b.cor }}>{b.label}</span>
              <span className="text-on-surface-variant">
                {munis.length} cidades · {pct.toFixed(1)}%
              </span>
            </div>
            <div className="w-full h-1.5 bg-[#1A1A1A]">
              <div style={{ width: `${pct}%`, background: b.cor }} className="h-full transition-all duration-700" />
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────
type TabKey = "mapa" | "feed" | "stats";

function EspectroPage() {
  const { campanha } = useCampanha();
  const [municipios, setMunicipios] = useState<MunicipioEspectro[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<TabKey>("mapa");
  const [filtroMunicipio, setFiltroMunicipio] = useState<string | null>(null);
  const [bloco, setBloco] = useState<CargoGrupo>("local");

  useEffect(() => {
    const uf = campanha?.sg_uf ?? "RJ";
    async function fetchEspectro() {
      setLoading(true);
      try {
        // BUG corrigido 18/07: a query antiga pedia colunas que NÃO existem na
        // view (indice_ideologico, nm_municipio, partidos_distintos) — o erro
        // era engolido e a página ficava com 0 municípios pra QUALQUER UF.
        // Colunas reais: sg_uf, cd_municipio, indice, classificacao, total_votos.
        //
        // M-072 (19/07): view agora tem 2 linhas por município (cargo_grupo
        // local/estadual_federal) — sem o filtro abaixo, todo município
        // aparecia duplicado (ex.: Maricá com -1.70 E -0.24 na mesma lista).
        const [espectroRes, centroideRes] = await Promise.all([
          (supabase as any)
            .from("vw_indice_ideologico_municipio")
            .select("sg_uf,cd_municipio,cargo_grupo,indice,classificacao,total_votos")
            .eq("sg_uf", uf)
            .eq("cargo_grupo", bloco)
            .limit(700),
          (supabase as any)
            .from("vw_municipio_centroide")
            .select("sg_uf,cd_municipio,nm_municipio,latitude,longitude")
            .eq("sg_uf", uf)
            .limit(700),
        ]);
        if (espectroRes.error) throw espectroRes.error;
        if (centroideRes.error) throw centroideRes.error;

        const centroides = new Map<number, CentroideRaw>();
        ((centroideRes.data ?? []) as CentroideRaw[]).forEach((c) => {
          centroides.set(c.cd_municipio, c);
        });

        const normalizado: MunicipioEspectro[] = ((espectroRes.data ?? []) as MunicipioEspectroRaw[]).map((m) => {
          const cent = centroides.get(m.cd_municipio);
          return {
            cd_municipio: m.cd_municipio,
            nm_municipio: cent?.nm_municipio || `Município ${m.cd_municipio}`,
            indice_ideologico: m.indice == null ? null : Number(m.indice),
            total_votos: Number(m.total_votos) || 0,
            classificacao: m.classificacao ?? null,
            lat: cent?.latitude ?? null,
            lng: cent?.longitude ?? null,
          };
        });
        setMunicipios(normalizado);
      } catch (err) {
        console.error("Erro ao carregar espectro ideológico:", err);
        setMunicipios([]);
      } finally {
        setLoading(false);
      }
    }
    fetchEspectro();
  }, [campanha?.sg_uf, bloco]);

  const TABS: { key: TabKey; label: string; Icon: any }[] = [
    { key: "mapa", label: "MAPA IDEOLÓGICO", Icon: MapIcon },
    { key: "feed", label: "FEED DE NOTÍCIAS", Icon: Newspaper },
    { key: "stats", label: "DISTRIBUIÇÃO", Icon: BarChart2 },
  ];

  return (
    <div className="h-[calc(100vh-80px)] flex flex-col bg-[#050505]">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-3 border-b border-surface-border bg-[#0E0E0E]">
        <div className="flex items-center gap-3">
          <div className="w-2 h-2 bg-[#BD40FA] animate-pulse" style={{ boxShadow: "0 0 6px rgba(189,64,250,0.6)" }} />
          <span className="text-[11px] font-mono font-bold text-primary tracking-widest uppercase">
            RADAR ELEITORAL · ESPECTRO IDEOLÓGICO · {campanha?.sg_uf ?? "UF NÃO DEFINIDA"} · DADOS TSE
          </span>
        </div>
        <div className="flex items-center gap-4">
          {/* Toggle de bloco eleitoral — M-072 (19/07), pedido do Theo:
              "cidade governada pela esquerda mas votou direita pra
              presidente/governador" é informação real, não deve ser
              escondida numa média só. */}
          <div className="flex border border-surface-border overflow-hidden">
            <button
              onClick={() => setBloco("local")}
              className={`px-3 py-1 text-[10px] font-mono font-bold tracking-wide transition-colors ${
                bloco === "local"
                  ? "bg-primary text-black"
                  : "text-on-surface-variant hover:text-on-surface"
              }`}
              title="Prefeito + Vereador (poder municipal)"
            >
              PREFEITURA/CÂMARA
            </button>
            <button
              onClick={() => setBloco("estadual_federal")}
              className={`px-3 py-1 text-[10px] font-mono font-bold tracking-wide transition-colors border-l border-surface-border ${
                bloco === "estadual_federal"
                  ? "bg-primary text-black"
                  : "text-on-surface-variant hover:text-on-surface"
              }`}
              title="Presidente + Governador + Senador + Dep.Federal + Dep.Estadual"
            >
              ESTADUAL/FEDERAL
            </button>
          </div>
          <div
            className="h-5 w-px bg-surface-border"
          />
          <span className="text-[10px] text-on-surface-variant font-mono">
            {municipios.length} municípios mapeados
          </span>
          <div
            className="h-5 w-px bg-surface-border"
          />
          <span className="text-[10px] text-on-surface-variant font-mono">
            Fonte: TSE · campanha ativa
          </span>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-surface-border bg-[#0A0A0A]">
        {TABS.map(({ key, label, Icon }) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`flex items-center gap-2 px-5 py-2.5 text-[10px] font-mono font-bold tracking-widest transition-colors border-b-2 ${
              tab === key
                ? "border-primary text-primary"
                : "border-transparent text-on-surface-variant hover:text-on-surface"
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            {label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex flex-1 overflow-hidden">
        {tab === "mapa" && (
          <>
            {/* Mapa */}
            <div className="flex-1 relative">
              <EspectroMap municipios={municipios} loading={loading} />
            </div>

            {/* Painel lateral */}
            <div className="w-[320px] bg-[#0E0E0E] border-l border-surface-border overflow-y-auto p-4 space-y-4">
              <EspectroLegenda uf={campanha?.sg_uf} />

              <div className="border-t border-surface-border pt-3">
                <p className="text-[9px] text-on-surface-variant font-mono uppercase tracking-widest mb-2">
                  COMO INTERPRETAR
                </p>
                <div className="space-y-2 text-[11px] text-on-surface-variant font-mono leading-relaxed">
                  <p>
                    O <span className="text-primary">Índice Ideológico</span> é calculado pela
                    média ponderada dos scores de espectro (1–10) de cada partido, ponderada
                    pelos votos recebidos no município.
                  </p>
                  <p>
                    <span className="text-[#FF5C5C]">Valores negativos</span> indicam
                    predominância de partidos de esquerda.{" "}
                    <span className="text-[#5C8AFF]">Valores positivos</span> indicam
                    predominância de direita.
                  </p>
                  <p className="opacity-60">
                    O tamanho do círculo é proporcional ao total de votos do município.
                  </p>
                  <p className="pt-1 border-t border-surface-border">
                    <span className="text-primary">2 blocos separados</span> de propósito:{" "}
                    <span className="text-on-surface">PREFEITURA/CÂMARA</span> mostra quem manda
                    hoje na cidade; <span className="text-on-surface">ESTADUAL/FEDERAL</span>{" "}
                    mostra como a mesma cidade votou pra presidente/governador/senador/deputados.
                    Uma cidade pode aparecer esquerda num bloco e direita no outro — isso é dado
                    real, não erro de cálculo.
                  </p>
                </div>
              </div>

              {/* Top municípios mais à esquerda */}
              {!loading && municipios.length > 0 && (
                <>
                  <div className="border-t border-surface-border pt-3">
                    <p className="text-[9px] text-[#FF5C5C] font-mono uppercase tracking-widest mb-2">
                      ▼ TOP ESQUERDA
                    </p>
                    <div className="space-y-1">
                      {[...municipios]
                        .filter((m) => m.indice_ideologico !== null)
                        .sort((a, b) => a.indice_ideologico! - b.indice_ideologico!)
                        .slice(0, 5)
                        .map((m) => (
                          <div key={m.cd_municipio} className="flex justify-between text-[11px] font-mono">
                            <span className="text-on-surface truncate max-w-[180px]">{m.nm_municipio}</span>
                            <span className="text-[#FF7070] font-bold">{m.indice_ideologico?.toFixed(2)}</span>
                          </div>
                        ))}
                    </div>
                  </div>

                  <div className="border-t border-surface-border pt-3">
                    <p className="text-[9px] text-[#5C8AFF] font-mono uppercase tracking-widest mb-2">
                      ▲ TOP DIREITA
                    </p>
                    <div className="space-y-1">
                      {[...municipios]
                        .filter((m) => m.indice_ideologico !== null)
                        .sort((a, b) => b.indice_ideologico! - a.indice_ideologico!)
                        .slice(0, 5)
                        .map((m) => (
                          <div key={m.cd_municipio} className="flex justify-between text-[11px] font-mono">
                            <span className="text-on-surface truncate max-w-[180px]">{m.nm_municipio}</span>
                            <span className="text-[#5C8AFF] font-bold">{m.indice_ideologico?.toFixed(2)}</span>
                          </div>
                        ))}
                    </div>
                  </div>
                </>
              )}
            </div>
          </>
        )}

        {tab === "feed" && (
          <div className="flex-1 overflow-hidden">
            <FeedNoticias filtroMunicipio={filtroMunicipio ?? undefined} maxItems={100} className="h-full" />
          </div>
        )}

        {tab === "stats" && (
          <div className="flex-1 overflow-y-auto p-6">
            <div className="max-w-2xl mx-auto space-y-6">
              <EspectroStats municipios={municipios} />

              {/* Tabela completa */}
              <div className="border border-surface-border">
                <div className="px-4 py-2 border-b border-surface-border bg-[#0E0E0E]">
                  <p className="text-[9px] font-mono uppercase tracking-widest text-on-surface-variant">
                    TODOS OS MUNICÍPIOS · ORDENADO POR ÍNDICE
                  </p>
                </div>
                <div className="overflow-y-auto max-h-[60vh]">
                  <table className="w-full text-[11px] font-mono">
                    <thead className="bg-[#0E0E0E] sticky top-0">
                      <tr className="border-b border-surface-border">
                        <th className="px-4 py-2 text-left text-on-surface-variant font-normal">MUNICÍPIO</th>
                        <th className="px-4 py-2 text-right text-on-surface-variant font-normal">ÍNDICE</th>
                        <th className="px-4 py-2 text-left text-on-surface-variant font-normal">ESPECTRO</th>
                        <th className="px-4 py-2 text-right text-on-surface-variant font-normal">VOTOS</th>
                        <th className="px-4 py-2 text-right text-on-surface-variant font-normal">CLASSE</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[...municipios]
                        .filter((m) => m.indice_ideologico !== null)
                        .sort((a, b) => a.indice_ideologico! - b.indice_ideologico!)
                        .map((m) => {
                          const cor = ideologiaCor(m.indice_ideologico, 1.0).replace(/rgba?\(([^)]+)\)/, (_, args) => {
                            const parts = args.split(",").map(Number);
                            return `rgb(${parts[0]},${parts[1]},${parts[2]})`;
                          });
                          const label = ideologiaLabel(m.indice_ideologico);
                          return (
                            <tr key={m.cd_municipio} className="border-b border-surface-border hover:bg-surface-subtle transition-colors">
                              <td className="px-4 py-1.5 text-on-surface">{m.nm_municipio}</td>
                              <td className="px-4 py-1.5 text-right font-bold" style={{ color: cor }}>
                                {m.indice_ideologico?.toFixed(2)}
                              </td>
                              <td className="px-4 py-1.5" style={{ color: cor }}>{label}</td>
                              <td className="px-4 py-1.5 text-right text-on-surface-variant">
                                {m.total_votos.toLocaleString("pt-BR")}
                              </td>
                              <td className="px-4 py-1.5 text-right text-on-surface-variant uppercase">
                                {m.classificacao ?? "—"}
                              </td>
                            </tr>
                          );
                        })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export const Route = createFileRoute("/espectro/")({
  component: EspectroPage,
});
