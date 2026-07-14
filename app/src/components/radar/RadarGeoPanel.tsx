import { useMemo } from "react";
import spOutline from "~/data/geo/sp-outline.json";
import rjOutline from "~/data/geo/rj-outline.json";

interface NoticiaLocal {
  id: string;
  titulo: string;
  lat: number;
  lng: number;
  sentimento: "positivo" | "negativo" | "neutro";
  tema: string;
  bairro: string;
  urgencia: number;
}

interface RadarGeoPanelProps {
  ufAtiva: string | null;
  cidadeAtiva: string | null;
  lat: number;
  lon: number;
  noticias: NoticiaLocal[];
}

// Helper to project Lat/Lng coordinates into SVG 500x500 box
function project(
  lat: number,
  lng: number,
  bbox: [number, number, number, number],
  width = 500,
  height = 500,
  margin = 70
) {
  const [minLng, minLat, maxLng, maxLat] = bbox;

  // Prevent division by zero
  const lngDiff = maxLng - minLng || 1;
  const latDiff = maxLat - minLat || 1;

  const pctLng = (lng - minLng) / lngDiff;
  const pctLat = (lat - minLat) / latDiff;

  const x = margin + pctLng * (width - 2 * margin);
  const y = margin + (1 - pctLat) * (height - 2 * margin); // Invert Y for SVG

  return { x, y };
}

export function RadarGeoPanel({ ufAtiva, cidadeAtiva, lat, lon, noticias }: RadarGeoPanelProps) {
  const geoData = useMemo(() => {
    if (ufAtiva === "SP") return spOutline;
    if (ufAtiva === "RJ") return rjOutline;
    return null;
  }, [ufAtiva]);

  // Project state boundary outline
  const outlinePath = useMemo(() => {
    if (!geoData) return "";
    const points = geoData.outline.map((coord) => {
      const { x, y } = project(coord[1], coord[0], geoData.bbox as [number, number, number, number]);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });
    return `M ${points.join(" L ")} Z`;
  }, [geoData]);

  // Project cities coordinates
  const projectedCities = useMemo(() => {
    if (!geoData) return [];
    return geoData.cidades.map((city) => {
      const { x, y } = project(city.lat, city.lng, geoData.bbox as [number, number, number, number]);
      const isFocal =
        cidadeAtiva?.toLowerCase().trim() === city.nome.toLowerCase().trim() ||
        (city.nome === "Indaiatuba" && ufAtiva === "SP" && !cidadeAtiva) ||
        (city.nome === "Maricá" && ufAtiva === "RJ" && !cidadeAtiva);

      return {
        ...city,
        x,
        y,
        isFocal,
      };
    });
  }, [geoData, cidadeAtiva, ufAtiva]);

  // Project campaign active center coordinate (focal point fallback)
  const projectedCenter = useMemo(() => {
    if (!geoData) return null;
    return project(lat, lon, geoData.bbox as [number, number, number, number]);
  }, [geoData, lat, lon]);

  // Project news and opportunity points that fall within the bounding box
  const projectedNoticias = useMemo(() => {
    if (!geoData) return [];
    return noticias
      .filter((n) => {
        if (!n.lat || !n.lng) return false;
        const [minLng, minLat, maxLng, maxLat] = geoData.bbox;
        return n.lng >= minLng && n.lng <= maxLng && n.lat >= minLat && n.lat <= maxLat;
      })
      .map((n) => {
        const { x, y } = project(n.lat, n.lng, geoData.bbox as [number, number, number, number]);
        const cor = n.sentimento === "negativo" ? "#FF5C5C" : n.sentimento === "positivo" ? "#58FF3A" : "#FFB800";
        return {
          ...n,
          x,
          y,
          cor,
        };
      });
  }, [geoData, noticias]);

  if (!geoData) {
    return (
      <div className="relative w-full h-full flex items-center justify-center overflow-hidden bg-black font-mono">
        <div className="max-w-sm border border-surface-border bg-[#050505] px-6 py-5 text-center">
          <p className="text-primary text-[11px] tracking-[0.2em] uppercase mb-2">Sem geografia validada</p>
          <p className="text-outline text-sm leading-6">
            A visualização territorial só aparece quando houver UF e base geográfica reais para a campanha.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full flex items-center justify-center overflow-hidden bg-black select-none font-mono">
      <style>{`
        @keyframes radar-pulse {
          0% { r: 3px; opacity: 1; stroke-width: 1px; }
          100% { r: 18px; opacity: 0; stroke-width: 2px; }
        }
        @keyframes scan-line {
          0% { transform: translateY(-240px); }
          50% { transform: translateY(240px); }
          100% { transform: translateY(-240px); }
        }
        .animate-radar-pulse {
          animation: radar-pulse 2s cubic-bezier(0.24, 0, 0.38, 1) infinite;
        }
        .animate-scan-line {
          animation: scan-line 6s ease-in-out infinite;
        }
      `}</style>

      {/* Rotating Scanning Sweep (Behind outlines but visible) */}
      <div
        className="absolute w-[460px] h-[460px] rounded-full pointer-events-none z-10 opacity-60"
        style={{
          background: "conic-gradient(from 0deg, rgba(88,255,58,0.2) 0deg, transparent 70deg, transparent 360deg)",
          animation: "sweep 5s linear infinite",
        }}
      />

      {/* Horizontal Moving Scan Line */}
      <div
        className="absolute w-[460px] h-[1.5px] bg-gradient-to-r from-transparent via-primary/50 to-transparent pointer-events-none z-10 animate-scan-line"
        style={{ filter: "drop-shadow(0 0 4px #58FF3A)" }}
      />

      {/* Main Vector Radar SVG Container */}
      <div className="relative w-[480px] h-[480px] z-20">
        <svg viewBox="0 0 500 500" className="w-full h-full">
          {/* Concentric Radar Grid Rings */}
          {[235, 180, 125, 70].map((r, i) => (
            <circle
              key={r}
              cx="250"
              cy="250"
              r={r}
              stroke="rgba(88, 255, 58, 0.12)"
              strokeWidth="1"
              strokeDasharray={i % 2 === 1 ? "4, 4" : "none"}
              fill="none"
            />
          ))}

          {/* Radar Axes */}
          <line x1="15" y1="250" x2="485" y2="250" stroke="rgba(88, 255, 58, 0.08)" strokeWidth="1" />
          <line x1="250" y1="15" x2="250" y2="485" stroke="rgba(88, 255, 58, 0.08)" strokeWidth="1" />

          {/* Angled Radar Guide Lines */}
          <line x1="84" y1="84" x2="416" y2="416" stroke="rgba(88, 255, 58, 0.05)" strokeWidth="1" strokeDasharray="3, 3" />
          <line x1="416" y1="84" x2="84" y2="416" stroke="rgba(88, 255, 58, 0.05)" strokeWidth="1" strokeDasharray="3, 3" />

          {/* State Outline Path */}
          {outlinePath && (
            <path
              d={outlinePath}
              stroke="rgba(88, 255, 58, 0.35)"
              strokeWidth="1.2"
              fill="rgba(88, 255, 58, 0.015)"
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{ filter: "drop-shadow(0 0 3px rgba(88, 255, 58, 0.1))" }}
            />
          )}

          {/* Cities Markers */}
          {projectedCities.map((city) => (
            <g key={city.nome} className="group cursor-pointer">
              {city.isFocal ? (
                // Focal active city: pulses with neon green halo
                <>
                  <circle
                    cx={city.x}
                    cy={city.y}
                    r="4"
                    fill="none"
                    stroke="#58FF3A"
                    className="animate-radar-pulse"
                  />
                  <circle
                    cx={city.x}
                    cy={city.y}
                    r="3.5"
                    fill="#58FF3A"
                    style={{ filter: "drop-shadow(0 0 5px #58FF3A)" }}
                  />
                  <text
                    x={city.x}
                    y={city.y - 12}
                    textAnchor="middle"
                    fill="#58FF3A"
                    fontSize="10"
                    fontWeight="bold"
                    letterSpacing="1"
                    style={{ filter: "drop-shadow(0 0 2px rgba(88, 255, 58, 0.5))" }}
                  >
                    {(city.nome ?? "").toUpperCase()}
                  </text>
                </>
              ) : (
                // Other secondary cities: tiny dots
                <>
                  <circle cx={city.x} cy={city.y} r="2.5" fill="rgba(88, 255, 58, 0.4)" />
                  <text
                    x={city.x + 6}
                    y={city.y + 3}
                    fill="rgba(88, 255, 58, 0.45)"
                    fontSize="8"
                    letterSpacing="0.5"
                    className="hidden group-hover:block pointer-events-none"
                  >
                    {city.nome}
                  </text>
                </>
              )}
            </g>
          ))}

          {/* Focal city Fallback (if not matched in geo cities list but center coordinates project fine) */}
          {!projectedCities.some((c) => c.isFocal) && projectedCenter && (
            <g>
              <circle
                cx={projectedCenter.x}
                cy={projectedCenter.y}
                r="4"
                fill="none"
                stroke="#58FF3A"
                className="animate-radar-pulse"
              />
              <circle
                cx={projectedCenter.x}
                cy={projectedCenter.y}
                r="3.5"
                fill="#58FF3A"
                style={{ filter: "drop-shadow(0 0 5px #58FF3A)" }}
              />
              {cidadeAtiva && (
                <text
                  x={projectedCenter.x}
                  y={projectedCenter.y - 12}
                  textAnchor="middle"
                  fill="#58FF3A"
                  fontSize="10"
                  fontWeight="bold"
                  letterSpacing="1"
                >
                  {cidadeAtiva.toUpperCase()}
                </text>
              )}
            </g>
          )}

          {/* Real Intelligence Points / Opportunity Nodes */}
          {projectedNoticias.map((n, i) => (
            <g key={n.id || i} className="group cursor-pointer">
              {/* Diamond shapes for data alerts */}
              <rect
                x={n.x - 3}
                y={n.y - 3}
                width="6"
                height="6"
                fill={n.cor}
                transform={`rotate(45, ${n.x}, ${n.y})`}
                style={{ filter: `drop-shadow(0 0 3px ${n.cor})` }}
              />
              {/* Transparent hover circle */}
              <circle cx={n.x} cy={n.y} r="8" fill="transparent" />
              
              {/* Short category label */}
              <text
                x={n.x + 8}
                y={n.y + 3}
                fill={n.cor}
                fontSize="8"
                fontWeight="bold"
                className="hidden group-hover:block bg-[#050505] p-0.5 border border-surface-border whitespace-nowrap"
                style={{ pointerEvents: "none" }}
              >
                {(n.tema ?? "GERAL").toUpperCase()} · {n.bairro} (URG {n.urgencia})
              </text>
            </g>
          ))}
        </svg>
      </div>

      {/* HUD Telemetry: Top-Left */}
      <div className="absolute top-4 left-4 text-[10px] text-primary/70 font-mono space-y-0.5 pointer-events-none">
        <p>SISTEMA: RADAR GEOGRÁFICO v6.0</p>
        <p>UF ATIVA: {ufAtiva} // {(geoData?.nome ?? "SEM DADOS").toUpperCase()}</p>
        {cidadeAtiva && <p>FOCO OPERACIONAL: {cidadeAtiva.toUpperCase()}</p>}
      </div>

      {/* HUD Telemetry: Bottom-Left */}
      <div className="absolute bottom-4 left-4 text-[10px] text-primary/45 font-mono pointer-events-none">
        <p>PROJEÇÃO: EQUIDISTANTE PLANA</p>
        <p>ESCALA TÁTICA: SIMPLIFICADA</p>
      </div>

      {/* HUD Telemetry: Bottom-Right */}
      <div className="absolute bottom-4 right-4 text-[10px] text-primary/70 font-mono text-right pointer-events-none">
        <p>TELEMETRIA DE COORDENADAS</p>
        <p>LAT: {lat.toFixed(4)}</p>
        <p>LON: {lon.toFixed(4)}</p>
      </div>
    </div>
  );
}
