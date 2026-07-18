import { useState, useEffect, useRef } from "react";
import { supabase } from "~/lib/supabase";

/**
 * EspectroZona — camada de mapa ideológico por município/zona
 * Consome vw_indice_ideologico_municipio e vw_indice_ideologico_zona
 * Integra com instância Leaflet existente via ref
 */

export interface MunicipioEspectro {
  cd_municipio: number;
  nm_municipio: string;
  indice_ideologico: number | null; // negativo = esquerda, positivo = direita
  total_votos: number;
  partidos_distintos: number;
  lat?: number;
  lng?: number;
}

interface EspectroZonaProps {
  mapInstance: any; // instância L.Map
  visible: boolean;
}

// Cor baseada no índice ideológico (-5 = vermelho, 0 = roxo, +5 = azul)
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

// Centroides aproximados dos municípios PR mais relevantes
const CENTROIDES_PR: Record<number, [number, number]> = {
  75353: [-25.4289, -49.2671], // Curitiba
  75477: [-23.5028, -48.5583], // São José dos Pinhais → corrigido abaixo
  75434: [-25.5333, -49.1667], // São José dos Pinhais
  75280: [-25.4333, -49.2667], // Colombo
  75391: [-25.5500, -49.3500], // Araucária
  75264: [-25.7333, -49.4667], // Contenda
  75183: [-25.4000, -49.5500], // Campo Largo
  75167: [-25.0833, -50.1667], // Ponta Grossa
  75175: [-24.3070, -47.3330], // Paranaguá
  75140: [-25.7667, -53.0333], // Cascavel
  75109: [-23.3044, -51.1696], // Londrina
  75119: [-23.4200, -51.9300], // Maringá
  75155: [-25.0833, -50.1667], // Castro
};

export function EspectroZona({ mapInstance, visible }: EspectroZonaProps) {
  const [municipios, setMunicipios] = useState<MunicipioEspectro[]>([]);
  const [loading, setLoading] = useState(false);
  const layersRef = useRef<any[]>([]);

  useEffect(() => {
    if (!visible) return;
    setLoading(true);
    supabase
      .from("vw_indice_ideologico_municipio")
      .select("cd_municipio,nm_municipio,indice_ideologico,total_votos,partidos_distintos")
      .limit(399)
      .then(({ data, error }) => {
        if (!error && data) {
          setMunicipios(data as MunicipioEspectro[]);
        }
        setLoading(false);
      });
  }, [visible]);

  useEffect(() => {
    if (!mapInstance) return;

    // Limpar layers anteriores
    layersRef.current.forEach((l) => {
      try { mapInstance.removeLayer(l); } catch {}
    });
    layersRef.current = [];

    if (!visible || municipios.length === 0) return;

    // Importar L dinamicamente (já carregado na página do mapa)
    const L = (window as any).L;
    if (!L) return;

    municipios.forEach((m) => {
      const coords: [number, number] | undefined = CENTROIDES_PR[m.cd_municipio];
      if (!coords) return;

      const cor = ideologiaCor(m.indice_ideologico);
      const label = ideologiaLabel(m.indice_ideologico);
      const idx = m.indice_ideologico !== null ? m.indice_ideologico.toFixed(2) : "N/D";

      // Círculo proporcional ao total de votos
      const raio = Math.min(Math.sqrt(m.total_votos) * 4, 8000);

      const circle = L.circle(coords, {
        radius: raio,
        color: cor,
        fillColor: cor,
        fillOpacity: 0.25,
        weight: 1,
        interactive: true,
      }).addTo(mapInstance);

      circle.bindTooltip(
        `<div style="font-family:JetBrains Mono,monospace;font-size:11px;background:#0E0E0E;color:#E8E8E3;border:1px solid ${cor}60;padding:8px 12px;min-width:200px;">
          <div style="color:${cor};font-weight:bold;font-size:12px;margin-bottom:4px;">${m.nm_municipio}</div>
          <div style="display:flex;justify-content:space-between;margin-bottom:2px;">
            <span style="opacity:0.6">Espectro</span>
            <span style="color:${cor};font-weight:bold">${label}</span>
          </div>
          <div style="display:flex;justify-content:space-between;margin-bottom:2px;">
            <span style="opacity:0.6">Índice</span>
            <span style="font-weight:bold">${idx}</span>
          </div>
          <div style="display:flex;justify-content:space-between;margin-bottom:2px;">
            <span style="opacity:0.6">Votos</span>
            <span>${m.total_votos.toLocaleString("pt-BR")}</span>
          </div>
          <div style="display:flex;justify-content:space-between;">
            <span style="opacity:0.6">Partidos</span>
            <span>${m.partidos_distintos}</span>
          </div>
        </div>`,
        { direction: "top", offset: [0, -8], className: "leaflet-tooltip-custom" }
      );

      layersRef.current.push(circle);
    });
  }, [mapInstance, visible, municipios]);

  if (!visible) return null;
  if (loading) return null;

  return null; // Layers adicionados diretamente ao mapa
}

// Legenda standalone para o painel lateral
export function EspectroLegenda({ uf }: { uf?: string | null } = {}) {
  const items = [
    { cor: "#FF3A3A", label: "Extrema Esquerda" },
    { cor: "#FF7070", label: "Esquerda" },
    { cor: "#FFB0B0", label: "Centro-Esquerda" },
    { cor: "#BD40FA", label: "Centro" },
    { cor: "#B0C4FF", label: "Centro-Direita" },
    { cor: "#5C8AFF", label: "Direita" },
    { cor: "#1A40FF", label: "Extrema Direita" },
    { cor: "#555555", label: "Sem dados" },
  ];

  return (
    <div className="bg-surface-subtle border border-surface-border p-3 space-y-2">
      <p className="text-[9px] text-primary font-bold font-mono uppercase tracking-widest mb-2">
        ESPECTRO IDEOLÓGICO — MUNICÍPIOS {uf ?? ""}
      </p>
      <div className="grid grid-cols-2 gap-x-3 gap-y-1">
        {items.map((it) => (
          <div key={it.label} className="flex items-center gap-1.5">
            <div
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ background: it.cor, boxShadow: `0 0 4px ${it.cor}80` }}
            />
            <span className="text-[10px] text-on-surface-variant font-mono">{it.label}</span>
          </div>
        ))}
      </div>
      <p className="text-[9px] text-on-surface-variant font-mono opacity-50 mt-1">
        Índice ponderado pelos votos do histórico TSE. Fonte: TSE/Supabase.
      </p>
    </div>
  );
}
