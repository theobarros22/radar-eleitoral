import { useState, useEffect, useRef } from "react";
import L from "~/lib/leaflet-global";
import { type LocalVotacaoEnriquecido } from "~/hooks/useLocaisVotacao";
import { type NoticiaLocal } from "~/hooks/useInteligencia";
import { type IdeologiaZona } from "~/hooks/useEspectro";
import { type ScoreSnapshot } from "~/hooks/useScoreSnapshots";
import { type POI } from "~/hooks/usePois";
import { getTema, SENTIMENTO_CORES, type TemaTerritorial } from "~/lib/temas";

type CamadaKey = "ioc" | "iat" | "risco" | "score";
// Adicionado 'scores_v1' para a nova camada Motor v1
export type ViewMode = "scores" | "scores_v1" | "noticias" | "espectro" | "ambos";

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

export function LeafletMap({
  locais,
  noticias,
  snapshots,
  selectedLocal,
  selectedNoticia,
  selectedSnapshot,
  onSelectLocal,
  onSelectNoticia,
  onSelectSnapshot,
  camadaAtiva,
  showHeatmap,
  viewMode,
  temasAtivos,
  socialLayers,
  centerCoords,
  isSP,
  campanha,
  zonas,
  pois,
  poiCategories,
}: {
  locais: LocalVotacaoEnriquecido[];
  noticias: NoticiaLocal[];
  snapshots?: ScoreSnapshot[];
  selectedLocal: string | number | null;
  selectedNoticia: string | null;
  selectedSnapshot?: string | null;
  onSelectLocal: (id: string | number) => void;
  onSelectNoticia: (id: string) => void;
  onSelectSnapshot?: (id: string) => void;
  camadaAtiva: CamadaKey | "confianca" | "share_bloco"; // share_bloco etc pro v1
  showHeatmap: boolean;
  viewMode: ViewMode;
  temasAtivos: Set<TemaTerritorial>;
  socialLayers: {
    ist: boolean;
    conteudo: boolean;
    engajamento: boolean;
    eventos: boolean;
    crises: boolean;
    influenciadores: boolean;
    campanha: boolean;
  };
  centerCoords: [number, number];
  isSP: boolean;
  campanha: any;
  zonas: IdeologiaZona[];
  pois?: POI[];
  poiCategories?: Record<string, boolean>;
}) {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);
  const layersRef = useRef<any[]>([]);
  const [clusterPluginReady, setClusterPluginReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    import("leaflet.markercluster")
      .then(() => {
        if (!cancelled) setClusterPluginReady(true);
      })
      .catch((err) => {
        console.error("Falha ao carregar leaflet.markercluster:", err);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!clusterPluginReady) return;
    if (!mapRef.current) return;
    if ((mapRef.current as any)._leaflet_id) {
      return;
    }

    delete (L.Icon.Default.prototype as any)._getIconUrl;

    const map = L.map(mapRef.current, {
      center: centerCoords,
      zoom: 12,
      zoomControl: false,
      attributionControl: false,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
    }).addTo(map);

    L.control.attribution({ position: "bottomleft", prefix: false })
      .addAttribution('&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>')
      .addTo(map);

    mapInstanceRef.current = map;
    updateLayers(map);

    const timer = setTimeout(() => {
      if (map) {
        map.invalidateSize();
      }
    }, 250);

    return () => {
      clearTimeout(timer);
      if (map) {
        map.remove();
      }
      mapInstanceRef.current = null;
    };
  }, [clusterPluginReady]);

  // Recenter logic
  useEffect(() => {
    if (!mapInstanceRef.current) return;
    if (viewMode === 'scores_v1' && snapshots && snapshots.length > 0) {
      const valid = snapshots.filter(s => s.componentes_json?.lat_centro && s.componentes_json?.lon_centro);
      if (valid.length > 0) {
        const centerLat = valid.reduce((sum, s) => sum + s.componentes_json.lat_centro, 0) / valid.length;
        const centerLng = valid.reduce((sum, s) => sum + s.componentes_json.lon_centro, 0) / valid.length;
        mapInstanceRef.current.setView([centerLat, centerLng], 12);
      }
    } else if (locais.length > 0) {
      const validLocs = locais.filter((l) => l.lat && l.lng && l.lat !== 0 && l.lng !== 0);
      if (validLocs.length > 0) {
        const centerLat = validLocs.reduce((sum, l) => sum + l.lat, 0) / validLocs.length;
        const centerLng = validLocs.reduce((sum, l) => sum + l.lng, 0) / validLocs.length;
        mapInstanceRef.current.setView([centerLat, centerLng], 12);
      }
    }
  }, [locais, snapshots, viewMode]);

  useEffect(() => {
    if (!mapInstanceRef.current) return;
    updateLayers(mapInstanceRef.current);
  }, [
    camadaAtiva,
    selectedLocal,
    selectedNoticia,
    selectedSnapshot,
    showHeatmap,
    viewMode,
    temasAtivos,
    locais,
    noticias,
    socialLayers,
    centerCoords,
    zonas,
    snapshots,
    pois,
    poiCategories
  ]);

  function updateLayers(map: any) {
    layersRef.current.forEach((l) => map.removeLayer(l));
    layersRef.current = [];

    // ── Locais de votação (quadrados - v0) ──
    if (viewMode === "scores" || viewMode === "ambos") {
      const clusterGroup = (L as any).markerClusterGroup({
        maxClusterRadius: 60,
        disableClusteringAtZoom: 16,
        spiderfyOnMaxZoom: true,
        showCoverageOnHover: false,
      });

      locais.forEach((local) => {
        // Fallback for v0
        const prop = (camadaAtiva === 'confianca' || camadaAtiva === 'share_bloco') ? 'ioc' : camadaAtiva;
        const value = local[prop as keyof typeof local] as number;
        const color = scoreColor(value);
        const isSelected = selectedLocal === local.id;
        const size = isSelected ? 14 : 10;

        if (showHeatmap) {
          const radius = (value / 100) * 800 + 200;
          const circle = L.circle([local.lat, local.lng], {
            radius,
            color: "transparent",
            fillColor: color,
            fillOpacity: 0.12,
            interactive: false,
          }).addTo(map);
          layersRef.current.push(circle);
        }

        const icon = L.divIcon({
          className: "custom-marker",
          html: `<div style="
            width:${size}px;height:${size}px;background:${color};
            border:2px solid ${isSelected ? "#fff" : color};
            box-shadow:0 0 ${isSelected ? 12 : 6}px ${color}80;
            cursor:pointer;transition:all .2s;
          "></div>`,
          iconSize: [size, size],
          iconAnchor: [size / 2, size / 2],
        });

        const marker = L.marker([local.lat, local.lng], { icon })
          .on("click", () => onSelectLocal(local.id));

        marker.bindTooltip(
          `<div style="font-family:JetBrains Mono,monospace;font-size:11px;background:#0E0E0E;color:#E8E8E3;border:1px solid #2A2A2A;padding:6px 10px;">
            <b>${local.nome}</b><br/>
            ${prop.toUpperCase()}: <span style="color:${color};font-weight:bold">${value}</span><br/>
            <span style="opacity:0.6">${local.eleitores.toLocaleString("pt-BR")} eleitores</span>
          </div>`,
          { direction: "top", offset: [0, -8], className: "leaflet-tooltip-custom" }
        );

        clusterGroup.addLayer(marker);
      });

      clusterGroup.addTo(map);
      layersRef.current.push(clusterGroup);
    }

    // ── Zonas Eleitorais (Círculos - v1) ──
    if (viewMode === "scores_v1" && snapshots) {
      snapshots.forEach((snapshot) => {
        const lat = snapshot.componentes_json?.lat_centro;
        const lng = snapshot.componentes_json?.lon_centro;
        if (!lat || !lng) return;

        let value = 0;
        let color = "#555555";
        
        if (camadaAtiva === "confianca") {
          value = snapshot.confianca;
          color = snapshot.confianca >= 70 ? "#58FF3A" : snapshot.confianca >= 40 ? "#FFB800" : "#FF5C5C";
        } else if (camadaAtiva === "share_bloco") {
          value = (snapshot.componentes_json?.share_suavizado ?? 0) * 100;
          color = scoreColor(value);
        } else {
          // 'ioc', 'iat', 'risco', 'score'
          const key = camadaAtiva === 'score' ? 'score_prioridade' : camadaAtiva;
          value = snapshot[key as keyof ScoreSnapshot] as number ?? 0;
          color = scoreColor(value);
        }

        const isSelected = selectedSnapshot === snapshot.id;
        const eleitores = snapshot.componentes_json?.eleitores || 5000;
        // Raio base no mapa proporcional ao eleitorado, min 300m, max 1500m
        const radius = showHeatmap ? Math.min(1500, Math.max(300, (eleitores / 100000) * 1000)) : 100;

        if (showHeatmap) {
          const circle = L.circle([lat, lng], {
            radius: radius * 2, // visual area
            color: "transparent",
            fillColor: color,
            fillOpacity: 0.15,
            interactive: false,
          }).addTo(map);
          layersRef.current.push(circle);
        }

        // We use a marker as the center point (or a smaller circle)
        const size = isSelected ? 20 : 16;
        const icon = L.divIcon({
          className: "custom-marker",
          html: `<div style="
            width:${size}px;height:${size}px;background:${color};
            border:2px solid ${isSelected ? "#fff" : color};
            border-radius:50%;
            box-shadow:0 0 ${isSelected ? 14 : 8}px ${color}80;
            cursor:pointer;transition:all .2s;
            display:flex;align-items:center;justify-content:center;
          ">
            <div style="width:4px;height:4px;background:#000;border-radius:50%;"></div>
          </div>`,
          iconSize: [size, size],
          iconAnchor: [size / 2, size / 2],
        });

        const marker = L.marker([lat, lng], { icon })
          .addTo(map)
          .on("click", () => onSelectSnapshot?.(snapshot.id));

        marker.bindTooltip(
          `<div style="font-family:JetBrains Mono,monospace;font-size:11px;background:#0E0E0E;color:#E8E8E3;border:1px solid ${color}80;padding:6px 10px;">
            <b>ZONA ${snapshot.territorio_id}</b><br/>
            ${camadaAtiva.toUpperCase()}: <span style="color:${color};font-weight:bold">${typeof value === 'number' ? value.toFixed(1) : value}</span><br/>
            <span style="opacity:0.6">Confiança: ${snapshot.confianca.toFixed(1)}/100</span><br/>
            <span style="opacity:0.6">${eleitores.toLocaleString("pt-BR")} eleitores</span>
          </div>`,
          { direction: "top", offset: [0, -10], className: "leaflet-tooltip-custom" }
        );

        layersRef.current.push(marker);
      });
    }

    // ── Espectro Ideológico (Zonas) ──
    if (viewMode === "espectro") {
      const clusterGroup = (L as any).markerClusterGroup({
        maxClusterRadius: 60,
        disableClusteringAtZoom: 16,
        spiderfyOnMaxZoom: true,
        showCoverageOnHover: false,
      });

      locais.forEach((local) => {
        const zonaIdeologia = zonas.find((z) => z.nr_zona === (local as any).nr_zona);
        const idx = zonaIdeologia ? zonaIdeologia.indice : null;
        const color = ideologiaCor(idx);
        const label = ideologiaLabel(idx);
        const isSelected = selectedLocal === local.id;
        const size = isSelected ? 16 : 12;

        if (showHeatmap && idx !== null) {
          const circle = L.circle([local.lat, local.lng], {
            radius: 800,
            color: "transparent",
            fillColor: color,
            fillOpacity: 0.15,
            interactive: false,
          }).addTo(map);
          layersRef.current.push(circle);
        }

        const icon = L.divIcon({
          className: "custom-marker",
          html: `<div style="
            width:${size}px;height:${size}px;background:${color};
            border:2px solid ${isSelected ? "#fff" : color};
            border-radius:50%;
            box-shadow:0 0 ${isSelected ? 12 : 6}px ${color}80;
            cursor:pointer;transition:all .2s;
          "></div>`,
          iconSize: [size, size],
          iconAnchor: [size / 2, size / 2],
        });

        const marker = L.marker([local.lat, local.lng], { icon })
          .on("click", () => onSelectLocal(local.id));

        marker.bindTooltip(
          `<div style="font-family:JetBrains Mono,monospace;font-size:11px;background:#0E0E0E;color:#E8E8E3;border:1px solid ${color}60;padding:6px 10px;">
            <b>${local.nome}</b><br/>
            Zona: ${(local as any).nr_zona}<br/>
            Espectro: <span style="color:${color};font-weight:bold">${label} ${idx !== null ? `(${idx.toFixed(2)})` : ""}</span><br/>
            <span style="opacity:0.6">${local.eleitores.toLocaleString("pt-BR")} eleitores</span>
          </div>`,
          { direction: "top", offset: [0, -8], className: "leaflet-tooltip-custom" }
        );

        clusterGroup.addLayer(marker);
      });

      clusterGroup.addTo(map);
      layersRef.current.push(clusterGroup);
    }

    // ── Notícias/dores (diamantes coloridos por tema) ──
    if (viewMode === "noticias" || viewMode === "ambos") {
      noticias.forEach((noticia) => {
        if (!temasAtivos.has(noticia.tema)) return;

        const tema = getTema(noticia.tema);
        const isSelected = selectedNoticia === noticia.id;
        const size = isSelected ? 18 : 12;

        if (showHeatmap) {
          const radius = noticia.urgencia * 80 + 100;
          const circle = L.circle([noticia.lat, noticia.lng], {
            radius,
            color: "transparent",
            fillColor: tema.cor,
            fillOpacity: 0.1,
            interactive: false,
          }).addTo(map);
          layersRef.current.push(circle);
        }

        const icon = L.divIcon({
          className: "custom-marker",
          html: `<div style="
            width:${size}px;height:${size}px;background:${tema.cor};
            border:2px solid ${isSelected ? "#fff" : tema.cor};
            transform:rotate(45deg);
            box-shadow:0 0 ${isSelected ? 14 : 8}px ${tema.corGlow};
            cursor:pointer;transition:all .2s;
          "></div>`,
          iconSize: [size, size],
          iconAnchor: [size / 2, size / 2],
        });

        const sentCor = SENTIMENTO_CORES[noticia.sentimento];
        const marker = L.marker([noticia.lat, noticia.lng], { icon })
          .addTo(map)
          .on("click", () => onSelectNoticia(noticia.id));

        marker.bindTooltip(
          `<div style="font-family:JetBrains Mono,monospace;font-size:11px;background:#0E0E0E;color:#E8E8E3;border:1px solid ${tema.cor}40;padding:8px 10px;max-width:280px;">
            <div style="display:flex;align-items:center;gap:6px;margin-bottom:4px;">
              <span style="background:${tema.cor};color:#050505;padding:1px 6px;font-size:9px;font-weight:bold;letter-spacing:1px;">${tema.label.toUpperCase()}</span>
              <span style="color:${sentCor};font-size:10px;">${noticia.sentimento === "negativo" ? "▼ NEGATIVO" : noticia.sentimento === "positivo" ? "▲ POSITIVO" : "● NEUTRO"}</span>
            </div>
            <b>${noticia.titulo}</b><br/>
            <span style="opacity:0.6;font-size:10px;">${noticia.fonte} · ${noticia.bairro} · Urgência ${noticia.urgencia}/10</span>
          </div>`,
          { direction: "top", offset: [0, -10], className: "leaflet-tooltip-custom" }
        );

        layersRef.current.push(marker);
      });
    }

    // ── Camada IST (Inteligência Social Territorial) ──
    if (socialLayers.ist) {
      const getIstPoints = () => {
        if (campanha?.nm_municipio?.toLowerCase().includes("niter")) {
          return [
            { lat: -22.9056, lng: -43.1072, bairro: "Icaraí", isc: 72, principalInsatisfacao: "Trânsito e Segurança", gravidade: "MÉDIA" },
            { lat: -22.8795, lng: -43.0910, bairro: "Fonseca", isc: 89, principalInsatisfacao: "Pavimentação e Falta de Iluminação", gravidade: "ALTA" },
            { lat: -22.9015, lng: -43.0965, bairro: "Santa Rosa", isc: 68, principalInsatisfacao: "Falta de Vagas em Creches", gravidade: "MÉDIA" },
            { lat: -22.9125, lng: -43.0535, bairro: "Pendotiba", isc: 62, principalInsatisfacao: "Transporte Público Ineficiente", gravidade: "BAIXA" },
            { lat: -22.8905, lng: -43.1205, bairro: "Centro", isc: 81, principalInsatisfacao: "População em Situação de Rua e Roubos", gravidade: "ALTA" },
          ];
        }
        if (campanha?.nm_municipio?.toLowerCase().includes("maric") || !isSP) {
          return [
            { lat: -22.93, lng: -42.98, bairro: "Itaipuaçu", isc: 85, principalInsatisfacao: "Abastecimento de Água e Transporte Coletivo", gravidade: "ALTA" },
            { lat: -22.92, lng: -42.89, bairro: "Inoã", isc: 78, principalInsatisfacao: "Falta de Saneamento e Buracos nas Vias", gravidade: "ALTA" },
            { lat: -22.9194, lng: -42.8183, bairro: "Centro", isc: 65, principalInsatisfacao: "Trânsito Lento e Demora em Exames na UPA", gravidade: "MÉDIA" },
            { lat: -22.96, lng: -42.68, bairro: "Ponta Negra", isc: 70, principalInsatisfacao: "Falta de Policiamento e Coleta de Lixo", gravidade: "MÉDIA" },
          ];
        }
        return [
          { lat: -23.112, lng: -47.242, bairro: "Jardim Morada do Sol", isc: 92, principalInsatisfacao: "Falta de Médicos e Demora no Posto", gravidade: "ALTA" },
          { lat: -23.085, lng: -47.22, bairro: "Centro", isc: 75, principalInsatisfacao: "Falta de Vagas de Estacionamento e Roubos", gravidade: "MÉDIA" },
        ];
      };

      getIstPoints().forEach((pt) => {
        const iscColor = pt.isc >= 80 ? "#FF5C5C" : pt.isc >= 65 ? "#FFB800" : "#58FF3A";
        if (showHeatmap) {
          const circle = L.circle([pt.lat, pt.lng], {
            radius: 600,
            color: "transparent",
            fillColor: iscColor,
            fillOpacity: 0.18,
            interactive: false,
          }).addTo(map);
          layersRef.current.push(circle);
        }

        const size = 16;
        const icon = L.divIcon({
          className: "custom-marker",
          html: `<div style="
            width:${size}px;height:${size}px;background:${iscColor};
            border:2px solid #FFFFFF;
            transform:rotate(45deg);
            box-shadow:0 0 12px ${iscColor};
            cursor:pointer;
            display:flex;align-items:center;justify-content:center;
          ">
            <div style="width:4px;height:4px;background:#050505;border-radius:50%;"></div>
          </div>`,
          iconSize: [size, size],
          iconAnchor: [size / 2, size / 2],
        });

        const marker = L.marker([pt.lat, pt.lng], { icon }).addTo(map);
        marker.bindTooltip(`<div style="font-family:JetBrains Mono,monospace;font-size:11px;background:#0E0E0E;color:#FFFFFF;border:1px solid ${iscColor};padding:8px 10px;max-width:260px;">
          <div style="display:flex;align-items:center;justify-content:between;gap:6px;margin-bottom:4px;">
            <span style="background:${iscColor};color:#050505;padding:1px 6px;font-size:8px;font-weight:bold;letter-spacing:1px;">ISC: ${pt.isc}</span>
            <span style="color:${iscColor};font-size:9px;font-weight:bold;">GRAVIDADE: ${pt.gravidade}</span>
          </div>
          <b>Bairro: ${pt.bairro}</b><br/>
          <span style="opacity:0.8;font-size:10px;">Dor Principal: ${pt.principalInsatisfacao}</span>
        </div>`);
        layersRef.current.push(marker);
      });
    }

    // ── Camadas Sociais Avançadas (Presença Territorial Digital) ──
    if (socialLayers.conteudo) {
      const points = isSP
        ? [[-23.085, -47.22, "Alta Densidade de Conteúdo (Centro)"], [-23.105, -47.235, "Forte Engajamento em Conteúdo (Morada do Sol)"]]
        : [[-22.93, -42.98, "Alta Densidade de Conteúdo (Itaipuaçu)"], [-22.91, -42.82, "Forte Engajamento em Conteúdo (Centro)"]];
      points.forEach(([lat, lng, desc]) => {
        const c = L.circle([lat as number, lng as number], {
          radius: 500,
          color: "#58FF3A",
          fillColor: "#58FF3A",
          fillOpacity: 0.18,
          weight: 1.5,
        }).addTo(map);
        c.bindTooltip(`<div style="font-family:JetBrains Mono,monospace;font-size:11px;background:#0E0E0E;color:#58FF3A;border:1px solid #58FF3A;padding:4px 8px;">🟢 ${desc}</div>`);
        layersRef.current.push(c);
      });
    }

    if (socialLayers.engajamento) {
      const points = isSP
        ? [[-23.092, -47.21, "Pico de Engajamento Digital (Vila Homero)"], [-23.11, -47.24, "Engajamento Consolidado (Morada do Sol)"]]
        : [[-22.935, -42.99, "Pico de Engajamento Digital (Barroco)"], [-22.92, -42.89, "Engajamento Consolidado (Inoã)"]];
      points.forEach(([lat, lng, desc]) => {
        const c = L.circle([lat as number, lng as number], {
          radius: 450,
          color: "#3A9BFF",
          fillColor: "#3A9BFF",
          fillOpacity: 0.18,
          weight: 1.5,
        }).addTo(map);
        c.bindTooltip(`<div style="font-family:JetBrains Mono,monospace;font-size:11px;background:#0E0E0E;color:#3A9BFF;border:1px solid #3A9BFF;padding:4px 8px;">🔵 ${desc}</div>`);
        layersRef.current.push(c);
      });
    }

    if (socialLayers.eventos) {
      const points = isSP
        ? [[-23.085, -47.225, "Encontro no Parque Ecológico - 18h", "Parque Ecológico"], [-23.109, -47.237, "Ação de Panfletagem - 10h", "Morada do Sol"]]
        : [[-22.915, -42.825, "Ato na Praça de Alimentação - 19h", "Centro"], [-22.932, -42.985, "Reunião de Lideranças - 17h", "Itaipuaçu"]];
      points.forEach(([lat, lng, desc, local]) => {
        const icon = L.divIcon({
          className: "custom-marker",
          html: `<div style="
            width:14px;height:14px;background:#FFB800;
            border:2px solid #fff;border-radius:50%;
            box-shadow:0 0 10px #FFB800;
            cursor:pointer;
          "></div>`,
          iconSize: [14, 14],
          iconAnchor: [7, 7],
        });
        const marker = L.marker([lat as number, lng as number], { icon }).addTo(map);
        marker.bindTooltip(`<div style="font-family:JetBrains Mono,monospace;font-size:11px;background:#0E0E0E;color:#FFB800;border:1px solid #FFB800;padding:6px 10px;">
          <b>🟡 EVENTO PROGRAMADO</b><br/>
          ${desc}<br/>
          <span style="opacity:0.6">${local}</span>
        </div>`);
        layersRef.current.push(marker);
      });
    }

    if (socialLayers.crises) {
      const points = isSP
        ? [[-23.112, -47.242, "Crise de Abastecimento/Saneamento Detectada", "Jardim Morada do Sol"]]
        : [[-22.94, -42.97, "Protesto por Falta de Médicos", "Itaipuaçu"]];
      points.forEach(([lat, lng, desc, local]) => {
        const c = L.circle([lat as number, lng as number], {
          radius: 400,
          color: "#FF5C5C",
          fillColor: "#FF5C5C",
          fillOpacity: 0.22,
          weight: 2,
        }).addTo(map);
        c.bindTooltip(`<div style="font-family:JetBrains Mono,monospace;font-size:11px;background:#0E0E0E;color:#FF5C5C;border:1px solid #FF5C5C;padding:6px 10px;">
          <b>🔴 ALERTA DE CRISE</b><br/>
          ${desc}<br/>
          <span style="opacity:0.6">${local}</span>
        </div>`);
        layersRef.current.push(c);
      });
    }

    if (socialLayers.influenciadores) {
      const points = isSP
        ? [[-23.075, -47.23, "Líder Comunitário Marcos (Regina)", "@marcos_indaiatuba"], [-23.089, -47.221, "Prof. Cláudia (Opinião)", "@claudia_educa"]]
        : [[-22.932, -42.992, "Líder Itaipuaçu Carla", "@carla_itaipu"], [-22.912, -42.824, "Influencer Político Local", "@marica_opiniao"]];
      points.forEach(([lat, lng, desc, handle]) => {
        const icon = L.divIcon({
          className: "custom-marker",
          html: `<div style="
            width:12px;height:12px;background:#BD40FA;
            border:2px solid #fff;transform:rotate(45deg);
            box-shadow:0 0 10px #BD40FA;
            cursor:pointer;
          "></div>`,
          iconSize: [12, 12],
          iconAnchor: [6, 6],
        });
        const marker = L.marker([lat as number, lng as number], { icon }).addTo(map);
        marker.bindTooltip(`<div style="font-family:JetBrains Mono,monospace;font-size:11px;background:#0E0E0E;color:#BD40FA;border:1px solid #BD40FA;padding:6px 10px;">
          <b>🟣 INFLUENCIADOR LOCAL</b><br/>
          ${desc}<br/>
          <span style="color:#58FF3A">${handle}</span>
        </div>`);
        layersRef.current.push(marker);
      });
    }

    if (socialLayers.campanha) {
      // Não há fonte persistida de atividades de campanha nesta camada ainda.
      // Coordenadas fixas de demonstração não podem aparecer como operação real.
      const points: Array<[number, number, string, string]> = [];
      points.forEach(([lat, lng, desc, endereco]) => {
        const icon = L.divIcon({
          className: "custom-marker",
          html: `<div style="
            width:14px;height:14px;background:#FFFFFF;
            border:2px solid #58FF3A;
            box-shadow:0 0 10px #FFFFFF;
            cursor:pointer;
          "></div>`,
          iconSize: [14, 14],
          iconAnchor: [7, 7],
        });
        const marker = L.marker([lat as number, lng as number], { icon }).addTo(map);
        marker.bindTooltip(`<div style="font-family:JetBrains Mono,monospace;font-size:11px;background:#0E0E0E;color:#FFFFFF;border:1px solid #FFFFFF;padding:6px 10px;">
          <b>⚪ ATIVIDADE DE CAMPANHA</b><br/>
          ${desc}<br/>
          <span style="opacity:0.6">${endereco}</span>
        </div>`);
        layersRef.current.push(marker);
      });
    }

    // ── POIs (Pontos de Interesse) ──
    if (pois && poiCategories) {
      const activePois = pois.filter(p => {
        // Mapeamento simples de categoria POI para a chave do toggle
        const cat = p.categoria?.toLowerCase() || "";
        if (cat.includes("igreja") || cat.includes("religião") || cat.includes("templo") || cat.includes("place_of_worship")) return poiCategories["igreja"];
        if (cat.includes("escola") || cat.includes("school") || cat.includes("education")) return poiCategories["escola"];
        if (cat.includes("mercado") || cat.includes("supermarket") || cat.includes("shop")) return poiCategories["mercado"];
        if (cat.includes("saúde") || cat.includes("hospital") || cat.includes("clinic") || cat.includes("health")) return poiCategories["saude"];
        return false;
      });

      activePois.forEach((poi) => {
        const iconHtml = `<div style="
            width:10px;height:10px;background:#B0C4FF;
            border:1px solid #FFFFFF;border-radius:50%;
            box-shadow:0 0 6px #B0C4FF;
          "></div>`;
        
        const icon = L.divIcon({
          className: "custom-marker",
          html: iconHtml,
          iconSize: [10, 10],
          iconAnchor: [5, 5],
        });
        const marker = L.marker([poi.lat, poi.lng], { icon }).addTo(map);
        marker.bindTooltip(`<div style="font-family:JetBrains Mono,monospace;font-size:11px;background:#0E0E0E;color:#FFFFFF;border:1px solid #B0C4FF;padding:4px 8px;">
          <b>${poi.nome}</b><br/>
          <span style="opacity:0.6;font-size:9px;">${(poi.categoria ?? "SEM CATEGORIA").toUpperCase()}</span>
        </div>`);
        layersRef.current.push(marker);
      });
    }
  }

  return <div ref={mapRef} className="absolute inset-0" style={{ background: "#050505" }} />;
}
