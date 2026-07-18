import { useState } from "react";
import {
  X,
  Sparkles,
  AlertTriangle,
  Target,
  Database,
  Scale,
  CheckCircle2,
  Info,
  BarChart3,
} from "lucide-react";
import {
  type TerritoryScore,
  type FactorItem,
  getScoreColor,
  getPriorityColor,
  getConfidenceColor,
  getRiskColor,
  NOTA_METODOLOGICA,
  NOTA_DADOS_SIMULADOS,
} from "~/lib/scores";
import { type DataSource, SOURCE_STATUS_COLORS, isSimulatedData } from "~/lib/dataQuality";
import { normalizeDataSources } from "~/lib/dataQuality";

// ─── TIPOS ────────────────────────────────────────────────────────────────────

interface ExplicabilidadeModalProps {
  isOpen: boolean;
  onClose: () => void;
  score: TerritoryScore;
  sources: DataSource[];
}

// ─── HELPERS ─────────────────────────────────────────────────────────────────

function ScoreBar({
  label,
  value,
  color,
}: {
  label: string;
  value: number;
  color?: string;
}) {
  const c = color || getScoreColor(value);
  return (
    <div>
      <div className="flex justify-between items-center mb-1">
        <span className="text-[9px] text-on-surface-variant uppercase tracking-wider font-mono">
          {label}
        </span>
        <span className="text-[10px] font-bold font-mono" style={{ color: c }}>
          {value}/100
        </span>
      </div>
      <div className="h-1 bg-surface-border w-full">
        <div
          className="h-1 transition-all duration-700"
          style={{
            width: `${value}%`,
            backgroundColor: c,
            boxShadow: `0 0 6px ${c}55`,
          }}
        />
      </div>
    </div>
  );
}

function FactorRow({ factor }: { factor: FactorItem }) {
  const c = getScoreColor(factor.value);
  return (
    <div className="p-2.5 bg-surface-subtle border border-surface-border space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] text-on-surface font-mono font-bold">{factor.label}</span>
        <div className="flex items-center gap-2">
          <span className="text-[9px] text-on-surface-variant font-mono">
            Peso: {Math.round(factor.weight * 100)}%
          </span>
          <span className="text-[10px] font-bold font-mono" style={{ color: c }}>
            {factor.value}
          </span>
        </div>
      </div>
      <div className="h-0.5 bg-surface-border w-full">
        <div
          className="h-0.5"
          style={{ width: `${factor.value}%`, backgroundColor: c }}
        />
      </div>
      <p className="text-[9px] text-on-surface-variant font-mono">{factor.description}</p>
    </div>
  );
}

// ─── MODAL PRINCIPAL ──────────────────────────────────────────────────────────

export function ExplicabilidadeModal({
  isOpen,
  onClose,
  score,
  sources,
}: ExplicabilidadeModalProps) {
  const [tab, setTab] = useState<"oportunidade" | "risco">("oportunidade");
  const safeSources = normalizeDataSources(sources);
  const simulated = isSimulatedData(safeSources);

  if (!isOpen) return null;

  const prioridadeCor = getPriorityColor(score.priorityLevel);
  const confidenceCor = getConfidenceColor(score.confidenceLevel);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#050505]/85 backdrop-blur-sm p-4"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        className="bg-[#0A0A0A] border border-primary/30 w-full max-w-2xl max-h-[90vh] flex flex-col"
        style={{ boxShadow: "0 0 40px rgba(88,255,58,0.12)" }}
      >
        {/* ── Header ── */}
        <div className="flex items-center justify-between p-4 border-b border-surface-border shrink-0">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-primary" />
            <span className="text-[10px] text-primary font-mono font-bold uppercase tracking-wider">
              Por que o Radar recomendou isso?
            </span>
          </div>
          <button
            id="btn-fechar-explicabilidade"
            onClick={onClose}
            className="text-on-surface-variant hover:text-primary transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* ── Body (scrollável) ── */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">

          {/* 1. Território e Recomendação */}
          <div className="p-3 border border-primary/20 bg-primary/3 space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[9px] text-outline uppercase tracking-wider font-mono mb-0.5">
                  Território analisado
                </p>
                <p className="text-sm font-bold text-on-surface font-mono">{score.name}</p>
              </div>
              <span
                className="text-[9px] font-bold font-mono uppercase px-2 py-1 border shrink-0"
                style={{
                  color: prioridadeCor,
                  backgroundColor: `${prioridadeCor}12`,
                  borderColor: `${prioridadeCor}35`,
                }}
              >
                PRIORIDADE {(score.priorityLevel ?? "N/D").toUpperCase()}
              </span>
            </div>
            <div className="border-t border-surface-border pt-2 flex items-start gap-2">
              <Target className="w-3 h-3 text-primary shrink-0 mt-0.5" />
              <p className="text-[10px] text-on-surface font-mono leading-relaxed">
                <strong className="text-primary">Ação recomendada: </strong>
                {score.recommendedAction}
              </p>
            </div>
          </div>

          {/* 2. Scores gerais */}
          <div>
            <p className="text-[9px] text-outline uppercase tracking-wider font-mono mb-2 flex items-center gap-1">
              <BarChart3 className="w-3 h-3" /> Scores consolidados
            </p>
            <div className="space-y-2.5">
              <ScoreBar label="Score de Oportunidade" value={score.opportunityScore} />
              <ScoreBar
                label="Score de Risco Político"
                value={score.riskScore}
                color={getRiskColor(score.riskScore)}
              />
              <ScoreBar label="Afinidade Temática" value={score.thematicAffinityScore} />
              <ScoreBar label="Força dos Concorrentes" value={score.competitorScore} color={getRiskColor(score.competitorScore)} />
              <ScoreBar label="Capacidade de Execução" value={score.executionScore} />
              <div className="pt-1 border-t border-surface-border">
                <ScoreBar
                  label="★ Score de Prioridade Final"
                  value={score.priorityScore}
                  color={prioridadeCor}
                />
              </div>
            </div>
          </div>

          {/* 3. Fatores detalhados — tabs */}
          <div>
            <div className="flex items-center gap-1 mb-3">
              <button
                id="btn-tab-oportunidade"
                onClick={() => setTab("oportunidade")}
                className="px-3 py-1.5 text-[9px] font-mono font-bold uppercase tracking-wider border transition-all"
                style={
                  tab === "oportunidade"
                    ? { backgroundColor: "rgba(88,255,58,0.1)", borderColor: "#58FF3A", color: "#58FF3A" }
                    : { backgroundColor: "transparent", borderColor: "#2A2A2A", color: "#64748B" }
                }
              >
                Fatores de Oportunidade
              </button>
              <button
                id="btn-tab-risco"
                onClick={() => setTab("risco")}
                className="px-3 py-1.5 text-[9px] font-mono font-bold uppercase tracking-wider border transition-all"
                style={
                  tab === "risco"
                    ? { backgroundColor: "rgba(239,68,68,0.08)", borderColor: "#EF4444", color: "#EF4444" }
                    : { backgroundColor: "transparent", borderColor: "#2A2A2A", color: "#64748B" }
                }
              >
                Fatores de Risco
              </button>
            </div>

            <div className="space-y-1.5">
              {(tab === "oportunidade" ? score.opportunityFactors : score.riskFactors).map(
                (factor, i) => (
                  <FactorRow key={i} factor={factor} />
                )
              )}
            </div>
          </div>

          {/* 4. Tema primário + concorrente */}
          <div className="grid grid-cols-2 gap-3">
            <div className="p-3 border border-surface-border bg-surface-subtle">
              <p className="text-[9px] text-outline uppercase tracking-wider font-mono mb-1.5">
                Tema principal
              </p>
              <p className="text-xs font-bold text-primary font-mono">{score.primaryTheme}</p>
              <div className="flex flex-wrap gap-1 mt-1.5">
                {score.secondaryThemes.map((t) => (
                  <span
                    key={t}
                    className="text-[8px] px-1.5 py-0.5 font-mono border"
                    style={{
                      color: "#58FF3A",
                      backgroundColor: "rgba(88,255,58,0.05)",
                      borderColor: "rgba(88,255,58,0.2)",
                    }}
                  >
                    {t}
                  </span>
                ))}
              </div>
            </div>
            {score.topCompetitor && (
              <div className="p-3 border border-surface-border bg-surface-subtle">
                <p className="text-[9px] text-outline uppercase tracking-wider font-mono mb-1.5">
                  Principal adversário
                </p>
                <p className="text-xs font-bold text-on-surface font-mono">{score.topCompetitor}</p>
                <p className="text-[9px] text-on-surface-variant font-mono mt-1">
                  Score de força: {score.competitorScore}/100
                </p>
              </div>
            )}
          </div>

          {/* 5. Grau de confiança */}
          <div
            className="p-3 border space-y-2"
            style={{
              backgroundColor: `${confidenceCor}06`,
              borderColor: `${confidenceCor}25`,
            }}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" style={{ color: confidenceCor }} />
                <span
                  className="text-[10px] font-mono font-bold uppercase tracking-wider"
                  style={{ color: confidenceCor }}
                >
                  Grau de Confiança: {score.confidenceLevel}
                </span>
              </div>
              <span className="text-[11px] font-bold font-mono" style={{ color: confidenceCor }}>
                {score.confidenceScore}/100
              </span>
            </div>
            <div className="h-1 bg-surface-border">
              <div
                className="h-1"
                style={{
                  width: `${score.confidenceScore}%`,
                  backgroundColor: confidenceCor,
                }}
              />
            </div>
          </div>

          {/* 6. Fontes */}
          <div>
            <div className="flex items-center gap-1.5 mb-2">
              <Database className="w-3 h-3 text-outline" />
              <p className="text-[9px] text-outline uppercase tracking-wider font-mono font-bold">
                Fontes utilizadas · Última atualização: {score.lastUpdated}
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {safeSources.map((s) => {
                const cor = SOURCE_STATUS_COLORS[s.status];
                return (
                  <span
                    key={s.id}
                    className="text-[8px] px-2 py-1 font-mono border"
                    style={{
                      color: cor,
                      backgroundColor: `${cor}10`,
                      borderColor: `${cor}30`,
                    }}
                    title={s.note}
                  >
                    {s.type} · {s.status}
                  </span>
                );
              })}
            </div>
          </div>

          {/* 7. Nota sobre dados simulados */}
          {simulated && (
            <div className="flex items-start gap-2 p-2.5 border border-on-surface-variant/15 bg-on-surface-variant/5">
              <Info className="w-3 h-3 text-on-surface-variant shrink-0 mt-0.5" />
              <p className="text-[9px] text-on-surface-variant font-mono leading-relaxed">
                {NOTA_DADOS_SIMULADOS}
              </p>
            </div>
          )}

          {/* 8. Riscos identificados */}
          {score.riskScore >= 50 && (
            <div className="flex items-start gap-2 p-2.5 border border-yellow-500/20 bg-yellow-500/4">
              <AlertTriangle className="w-3 h-3 text-yellow-400 shrink-0 mt-0.5" />
              <p className="text-[9px] text-yellow-300/80 font-mono leading-relaxed">
                Score de risco elevado ({score.riskScore}/100). Verifique os fatores de risco antes de alocar recursos.
                Considere validar narrativas no Sinal Verde.
              </p>
            </div>
          )}

          {/* 9. Nota metodológica */}
          <div className="flex items-start gap-2 p-2.5 border border-surface-border bg-surface-subtle">
            <Scale className="w-3 h-3 text-outline shrink-0 mt-0.5" />
            <p className="text-[8px] text-on-surface-variant/50 font-mono leading-relaxed">
              {NOTA_METODOLOGICA}
            </p>
          </div>
        </div>

        {/* ── Footer ── */}
        <div className="p-3 border-t border-surface-border shrink-0 flex items-center justify-between">
          <span className="text-[9px] text-on-surface-variant font-mono uppercase tracking-wider">
            Radar Eleitoral IA · Análise estratégica
          </span>
          <button
            id="btn-fechar-explicabilidade-footer"
            onClick={onClose}
            className="px-4 py-1.5 border border-primary text-primary hover:bg-primary hover:text-[#050505] transition-all font-mono text-[9px] font-bold uppercase tracking-wider"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── BOTÃO DE TRIGGER ─────────────────────────────────────────────────────────

interface ExplicabilidadeTriggerProps {
  onClick: () => void;
  id?: string;
  variant?: "default" | "ghost";
}

export function ExplicabilidadeTrigger({
  onClick,
  id = "btn-por-que-radar",
  variant = "default",
}: ExplicabilidadeTriggerProps) {
  return (
    <button
      id={id}
      onClick={onClick}
      className={`flex items-center gap-1.5 font-mono text-[9px] font-bold uppercase tracking-wider transition-all ${
        variant === "ghost"
          ? "text-primary hover:text-primary/80"
          : "px-3 py-1.5 border border-primary/40 text-primary hover:bg-primary/10"
      }`}
    >
      <Sparkles className="w-3 h-3" />
      Por que o Radar recomendou isso?
    </button>
  );
}
