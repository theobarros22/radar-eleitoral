import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect, useRef } from "react";
import { Layers, Newspaper, Map, BarChart2, RefreshCw } from "lucide-react";
import { supabase } from "~/lib/supabase";
import { FeedNoticias } from "~/components/radar/FeedNoticias";
import { EspectroLegenda } from "~/components/radar/EspectroZona";
import L from "leaflet";

// ── Tipos ─────────────────────────────────────────────────────
interface MunicipioEspectroRaw {
  cd_municipio: number;
  nm_municipio?: string | null; // pode não existir antes da migration 022
  indice_ideologico: number | null;
  total_votos: number;
  partidos_distintos?: number | null;
  classificacao?: string | null;
}

interface MunicipioEspectro {
  cd_municipio: number;
  nm_municipio: string;
  indice_ideologico: number | null;
  total_votos: number;
  partidos_distintos: number;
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

// Fallback de nomes (usado antes da migration 022 ser aplicada)
const NM_MUNICIPIO_PR: Record<number, string> = {
  75353: "Curitiba",
  75434: "São José dos Pinhais",
  75280: "Colombo",
  75391: "Araucária",
  75183: "Campo Largo",
  75167: "Ponta Grossa",
  75175: "Paranaguá",
  75140: "Cascavel",
  75109: "Londrina",
  75119: "Maringá",
  75247: "Guarapuava",
  75394: "Pinhais",
  75244: "Umuarama",
  75382: "Campo Mourão",
  75112: "Telêmaco Borba",
  75124: "Cianorte",
  75445: "Foz do Iguaçu",
  75316: "Irati",
  75370: "Francisco Beltrão",
  75361: "Pato Branco",
  75358: "União da Vitória",
  75298: "Apucarana",
  75478: "Fazenda Rio Grande",
  75397: "Piraquara",
  75376: "Matinhos",
  75145: "Guaratuba",
};

// Centroides aproximados PR (expandido)
const CENTROIDES: Record<number, [number, number]> = {
  75353: [-25.4289, -49.2671], // Curitiba
  75434: [-25.5333, -49.1667], // São José dos Pinhais
  75280: [-25.4333, -49.2667], // Colombo
  75391: [-25.5500, -49.3500], // Araucária
  75183: [-25.4000, -49.5500], // Campo Largo
  75167: [-25.0964, -50.1631], // Ponta Grossa
  75175: [-25.5194, -48.5090], // Paranaguá
  75140: [-24.9611, -53.4528], // Cascavel
  75109: [-23.3044, -51.1696], // Londrina
  75119: [-23.4200, -51.9300], // Maringá
  75247: [-25.3167, -51.4667], // Guarapuava
  75394: [-25.5817, -49.5019], // Pinhais
  75334: [-25.5928, -49.3428], // São José dos Pinhais
  75424: [-25.4528, -49.2919], // São José dos Pinhais
  75244: [-23.6833, -53.1667], // Umuarama
  75382: [-23.8944, -52.6167], // Campo Mourão
  75112: [-24.7261, -50.9769], // Telêmaco Borba
  75124: [-23.1667, -52.6833], // Cianorte
  75445: [-24.5078, -53.8700], // Foz do Iguaçu
  75316: [-24.7278, -51.6128], // Irati
  75130: [-22.9028, -51.3711], // Londrina (zona norte)
  75370: [-26.2331, -52.6700], // Francisco Beltrão
  75361: [-26.0833, -53.0667], // Pato Branco
  75358: [-26.4667, -51.9833], // União da Vitória
  75298: [-24.1500, -51.0167], // Apucarana
  75271: [-23.9667, -51.9833], // Mandaguari
  75478: [-25.4444, -49.1769], // Fazenda Rio Grande
  75397: [-25.4333, -49.0833], // Piraquara
  75376: [-25.5500, -48.8167], // Matinhos
  75145: [-25.7000, -48.5333], // Guaratuba
};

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
      center: [-24.5, -51.5], // centro PR
      zoom: 7,
      zoomControl: true,
      attributionControl: false,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18,
      opacity: 0.4, // escurecido para destacar camadas
    }).addTo(map);

    // Tile escuro customizado para atmosfera
    L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_nolabels/{z}/{x}/{y}{r}.png", {
      maxZoom: 19,
      opacity: 0.7,
    }).addTo(map);

    L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_only_labels/{z}/{x}/{y}{r}.png", {
      maxZoom: 19,
      opacity: 0.8,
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

    municipios.forEach((m) => {
      const coords = CENTROIDES[m.cd_municipio];
      if (!coords) return;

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

      circle.bindTooltip(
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
            <span style="opacity:0.5;font-size:10px;">PARTIDOS</span>
            <span>${m.partidos_distintos}</span>
          </div>
        </div>`,
        { direction: "top", offset: [0, -8], className: "leaflet-tooltip-custom" }
      );

      layersRef.current.push(circle);
    });
  }, [municipios]);

  return (
    <div className="relative w-full h-full">
      <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
      <style>{`
        .leaflet-tooltip-custom { background:transparent!important;border:none!important;box-shadow:none!important;padding:0!important; }
        .leaflet-tooltip-custom::before { display:none!important; }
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
  const [municipios, setMunicipios] = useState<MunicipioEspectro[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<TabKey>("mapa");
  const [filtroMunicipio, setFiltroMunicipio] = useState<string | null>(null);

  useEffect(() => {
    supabase
      .from("vw_indice_ideologico_municipio")
      .select("cd_municipio,nm_municipio,indice_ideologico,total_votos,partidos_distintos,classificacao")
      .eq("sg_uf", "PR")
      .limit(399)
      .then(({ data, error }) => {
        if (!error && data) {
          // Normaliza para garantir nm_municipio e partidos_distintos (pré-migration 022)
          const normalizado: MunicipioEspectro[] = (data as MunicipioEspectroRaw[]).map((m) => ({
            cd_municipio: m.cd_municipio,
            nm_municipio: m.nm_municipio || NM_MUNICIPIO_PR[m.cd_municipio] || `Município ${m.cd_municipio}`,
            indice_ideologico: m.indice_ideologico,
            total_votos: m.total_votos,
            partidos_distintos: m.partidos_distintos ?? 0,
          }));
          setMunicipios(normalizado);
        }
        setLoading(false);
      });
  }, []);

  const TABS: { key: TabKey; label: string; Icon: any }[] = [
    { key: "mapa", label: "MAPA IDEOLÓGICO", Icon: Map },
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
            RADAR ELEITORAL · ESPECTRO IDEOLÓGICO · PARANÁ 2024
          </span>
        </div>
        <div className="flex items-center gap-4">
          <span className="text-[10px] text-on-surface-variant font-mono">
            {municipios.length} municípios mapeados
          </span>
          <div
            className="h-5 w-px bg-surface-border"
          />
          <span className="text-[10px] text-on-surface-variant font-mono">
            Eleições 2024 · TSE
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
              <EspectroLegenda />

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
            <FeedNoticias filtroMunicipio={filtroMunicipio} maxItems={100} className="h-full" />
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
                        <th className="px-4 py-2 text-right text-on-surface-variant font-normal">PARTIDOS</th>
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
                              <td className="px-4 py-1.5 text-right text-on-surface-variant">
                                {m.partidos_distintos}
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
