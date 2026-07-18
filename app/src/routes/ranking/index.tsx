import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  ArrowUpDown,
  Minus,
  Search,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Trophy,
} from "lucide-react";
import { ExplicabilidadeModal } from "~/components/ui/ExplicabilidadeModal";
import { DataQualityBadge } from "~/components/ui/DataQualityBadge";
import { useTerritoriosReais } from "~/hooks/useTerritoriosReais";
import { getConfidenceColor, getPriorityColor } from "~/lib/scores";

type SortField = "pos" | "name" | "zone" | "ioc" | "iat" | "cvp" | "risk" | "priorityScore" | "votes";
type SortDirection = "asc" | "desc";

function scoreClass(value: number, invert = false) {
  const normalized = invert ? 100 - value : value;
  if (normalized >= 80) return "text-positive";
  if (normalized >= 60) return "text-primary";
  if (normalized >= 40) return "text-warning";
  return "text-critical";
}

function classBadge(classification: string) {
  const styles: Record<string, string> = {
    OURO: "bg-primary/20 text-primary border-primary/40",
    PRATA: "bg-on-surface/10 text-on-surface border-on-surface/20",
    BRONZE: "bg-warning/15 text-warning border-warning/30",
    OBSERVAR: "bg-critical/15 text-critical border-critical/30",
  };
  return styles[classification] ?? styles.OBSERVAR;
}

function formatVotes(value: number) {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}k`;
  return value.toLocaleString("pt-BR");
}

function RankingPage() {
  const { territorios, loading, error } = useTerritoriosReais(100);
  const [search, setSearch] = useState("");
  const [sortField, setSortField] = useState<SortField>("priorityScore");
  const [sortDirection, setSortDirection] = useState<SortDirection>("desc");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const selected = territorios.find((territorio) => territorio.id === selectedId) ?? null;
  const sorted = useMemo(() => {
    const term = search.trim().toLowerCase();
    const filtered = territorios.filter((territorio) => (territorio.name || "").toLowerCase().includes(term));
    return filtered
      .sort((a, b) => {
        const left = sortField === "pos" ? territorios.indexOf(a) : a[sortField];
        const right = sortField === "pos" ? territorios.indexOf(b) : b[sortField];
        if (left === right) return 0;
        return (left ?? 0) < (right ?? 0)
          ? sortDirection === "asc" ? -1 : 1
          : sortDirection === "asc" ? 1 : -1;
      })
      .map((territorio, index) => ({ ...territorio, pos: index + 1 }));
  }, [search, sortDirection, sortField, territorios]);

  const counts = useMemo(
    () => ({
      OURO: territorios.filter((territorio) => territorio.classification === "OURO").length,
      PRATA: territorios.filter((territorio) => territorio.classification === "PRATA").length,
      BRONZE: territorios.filter((territorio) => territorio.classification === "BRONZE").length,
      OBSERVAR: territorios.filter((territorio) => territorio.classification === "OBSERVAR").length,
    }),
    [territorios]
  );

  const handleSort = (field: SortField) => {
    if (field === sortField) setSortDirection((direction) => direction === "asc" ? "desc" : "asc");
    else {
      setSortField(field);
      setSortDirection("desc");
    }
  };

  if (loading) {
    return (
      <div className="h-[calc(100vh-6rem)] bg-[#050505] flex items-center justify-center border border-surface-border">
        <div className="p-8 border border-primary/30 bg-[#0E0E0E] text-center">
          <div className="w-12 h-12 border-2 border-primary border-t-transparent animate-spin mx-auto mb-4" />
          <span className="text-label-caps text-primary tracking-widest">CARREGANDO RANKING REAL...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 h-[calc(100vh-6rem)]">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-headline-lg text-primary uppercase tracking-tighter">Ranking Territorial</h1>
          <p className="text-data-sm text-on-surface-variant opacity-60 uppercase">
            SCORE TERRITORIAL REAL // {territorios.length} TERRITÓRIOS
          </p>
        </div>
        <div className="flex items-center gap-3">
          {territorios[0] && <DataQualityBadge sources={territorios[0].dataSources} compact />}
          <div className="flex items-center gap-2 bg-surface-low border border-surface-border px-3 py-1.5">
            <Search className="w-4 h-4 text-outline" />
            <input
              className="bg-transparent text-data-sm text-primary focus:outline-none w-48 font-mono"
              placeholder="BUSCAR TERRITÓRIO..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-4">
        {Object.entries(counts).map(([label, count]) => (
          <div key={label} className="bg-[#0E0E0E] border border-surface-border p-4 flex items-center justify-between">
            <div>
              <p className="text-label-caps text-[10px] text-outline">{label}</p>
              <p className="text-display-lg text-primary">{count}</p>
            </div>
            <Trophy className="w-8 h-8 text-primary opacity-20" />
          </div>
        ))}
      </div>

      <div className="flex-1 bg-[#0E0E0E] border border-surface-border overflow-auto">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-surface-low border-b border-surface-border z-10 font-mono">
            <tr>
              {[
                ["#", "pos"], ["TERRITÓRIO", "name"], ["ZONA", "zone"], ["IOC", "ioc"], ["IAT", "iat"],
                ["CVP", "cvp"], ["RISCO", "risk"], ["SCORE", "priorityScore"], ["CLASSE", "pos"],
                ["TREND", "pos"], ["VOTOS", "votes"], ["PRIORIDADE", "priorityScore"], ["CONFIANÇA", "priorityScore"],
                ["EXPLICAÇÃO", "pos"],
              ].map(([label, field]) => (
                <th
                  key={label}
                  onClick={() => handleSort(field as SortField)}
                  className="text-label-caps text-[10px] text-outline px-4 py-3 text-left cursor-pointer hover:text-primary"
                >
                  <span className="flex items-center gap-1">{label}<ArrowUpDown className="w-3 h-3" /></span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sorted.map((territorio) => {
              const priorityColor = getPriorityColor(territorio.priorityLevel);
              const confidenceColor = getConfidenceColor(territorio.confidenceLevel);
              return (
                <tr key={territorio.id} className="border-b border-surface-border/50 hover:bg-surface-high/50">
                  <td className="px-4 py-3 text-primary font-bold font-mono">{String(territorio.pos).padStart(2, "0")}</td>
                  <td className="px-4 py-3 font-bold">{territorio.name}</td>
                  <td className="px-4 py-3 font-mono">{territorio.zone ?? "MUN."}</td>
                  <td className={`px-4 py-3 font-bold font-mono ${scoreClass(territorio.ioc)}`}>{territorio.ioc.toFixed(1)}</td>
                  <td className={`px-4 py-3 font-bold font-mono ${scoreClass(territorio.iat)}`}>{territorio.iat.toFixed(1)}</td>
                  <td className="px-4 py-3 font-bold font-mono">R$ {territorio.cvp.toFixed(2)}</td>
                  <td className={`px-4 py-3 font-bold font-mono ${scoreClass(territorio.risk, true)}`}>{territorio.risk.toFixed(1)}</td>
                  <td className={`px-4 py-3 text-data-lg font-mono ${scoreClass(territorio.priorityScore)}`}>{territorio.priorityScore.toFixed(1)}</td>
                  <td className="px-4 py-3"><span className={`text-[10px] px-2 py-0.5 border ${classBadge(territorio.classification)}`}>{territorio.classification}</span></td>
                  <td className="px-4 py-3">
                    {territorio.priorityScore >= 60 ? <TrendingUp className="w-4 h-4 text-positive" /> : territorio.priorityScore >= 40 ? <Minus className="w-4 h-4 text-outline" /> : <TrendingDown className="w-4 h-4 text-critical" />}
                  </td>
                  <td className="px-4 py-3 font-mono">{formatVotes(territorio.votes)}</td>
                  <td className="px-4 py-3"><span className="text-[9px] font-bold font-mono" style={{ color: priorityColor }}>{territorio.priorityLevel}</span></td>
                  <td className="px-4 py-3"><span className="text-[9px] font-bold font-mono" style={{ color: confidenceColor }}>{territorio.confidenceScore}/100</span></td>
                  <td className="px-4 py-3">
                    <button onClick={() => setSelectedId(territorio.id)} className="flex items-center gap-1 text-[8px] text-primary font-mono font-bold uppercase">
                      <Sparkles className="w-3 h-3" /> Por quê?
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!sorted.length && <div className="p-12 text-center text-outline font-mono">NENHUM SCORE TERRITORIAL CALCULADO</div>}
      </div>

      <p className="text-[9px] text-on-surface-variant/50 font-mono text-center uppercase">
        {error ? `FALHA DE SINCRONIZAÇÃO: ${error}` : "DADOS REAIS DISPONÍVEIS NO SUPABASE · SEM PREENCHIMENTO SIMULADO"}
      </p>

      {selected && (
        <ExplicabilidadeModal
          isOpen={!!selectedId}
          onClose={() => setSelectedId(null)}
          score={selected}
          sources={selected.dataSources}
        />
      )}
    </div>
  );
}

export const Route = createFileRoute("/ranking/")({ component: RankingPage });
