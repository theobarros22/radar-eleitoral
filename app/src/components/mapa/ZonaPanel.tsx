import { AlertTriangle, Crosshair, TrendingUp } from "lucide-react";
import type { ScoreSnapshot } from "~/hooks/useScoreSnapshots";
import { DataQualityBadge } from "~/components/ui/DataQualityBadge";
import { DATA_SOURCES } from "~/lib/dataQuality";

function scoreColor(v: number): string {
  if (v >= 75) return "#58FF3A";
  if (v >= 50) return "#FFB800";
  if (v >= 25) return "#FF8C00";
  return "#FF5C5C";
}

export function ZonaPanel({ snapshot }: { snapshot: ScoreSnapshot }) {
  const componentes = snapshot.componentes_json || {};
  const evidencias = snapshot.evidencias_json || {};
  const limitacoes = evidencias.limitacoes || [];

  const metrics = [
    { label: "IOC", value: snapshot.ioc ?? 0, suffix: "" },
    { label: "IAT", value: snapshot.iat ?? 0, suffix: "%" },
    { label: "CVP", value: snapshot.cvp ?? 0, suffix: "" },
    { label: "RISCO", value: snapshot.risco ?? 0, suffix: "%" },
    { label: "SCORE", value: snapshot.score_prioridade ?? 0, suffix: "" },
  ];

  return (
    <div className="space-y-4">
      <div className="border-b border-surface-border pb-3">
        <span className="px-2 py-0.5 text-[10px] font-bold tracking-widest border border-primary text-primary bg-primary/10">
          ZONA ELEITORAL {snapshot.territorio_id}
        </span>
        <p className="text-on-surface font-bold text-xl mt-2">Zona {snapshot.territorio_id}</p>
        <p className="text-on-surface-variant text-base">Motor Territorial v1</p>
      </div>

      {/* Confiança */}
      <div className="bg-surface-subtle border border-surface-border p-3">
        <div className="flex justify-between items-center mb-1">
          <span className="text-[10px] font-bold uppercase tracking-widest text-on-surface-variant">Confiança do Score</span>
          <span className="text-sm font-bold font-mono text-on-surface">{snapshot.confianca.toFixed(1)}/100</span>
        </div>
        <div className="w-full h-1.5 bg-[#1A1A1A]">
          <div className="h-full transition-all duration-500" style={{
            width: `${Math.max(0, Math.min(100, snapshot.confianca))}%`,
            background: snapshot.confianca >= 70 ? "#58FF3A" : snapshot.confianca >= 40 ? "#FFB800" : "#FF5C5C"
          }} />
        </div>
        {snapshot.confianca < 40 && (
          <p className="text-[10px] text-[#FF5C5C] mt-2 flex items-center gap-1">
            <AlertTriangle className="w-3 h-3" />
            Confiança baixa. Recomenda-se precaução na estratégia.
          </p>
        )}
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

      {/* Componentes JSON */}
      <div className="bg-surface-subtle border border-surface-border p-3 space-y-2">
        <span className="text-[9px] text-outline uppercase font-mono font-bold block">COMPONENTES</span>
        <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
          <div>
            <span className="text-on-surface-variant">Pool Votos: </span>
            <span className="text-on-surface">{componentes.pool_votos_projetado?.toLocaleString("pt-BR") || "-"}</span>
          </div>
          <div>
            <span className="text-on-surface-variant">Share Suavizado: </span>
            <span className="text-on-surface">
              {componentes.share_suavizado ? `${(componentes.share_suavizado * 100).toFixed(1)}%` : "-"}
            </span>
          </div>
          <div>
            <span className="text-on-surface-variant">HHI (Concorrência): </span>
            <span className="text-on-surface">{componentes.hhi?.toFixed(2) || "-"}</span>
          </div>
          <div>
            <span className="text-on-surface-variant">Eleitores: </span>
            <span className="text-on-surface">{componentes.eleitores?.toLocaleString("pt-BR") || "-"}</span>
          </div>
        </div>
      </div>

      {/* Limitações */}
      {limitacoes.length > 0 && (
        <div className="border border-dashed border-[#FF5C5C]/30 bg-[#FF5C5C]/10 p-3 space-y-2">
          <span className="text-[9px] text-[#FF5C5C] font-bold uppercase tracking-wider flex items-center gap-1 font-mono">
            <AlertTriangle className="w-3 h-3" /> LIMITAÇÕES DE DADOS
          </span>
          <ul className="list-disc list-inside text-[11px] text-outline leading-relaxed space-y-1">
            {limitacoes.map((lim: string, idx: number) => (
              <li key={idx}>{lim}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Data Quality Badge */}
      <div className="pt-2">
        <DataQualityBadge sources={[DATA_SOURCES.tse]} />
      </div>

    </div>
  );
}
