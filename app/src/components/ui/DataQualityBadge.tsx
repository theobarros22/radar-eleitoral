import {
  type DataSource,
  SOURCE_STATUS_COLORS,
  SOURCE_STATUS_BG,
  isSimulatedData,
  normalizeDataSources,
} from "~/lib/dataQuality";
import { Database, Clock, Globe, AlertTriangle, CheckCircle2 } from "lucide-react";

interface DataQualityBadgeProps {
  sources: DataSource[];
  compact?: boolean;    // Se true, exibe apenas dots coloridos
  className?: string;
}

const STATUS_ICON: Record<string, React.ElementType> = {
  Atualizado:    CheckCircle2,
  Parcial:       Clock,
  Desatualizado: AlertTriangle,
  Simulado:      Database,
  Pendente:      Globe,
};

// ─── MODO COMPACTO (apenas dots) ─────────────────────────────────────────────
function CompactBadge({ sources }: { sources: DataSource[] }) {
  const safeSources = normalizeDataSources(sources);
  const simulated = isSimulatedData(safeSources);
  return (
    <div className="flex items-center gap-1.5">
      {simulated && (
        <span
          className="text-[8px] font-bold font-mono uppercase tracking-wider px-1.5 py-0.5 border"
          style={{
            color: SOURCE_STATUS_COLORS["Simulado"],
            backgroundColor: SOURCE_STATUS_BG["Simulado"],
            borderColor: `${SOURCE_STATUS_COLORS["Simulado"]}30`,
          }}
        >
          SIMULADO
        </span>
      )}
      <div className="flex items-center gap-0.5">
        {safeSources.slice(0, 4).map((s) => (
          <div
            key={s.id}
            title={`${s.name} · ${s.status}`}
            className="w-1.5 h-1.5 rounded-full"
            style={{ backgroundColor: SOURCE_STATUS_COLORS[s.status] }}
          />
        ))}
        {safeSources.length > 4 && (
          <span className="text-[8px] text-on-surface-variant font-mono ml-0.5">
            +{safeSources.length - 4}
          </span>
        )}
      </div>
    </div>
  );
}

// ─── MODO COMPLETO ────────────────────────────────────────────────────────────
function FullBadge({ sources }: { sources: DataSource[] }) {
  const safeSources = normalizeDataSources(sources);
  const simulated = isSimulatedData(safeSources);

  return (
    <div className="space-y-2">
      {/* Cabeçalho */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <Database className="w-3 h-3 text-outline" />
          <span className="text-[9px] text-outline uppercase tracking-wider font-mono font-bold">
            Fontes de Dados
          </span>
        </div>
        {simulated && (
          <span
            className="text-[8px] font-bold font-mono uppercase tracking-wider px-1.5 py-0.5 border"
            style={{
              color: SOURCE_STATUS_COLORS["Simulado"],
              backgroundColor: SOURCE_STATUS_BG["Simulado"],
              borderColor: `${SOURCE_STATUS_COLORS["Simulado"]}30`,
            }}
          >
            SIMULADO
          </span>
        )}
      </div>

      {/* Lista de fontes */}
      <div className="space-y-1.5">
        {safeSources.map((source) => {
          const cor = SOURCE_STATUS_COLORS[source.status];
          const bg = SOURCE_STATUS_BG[source.status];
          const Icon = STATUS_ICON[source.status] ?? Database;

          return (
            <div
              key={source.id}
              className="flex items-start gap-2 p-2 border"
              style={{ backgroundColor: bg, borderColor: `${cor}20` }}
            >
              <Icon className="w-3 h-3 shrink-0 mt-0.5" style={{ color: cor }} />
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[9px] text-on-surface font-mono font-bold truncate">
                    {source.name}
                  </span>
                  <span
                    className="text-[8px] font-mono font-bold shrink-0 uppercase"
                    style={{ color: cor }}
                  >
                    {source.status}
                  </span>
                </div>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="text-[8px] text-on-surface-variant font-mono">
                    Atualizado: {source.lastUpdate}
                  </span>
                  <span className="text-on-surface-variant/30 text-[8px]">·</span>
                  <span className="text-[8px] text-on-surface-variant font-mono truncate">
                    {source.coverage}
                  </span>
                </div>
                {source.note && (
                  <p className="text-[8px] text-on-surface-variant/60 font-mono mt-0.5 leading-relaxed">
                    {source.note}
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Nota de dados simulados */}
      {simulated && (
        <p className="text-[8px] text-on-surface-variant/40 font-mono leading-relaxed">
          Dados simulados para demonstração. Estrutura preparada para integração com fontes reais.
        </p>
      )}
    </div>
  );
}

// ─── COMPONENTE PRINCIPAL ─────────────────────────────────────────────────────
export function DataQualityBadge({
  sources,
  compact = false,
  className = "",
}: DataQualityBadgeProps) {
  if (compact) {
    return (
      <div className={className}>
        <CompactBadge sources={sources} />
      </div>
    );
  }
  return (
    <div className={className}>
      <FullBadge sources={sources} />
    </div>
  );
}
