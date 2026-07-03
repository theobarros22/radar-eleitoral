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
import { supabase } from "~/lib/supabase";
import L from "~/lib/leaflet-global";
// NÃO importar "leaflet.markercluster" estaticamente: o plugin espera o global
// `L` no momento em que seu módulo é avaliado. Como o routeTree importa as rotas
// de forma estática, esse import rodaria no startup (antes de qualquer coisa
// definir window.L) e quebraria o app INTEIRO com "L is not defined". Carregamos
// o plugin dinamicamente abaixo, já com globalThis.L definido por leaflet-global.
import { DataQualityBadge } from "~/components/ui/DataQualityBadge";
import { DATA_SOURCES } from "~/lib/dataQuality";
import { FeedNoticias } from "~/components/radar/FeedNoticias";
import { useEspectro, type IdeologiaZona } from "~/hooks/useEspectro";

type Classificacao = "OURO" | "PRATA" | "BRONZE" | "OBSERVAR";
type CamadaKey = "ioc" | "iat" | "risco" | "score";
type ViewMode = "scores" | "noticias" | "espectro" | "ambos";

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

function LeafletMap({
  locais,
  noticias,
  selectedLocal,
  selectedNoticia,
  onSelectLocal,
  onSelectNoticia,
  camadaAtiva,
  showHeatmap,
  viewMode,
  temasAtivos,
  socialLayers,
  centerCoords,
  isSP,
  campanha,
  zonas,
}: {
  locais: LocalVotacaoEnriquecido[];
  noticias: NoticiaLocal[];
  selectedLocal: string | number | null;
  selectedNoticia: string | null;
  onSelectLocal: (id: string | number) => void;
  onSelectNoticia: (id: string) => void;
  camadaAtiva: CamadaKey;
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
}) {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);
  const layersRef = useRef<any[]>([]);
  // Plugin de clustering carregado sob demanda (ver nota no import do topo).
  const [clusterPluginReady, setClusterPluginReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    // globalThis.L já está definido (leaflet-global) antes de o plugin avaliar.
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
    // Espera o plugin de cluster antes de criar o mapa (updateLayers usa
    // L.markerClusterGroup logo na inicialização).
    if (!clusterPluginReady) return;
    if (!mapRef.current) return;

    // Prevent initializing twice on same container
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
      .addAttribution('&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>')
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

  // Recenter map dynamically when locations list changes
  useEffect(() => {
    if (!mapInstanceRef.current || locais.length === 0) return;
    const validLocs = locais.filter((l) => l.lat && l.lng && l.lat !== 0 && l.lng !== 0);
    if (validLocs.length === 0) return;
    const centerLat = validLocs.reduce((sum, l) => sum + l.lat, 0) / validLocs.length;
    const centerLng = validLocs.reduce((sum, l) => sum + l.lng, 0) / validLocs.length;
    mapInstanceRef.current.setView([centerLat, centerLng], 12);
  }, [locais]);

  // Recenter when local selected
  useEffect(() => {
    if (!mapInstanceRef.current || !selectedLocal) return;
    const loc = locais.find((l) => l.id === selectedLocal);
    if (loc && loc.lat && loc.lng) {
      mapInstanceRef.current.setView([loc.lat, loc.lng], 14);
    }
  }, [selectedLocal, locais]);

  // Recenter when news/pain selected
  useEffect(() => {
    if (!mapInstanceRef.current || !selectedNoticia) return;
    const not = noticias.find((n) => n.id === selectedNoticia);
    if (not && not.lat && not.lng) {
      mapInstanceRef.current.setView([not.lat, not.lng], 14);
    }
  }, [selectedNoticia, noticias]);

  useEffect(() => {
    if (!mapInstanceRef.current) return;
    updateLayers(mapInstanceRef.current);
  }, [camadaAtiva, selectedLocal, selectedNoticia, showHeatmap, viewMode, temasAtivos, locais, noticias, socialLayers, centerCoords, zonas]);

  function updateLayers(map: any) {
    layersRef.current.forEach((l) => map.removeLayer(l));
    layersRef.current = [];

    // ── Locais de votação (quadrados) ──
    if (viewMode === "scores" || viewMode === "ambos") {
      // Clustering: campanhas grandes tem centenas/milhares de locais; sem
      // agrupamento o navegador trava renderizando um marker por local.
      const clusterGroup = (L as any).markerClusterGroup({
        maxClusterRadius: 60,
        disableClusteringAtZoom: 16,
        spiderfyOnMaxZoom: true,
        showCoverageOnHover: false,
      });

      locais.forEach((local) => {
        const value = local[camadaAtiva];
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
            ${camadaAtiva.toUpperCase()}: <span style="color:${color};font-weight:bold">${value}</span><br/>
            <span style="opacity:0.6">${local.eleitores.toLocaleString("pt-BR")} eleitores</span>
          </div>`,
          { direction: "top", offset: [0, -8], className: "leaflet-tooltip-custom" }
        );

        clusterGroup.addLayer(marker);
      });

      clusterGroup.addTo(map);
      layersRef.current.push(clusterGroup);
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
        // Encontra a zona do local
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

        // Raio de influência da notícia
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

        // Marcador diamante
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
      const points = isSP
        ? [[-23.09, -47.22, "Comitê Central Natthalia 77", "Rua XV de Novembro, Centro"], [-23.108, -47.236, "Ação de Adesivaço e Panfletagem", "Av. Francisco de Paula Leite"]]
        : [[-22.911, -42.822, "Comitê Central", "Av. Amaral Peixoto, Centro"], [-22.931, -42.981, "Ponto de Apoio Itaipuaçu", "Rua 36"]];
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
  }

  return <div ref={mapRef} className="absolute inset-0" style={{ background: "#050505" }} />;
}

// ── Detail Panel: Local de Votação ───────────────────────────
function LocalPanel({
  local,
  noticiasProximas,
  onSelectNoticia,
  onGerarEstrategia,
}: {
  local: LocalVotacaoEnriquecido;
  noticiasProximas: NoticiaLocal[];
  onSelectNoticia: (id: string) => void;
  onGerarEstrategia: (local: LocalVotacaoEnriquecido) => void;
}) {
  const metrics = [
    { label: "IOC", value: local.ioc, suffix: "" },
    { label: "IAT", value: local.iat, suffix: "%" },
    { label: "CVP", value: local.cvp, suffix: "" },
    { label: "RISCO", value: local.risco, suffix: "%" },
    { label: "SCORE", value: local.score, suffix: "" },
  ];

  // 1. Temas predominantes
  const temasPredominantes = useMemo(() => {
    const counts: Record<string, number> = {};
    noticiasProximas.forEach((n) => {
      counts[n.tema] = (counts[n.tema] ?? 0) + 1;
    });
    const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    if (sorted.length === 0) return "Saúde Pública / Educação";
    return sorted
      .slice(0, 2)
      .map(([tema]) => tema.charAt(0).toUpperCase() + tema.slice(1).replace("_", " "))
      .join(", ");
  }, [noticiasProximas]);

  // 2. Narrativa e ação sugeridas baseadas na dor principal próxima
  const sugestoes = useMemo(() => {
    const principalDor = noticiasProximas.find((n) => n.sentimento === "negativo");
    if (!principalDor) {
      return {
        narrativa: "Foco em modernização dos serviços locais, transparência na saúde e infraestrutura digital.",
        acao: "Ação de caminhada com lideranças do comércio local e distribuição de panfletos sobre ID Digital.",
      };
    }

    const tema = principalDor.tema.toLowerCase();
    if (tema.includes("saude") || tema.includes("médicos")) {
      return {
        narrativa: "Descentralização do atendimento médico primário e redução de filas de consulta com telessaúde.",
        acao: "Visita ao posto de saúde do bairro e gravação de vídeo curto demonstrando a urgência de médicos especialistas.",
      };
    }
    if (tema.includes("infraestrutura") || tema.includes("asfalto") || tema.includes("saneamento")) {
      return {
        narrativa: "Pavimentação asfáltica imediata de vias estruturais e saneamento integrado para escoamento pluvial.",
        acao: "Caminhada de fiscalização nas ruas com maiores problemas, gravando depoimento de moradores locais.",
      };
    }
    if (tema.includes("segurança")) {
      return {
        narrativa: "Zeladoria urbana com reforço de iluminação em LED e monitoramento integrado via comércios.",
        acao: "Reunião de segurança comunitária com comerciantes locais para debater policiamento e patrulha integrada.",
      };
    }

    return {
      narrativa: `Gestão integrada e fortalecimento dos serviços locais no atendimento de ${principalDor.tema.replace("_", " ")}.`,
      acao: `Agenda de escuta de demandas no bairro para colher propostas de ${principalDor.tema.replace("_", " ")}.`,
    };
  }, [noticiasProximas]);

  return (
    <div className="space-y-4">
      <div className="border-b border-surface-border pb-3">
        <span className="px-2 py-0.5 text-[10px] font-bold tracking-widest"
          style={{ color: CLASS_COLORS[local.classificacao], border: `1px solid ${CLASS_COLORS[local.classificacao]}` }}>
          {local.classificacao}
        </span>
        <p className="text-on-surface font-bold text-xl mt-2">{local.nome}</p>
        <p className="text-on-surface-variant text-base">{local.bairro}</p>
        <p className="text-data-sm text-on-surface-variant font-mono mt-1 opacity-60">
          {local.lat.toFixed(4)}, {local.lng.toFixed(4)}
        </p>
      </div>

      <div className="bg-surface-subtle border border-surface-border p-3">
        <div className="flex items-center gap-2 mb-1">
          <Users className="w-4 h-4 text-primary" />
          <span className="text-label-caps text-on-surface-variant" style={{ fontSize: "10px" }}>ELEITORES ESTIMADOS</span>
        </div>
        <p className="text-3xl font-bold text-on-surface font-mono">{local.eleitores.toLocaleString("pt-BR")}</p>
      </div>

      {/* Índices */}
      <div className="space-y-2">
        {metrics.map((m) => {
          const color = m.label === "RISCO"
            ? m.value < 20 ? "#58FF3A" : m.value < 40 ? "#FFB800" : "#FF5C5C"
            : scoreColor(m.value > 10 ? m.value : m.value * 10);
          const pct = m.label === "CVP" ? Math.min(m.value * 10, 100) : m.value;
          return (
            <div key={m.label} className="bg-surface-subtle border border-surface-border p-2">
              <div className="flex justify-between items-center mb-1">
                <span className="text-data-sm text-on-surface-variant">{m.label}</span>
                <span className="text-sm font-bold font-mono" style={{ color }}>
                  {m.label === "CVP" ? `R$ ${m.value.toFixed(2)}` : m.value}{m.suffix}
                </span>
              </div>
              <div className="w-full h-1 bg-[#1A1A1A]">
                <div className="h-full transition-all duration-500" style={{ width: `${pct}%`, background: color }} />
              </div>
            </div>
          );
        })}
      </div>

      {/* Temas Predominantes */}
      <div className="bg-surface-subtle border border-surface-border p-3 space-y-1">
        <span className="text-[9px] text-outline uppercase font-mono font-bold block">TEMAS PREDOMINANTES</span>
        <p className="text-xs text-on-surface font-bold font-mono">{temasPredominantes}</p>
      </div>

      {/* Dores Locais */}
      {noticiasProximas.length > 0 && (
        <div className="space-y-2">
          <span className="text-[9px] text-outline uppercase font-mono font-bold block">DORES LOCAIS NESTA REGIÃO</span>
          <div className="space-y-1.5 max-h-32 overflow-y-auto">
            {noticiasProximas.map((n) => {
              const tema = getTema(n.tema);
              return (
                <button
                  key={n.id}
                  onClick={() => onSelectNoticia(n.id)}
                  className="w-full text-left p-2 border border-surface-border hover:border-primary/50 transition-colors bg-[#050505]"
                  style={{ borderLeftColor: tema.cor, borderLeftWidth: 3 }}
                >
                  <div className="flex items-center gap-1.5 mb-1 text-[9px] font-mono">
                    <span style={{ color: tema.cor }}>{tema.label.toUpperCase()}</span>
                    <span style={{ color: SENTIMENTO_CORES[n.sentimento] }}>
                      {n.sentimento === "negativo" ? "▼ CRÍTICO" : "▲ POSITIVO"}
                    </span>
                  </div>
                  <p className="text-[11px] text-on-surface line-clamp-1">{n.titulo}</p>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Narrativa Sugerida */}
      <div className="p-3 border border-dashed border-primary/20 bg-primary/5 space-y-1">
        <span className="text-[9px] text-primary font-bold uppercase tracking-wider block font-mono">NARRATIVA SUGERIDA</span>
        <p className="text-[11px] text-outline leading-relaxed">{sugestoes.narrativa}</p>
      </div>

      {/* Ação Sugerida */}
      <div className="p-3 border border-dashed border-primary/20 bg-primary/5 space-y-1">
        <span className="text-[9px] text-primary font-bold uppercase tracking-wider block font-mono">AÇÃO SUGERIDA</span>
        <p className="text-[11px] text-outline leading-relaxed">{sugestoes.acao}</p>
      </div>

      {/* Data Quality Badge */}
      <div className="pt-2">
        <DataQualityBadge sources={[DATA_SOURCES.tse]} />
      </div>

      <button
        onClick={() => onGerarEstrategia(local)}
        className="w-full border border-primary text-primary py-2 text-label-caps tracking-widest text-xs hover:bg-primary hover:text-background transition-all font-bold uppercase"
        style={{ boxShadow: "0 0 10px rgba(88, 255, 58, 0.15)" }}
      >
        GERAR ESTRATÉGIA PARA ESTE TERRITÓRIO
      </button>
    </div>
  );
}

// ── Detail Panel: Notícia ────────────────────────────────────
function NoticiaPanel({ noticia }: { noticia: NoticiaLocal }) {
  const tema = getTema(noticia.tema);

  return (
    <div className="space-y-4">
      <div className="p-3 border" style={{ borderColor: tema.cor + "40", background: tema.corBg }}>
        <div className="flex items-center gap-2 mb-2">
          <div className="w-4 h-4 rotate-45" style={{ background: tema.cor }} />
          <span className="text-label-caps tracking-widest" style={{ color: tema.cor, fontSize: "11px" }}>
            {tema.label.toUpperCase()}
          </span>
        </div>
        <p className="text-on-surface font-bold">{noticia.titulo}</p>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="bg-surface-subtle border border-surface-border p-2">
          <p className="text-[10px] text-on-surface-variant mb-0.5">SENTIMENTO</p>
          <p className="text-sm font-bold" style={{ color: SENTIMENTO_CORES[noticia.sentimento] }}>
            {noticia.sentimento === "negativo" ? "▼ NEGATIVO" : noticia.sentimento === "positivo" ? "▲ POSITIVO" : "● NEUTRO"}
          </p>
        </div>
        <div className="bg-surface-subtle border border-surface-border p-2">
          <p className="text-[10px] text-on-surface-variant mb-0.5">URGÊNCIA</p>
          <div className="flex items-center gap-1">
            <p className="text-sm font-bold font-mono" style={{ color: noticia.urgencia >= 8 ? "#FF5C5C" : noticia.urgencia >= 5 ? "#FFB800" : "#58FF3A" }}>
              {noticia.urgencia}/10
            </p>
            <div className="flex-1 h-1.5 bg-[#1A1A1A]">
              <div className="h-full" style={{
                width: `${noticia.urgencia * 10}%`,
                background: noticia.urgencia >= 8 ? "#FF5C5C" : noticia.urgencia >= 5 ? "#FFB800" : "#58FF3A"
              }} />
            </div>
          </div>
        </div>
      </div>

      <div className="bg-surface-subtle border border-surface-border p-3">
        <p className="text-[10px] text-on-surface-variant mb-1">RESUMO</p>
        <p className="text-sm text-on-surface">{noticia.resumo}</p>
      </div>

      <div className="space-y-2 text-sm">
        <div className="flex justify-between">
          <span className="text-on-surface-variant">Fonte</span>
          <span className="text-on-surface">{noticia.fonte}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-on-surface-variant">Bairro</span>
          <span className="text-on-surface">{noticia.bairro}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-on-surface-variant">Data</span>
          <span className="text-on-surface font-mono">{noticia.dataPublicacao}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-on-surface-variant">Coordenadas</span>
          <span className="text-on-surface font-mono text-xs">{noticia.lat.toFixed(4)}, {noticia.lng.toFixed(4)}</span>
        </div>
      </div>

      <div className="border p-3" style={{ borderColor: tema.cor + "30", boxShadow: `0 0 10px ${tema.corGlow}` }}>
        <p className="text-label-caps mb-2" style={{ color: tema.cor, fontSize: "10px" }}>AÇÃO RECOMENDADA</p>
        {noticia.sentimento === "negativo" ? (
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" style={{ color: tema.cor }} />
            <p className="text-sm text-on-surface">
              Dor detectada em <b>{noticia.bairro}</b>. Criar conteúdo de proposta para {tema.label.toLowerCase()} e direcionar tráfego pago segmentado para eleitores deste raio.
            </p>
          </div>
        ) : (
          <div className="flex items-start gap-2">
            <TrendingUp className="w-4 h-4 shrink-0 mt-0.5" style={{ color: tema.cor }} />
            <p className="text-sm text-on-surface">
              Oportunidade em <b>{noticia.bairro}</b>. Associar candidato ao avanço em {tema.label.toLowerCase()} — repost + presença local.
            </p>
          </div>
        )}
      </div>

      <button className="w-full border text-xs py-2 text-label-caps tracking-widest hover:bg-surface-high transition-all"
        style={{ borderColor: tema.cor + "60", color: tema.cor }}>
        CRIAR CONTEÚDO PARA ESTA DOR
      </button>
    </div>
  );
}

// ── Main Page ────────────────────────────────────────────────
function MapaPage() {
  const { campanha, loading: loadingCampanha } = useCampanha();
  const { locais, loading: loadingLocais } = useLocaisVotacao(campanha?.id ?? null, campanha?.sg_uf ?? null);
  const [varrendo, setVarrendo] = useState(false);
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const { noticias, loading: loadingNoticias } = useInteligencia(campanha?.id ?? null, campanha?.sg_uf ?? null, refreshTrigger);

  const [selectedLocalId, setSelectedLocalId] = useState<string | number | null>(null);
  const [selectedNoticiaId, setSelectedNoticiaId] = useState<string | null>(null);
  const [camadaAtiva, setCamadaAtiva] = useState<CamadaKey>("ioc");
  const [showHeatmap, setShowHeatmap] = useState(true);
  const [showControls, setShowControls] = useState(true);
  const [viewMode, setViewMode] = useState<ViewMode>("ambos");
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

  // Estados para o Modal de Estratégia por IA do Território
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

  // Notícias próximas ao local selecionado (raio ~2km aprox)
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

  if (loadingCampanha || loadingLocais || loadingNoticias) {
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

      {/* ── Map ── */}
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
        />

        {/* HUD Top Bar & Search */}
        <div className="absolute top-4 left-4 right-4 bg-[#0E0E0E]/90 border border-surface-border px-4 py-2 flex flex-col md:flex-row md:items-center justify-between gap-4 z-[1000]" style={{ backdropFilter: "blur(8px)" }}>
          <div className="flex flex-wrap items-center gap-6">
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 bg-primary animate-pulse" style={{ boxShadow: "0 0 6px rgba(88,255,58,0.5)" }} />
              <span className="text-label-caps text-primary" style={{ fontSize: "10px" }}>MAPA TÁTICO</span>
            </div>
            <span className="text-data-sm text-on-surface-variant">
              LOCAIS: <span className="text-on-surface font-bold">{locais.length}</span>
            </span>
            <span className="text-data-sm text-on-surface-variant">
              ALERTAS: <span className="text-[#FF5C5C] font-bold">{negativas}</span>
            </span>

            {/* View mode toggle */}
            <div className="flex border border-surface-border">
              {(["scores", "noticias", "espectro", "ambos"] as ViewMode[]).map((m) => (
                <button
                  key={m}
                  onClick={() => setViewMode(m)}
                  className={`px-2 py-0.5 text-[10px] font-mono tracking-wider transition-colors ${
                    viewMode === m ? "bg-primary text-[#050505] font-bold" : "text-on-surface-variant hover:text-on-surface"
                  }`}
                >
                  {m === "scores" ? "SCORES" : m === "noticias" ? "DORES" : m === "espectro" ? "ESPECTRO" : "AMBOS"}
                </button>
              ))}
            </div>

            {/* Ideologia Badge */}
            {ideologiaMun && (
              <div className="flex items-center gap-2 border border-surface-border px-3 py-1 bg-[#050505]">
                <div className="w-2 h-2 rounded-full" style={{ background: ideologiaCor(ideologiaMun.indice) }} />
                <span className="text-[10px] font-mono text-on-surface">
                  {ideologiaMun.nm_municipio} é <span className="font-bold" style={{ color: ideologiaCor(ideologiaMun.indice) }}>
                    {ideologiaMun.classificacao}
                  </span>
                  <span className="text-on-surface-variant ml-1">
                    (índice {ideologiaMun.indice > 0 ? "+" : ""}{ideologiaMun.indice.toFixed(2)})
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
              {(viewMode === "scores" || viewMode === "ambos") && (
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
              <p className="text-label-caps text-on-surface-variant mb-2" style={{ fontSize: "9px" }}>CALOR SOCIAL (TERRITÓRIO DIGITAL)</p>
              <div className="space-y-1.5">
                {[
                  { key: "ist", label: "🔥 INTEL. SOCIAL (IST)", color: "#FF5C5C" },
                  { key: "conteudo", label: "🟢 CONTEÚDO", color: "#58FF3A" },
                  { key: "engajamento", label: "🔵 ENGAJAMENTO", color: "#3A9BFF" },
                  { key: "eventos", label: "🟡 EVENTOS", color: "#FFB800" },
                  { key: "crises", label: "🔴 CRISES", color: "#FF5C5C" },
                  { key: "influenciadores", label: "🟣 INFLUENCE", color: "#BD40FA" },
                  { key: "campanha", label: "⚪ CAMPANHA", color: "#FFFFFF" },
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
            </div>
          )}
        </div>

        {/* Search has been merged into the HUD Top Bar above to prevent layout overlapping */}

        {/* Legend */}
        <div className="absolute bottom-4 left-4 bg-[#0E0E0E]/90 border border-surface-border px-3 py-2 z-[1000] flex items-center gap-4"
          style={{ backdropFilter: "blur(8px)" }}>
          <div className="flex items-center gap-1.5">
            <div className="w-2.5 h-2.5 bg-on-surface-variant" />
            <span className="text-[10px] text-on-surface-variant">Local de votação</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-2.5 h-2.5 rotate-45 bg-on-surface-variant" />
            <span className="text-[10px] text-on-surface-variant">Dor/notícia local</span>
          </div>
        </div>
      </div>

      {/* ── Right Sidebar ── */}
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
                {selectedLocal ? "DETALHES DO LOCAL" : selectedNoticia ? "INTELIGÊNCIA LOCAL" : "RADAR DE DORES"}
              </p>
              {!selectedLocal && !selectedNoticia && (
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
              VOLTAR ×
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

            {/* Inteligência Social Territorial (IST) Widget */}
            <div className="border border-primary/20 bg-surface-subtle p-3 space-y-2">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-primary" />
                <span className="text-[10px] text-primary uppercase font-mono font-bold tracking-widest">RANKING DE BAIRROS POR ISC (IST)</span>
              </div>
              <p className="text-[10px] text-on-surface-variant leading-relaxed">
                Ranking de insatisfação comunitária calculada (Índice Social Comunitário - ISC). Bairros com maior score exigem atenção urgente.
              </p>
              <div className="space-y-1.5">
                {(cidadeBase?.toLowerCase().includes("niter")
                  ? [
                      { rank: 1, bairro: "Fonseca", isc: 89, cor: "#FF5C5C", obs: "Pavimentação & Iluminação" },
                      { rank: 2, bairro: "Centro", isc: 81, cor: "#FF5C5C", obs: "População de Rua & Roubos" },
                      { rank: 3, bairro: "Icaraí", isc: 72, cor: "#FFB800", obs: "Trânsito & Segurança" },
                      { rank: 4, bairro: "Santa Rosa", isc: 68, cor: "#FFB800", obs: "Vagas em Creches" },
                      { rank: 5, bairro: "Pendotiba", isc: 62, cor: "#58FF3A", obs: "Transporte Coletivo" },
                    ]
                  : cidadeBase?.toLowerCase().includes("maric") || !isSP
                  ? [
                      { rank: 1, bairro: "Itaipuaçu", isc: 85, cor: "#FF5C5C", obs: "Água & Transporte" },
                      { rank: 2, bairro: "Inoã", isc: 78, cor: "#FFB800", obs: "Saneamento & Buracos" },
                      { rank: 3, bairro: "Ponta Negra", isc: 70, cor: "#FFB800", obs: "Policiamento & Lixo" },
                      { rank: 4, bairro: "Centro", isc: 65, cor: "#FFB800", obs: "Trânsito & Saúde" },
                    ]
                  : [
                      { rank: 1, bairro: "Jardim Morada do Sol", isc: 92, cor: "#FF5C5C", obs: "Falta de Médicos" },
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
              <p className="text-label-caps text-on-surface-variant mb-2" style={{ fontSize: "10px" }}>ÚLTIMOS ALERTAS</p>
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
                      {n.sentimento === "negativo" ? "▼" : n.sentimento === "positivo" ? "▲" : "●"}
                    </span>
                    <span className="text-[10px] text-on-surface-variant ml-auto font-mono">URG {n.urgencia}</span>
                  </div>
                  <p className="text-sm text-on-surface group-hover:text-primary transition-colors line-clamp-2">{n.titulo}</p>
                  <p className="text-[11px] text-on-surface-variant mt-1">{n.bairro} · {n.fonte} · {n.dataPublicacao}</p>
                </button>
              );
            })}
          </div>
        )}
      </div>
      )}

      {/* Modal de Estratégia por IA do Território */}
      {selectedLocalForEstrategia && (
        <div className="fixed inset-0 z-[2000] flex items-center justify-center bg-[#050505]/80 backdrop-blur-sm p-4 font-mono">
          <div className="border border-primary bg-[#0E0E0E] max-w-2xl w-full max-h-[85vh] flex flex-col justify-between" style={{ boxShadow: "0 0 30px rgba(88, 255, 58, 0.2)" }}>
            
            {/* Modal Header */}
            <div className="p-4 border-b border-surface-border bg-surface-low flex justify-between items-center">
              <span className="text-label-caps text-primary font-bold text-xs uppercase tracking-wider">
                [UPLINK IA] PLANO ESTRATÉGICO TERRITORIAL
              </span>
              <button 
                onClick={() => { setSelectedLocalForEstrategia(null); setIaEstrategia(null); }}
                className="text-on-surface hover:text-primary transition-colors text-sm font-bold"
              >
                FECHAR ×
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
                  <span className="text-label-caps text-primary tracking-widest text-xs animate-pulse">MAPEANDO ESTRATÉGIA LOCAL...</span>
                  <span className="text-outline text-[10px]">CRUZANDO DADOS SOCIOECONÔMICOS E COORDENADAS TÁTICAS...</span>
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
                    { title: "SEGMENTAÇÃO DIGITAL", content: iaEstrategia.segmentacao_digital },
                    { title: "DISCURSO COMÉRCIO", content: iaEstrategia.discurso_comercio },
                    { title: "MITIGAÇÃO DE RISCO", content: iaEstrategia.mitigacao_risco }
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
                      titulo: `Estratégia Local: ${selectedLocalForEstrategia.bairro}`,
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
