import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  AlertTriangle,
  BarChart3,
  Database,
  MapPinned,
  Megaphone,
  Shield,
  Target,
  TrendingUp,
  Users,
} from "lucide-react";
import { DataQualityBadge } from "~/components/ui/DataQualityBadge";
import { ExplicabilidadeModal, ExplicabilidadeTrigger } from "~/components/ui/ExplicabilidadeModal";
import { useTerritoriosReais } from "~/hooks/useTerritoriosReais";
import { getScoreColor, NOTA_METODOLOGICA } from "~/lib/scores";

function ScoreCard({ label, value, invert = false }: { label: string; value: number; invert?: boolean }) {
  const color = getScoreColor(invert ? 100 - value : value);
  return (
    <div className="bg-surface border border-surface-border p-3">
      <div className="flex justify-between text-[9px] font-mono uppercase">
        <span className="text-outline">{label}</span>
        <strong style={{ color }}>{value.toFixed(1)}</strong>
      </div>
      <div className="h-1 bg-surface-border mt-2">
        <div className="h-1" style={{ width: `${value}%`, backgroundColor: color }} />
      </div>
    </div>
  );
}

function EmptyState({ children }: { children: string }) {
  return <p className="p-4 border border-surface-border text-[10px] text-outline font-mono uppercase">{children}</p>;
}

function DiagnosticoPage() {
  const { territorios, loading, error } = useTerritoriosReais(100);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [explainOpen, setExplainOpen] = useState(false);

  useEffect(() => {
    if (!selectedId && territorios[0]) setSelectedId(territorios[0].id);
  }, [selectedId, territorios]);

  const territorio = territorios.find((item) => item.id === selectedId) ?? territorios[0] ?? null;

  if (loading) {
    return (
      <div className="h-[calc(100vh-6rem)] bg-[#050505] flex items-center justify-center">
        <div className="w-12 h-12 border-2 border-primary border-t-transparent animate-spin" />
      </div>
    );
  }

  if (!territorio) {
    return (
      <div className="h-[calc(100vh-6rem)] bg-[#050505] flex items-center justify-center">
        <div className="border border-warning/40 bg-[#0E0E0E] p-8 max-w-lg text-center">
          <AlertTriangle className="w-8 h-8 text-warning mx-auto mb-3" />
          <h1 className="text-primary font-bold uppercase">Diagnóstico aguardando scores</h1>
          <p className="text-outline font-mono text-xs mt-2">{error ?? "Execute o cálculo de scores da campanha para liberar o diagnóstico."}</p>
        </div>
      </div>
    );
  }

  const negativeIssues = territorio.localIssues.filter((issue) => issue.sentiment === "negativo");
  const themes = [...new Set(territorio.localIssues.map((issue) => issue.theme))];

  return (
    <div className="flex flex-col gap-4 h-[calc(100vh-6rem)] overflow-hidden font-mono text-xs">
      <header className="flex justify-between items-center bg-[#0E0E0E] border border-surface-border px-4 py-3">
        <div className="flex items-center gap-3">
          <MapPinned className="w-5 h-5 text-primary" />
          <div>
            <h1 className="text-headline-md text-primary uppercase">Diagnóstico Territorial</h1>
            <p className="text-[9px] text-outline uppercase">Dados reais consolidados por território</p>
          </div>
        </div>
        <select
          value={territorio.id}
          onChange={(event) => setSelectedId(event.target.value)}
          className="bg-[#050505] border border-surface-border px-3 py-2 text-on-surface outline-none focus:border-primary min-w-[240px]"
        >
          {territorios.map((item) => <option key={item.id} value={item.id}>{item.name} - {item.state}</option>)}
        </select>
      </header>

      <div className="flex-1 overflow-y-auto grid grid-cols-12 gap-4 pr-1">
        <div className="col-span-12 lg:col-span-4 space-y-4">
          <section className="bg-[#0E0E0E] border border-primary p-4">
            <div className="flex justify-between border-b border-primary/30 pb-2 mb-3">
              <h2 className="text-label-caps text-primary font-bold">RESUMO ESTRATÉGICO</h2>
              <span className="text-[9px] text-primary border border-primary/30 px-2 py-0.5">PRIORIDADE {String(territorio.priorityLevel ?? "observar").toUpperCase()}</span>
            </div>
            <div className="space-y-2">
              <p className="flex justify-between"><span className="text-outline">Território</span><strong>{territorio.name}</strong></p>
              <p className="flex justify-between"><span className="text-outline">Eleitores</span><strong className="text-primary">{territorio.voters.toLocaleString("pt-BR") || "Não informado"}</strong></p>
              <p className="flex justify-between"><span className="text-outline">Votos analisados</span><strong>{territorio.votes.toLocaleString("pt-BR") || "Não informado"}</strong></p>
              <div className="grid grid-cols-2 gap-2 pt-2">
                <ScoreCard label="IOC" value={territorio.ioc} />
                <ScoreCard label="IAT" value={territorio.iat} />
                <ScoreCard label="RISCO" value={territorio.risk} invert />
                <ScoreCard label="PRIORIDADE" value={territorio.priorityScore} />
              </div>
              <ExplicabilidadeTrigger onClick={() => setExplainOpen(true)} />
            </div>
          </section>

          <section className="bg-[#0E0E0E] border border-surface-border p-4">
            <div className="flex gap-2 items-center border-b border-surface-border pb-2 mb-3">
              <Users className="w-4 h-4 text-primary" /><h2 className="text-label-caps text-primary">COBERTURA DE DADOS</h2>
            </div>
            <DataQualityBadge sources={territorio.dataSources} />
            <div className="grid grid-cols-2 gap-2 mt-3">
              <div className="bg-surface p-2"><span className="text-outline block">POPULAÇÃO</span><strong>{territorio.population?.toLocaleString("pt-BR") ?? "Pendente"}</strong></div>
              <div className="bg-surface p-2"><span className="text-outline block">CONFIANÇA</span><strong className="text-primary">{territorio.confidenceScore}/100</strong></div>
            </div>
          </section>

          <section className="bg-[#0E0E0E] border border-surface-border p-4">
            <div className="flex gap-2 items-center border-b border-surface-border pb-2 mb-3">
              <BarChart3 className="w-4 h-4 text-primary" /><h2 className="text-label-caps text-primary">INDICADORES ELEITORAIS</h2>
            </div>
            <ScoreCard label="Concorrência observável" value={territorio.competition} invert />
            <div className="mt-2 bg-surface p-3 flex justify-between"><span className="text-outline">CVP projetado</span><strong className="text-primary">R$ {territorio.cvp.toFixed(2)}</strong></div>
          </section>
        </div>

        <div className="col-span-12 lg:col-span-4 space-y-4">
          <section className="bg-[#0E0E0E] border border-critical/30 p-4">
            <div className="flex gap-2 items-center border-b border-critical/20 pb-2 mb-3">
              <AlertTriangle className="w-4 h-4 text-critical" /><h2 className="text-label-caps text-critical">DORES LOCAIS OBSERVADAS</h2>
            </div>
            <div className="space-y-2">
              {negativeIssues.length ? negativeIssues.map((issue) => (
                <article key={issue.id} className="bg-critical/5 border-l-2 border-critical p-3">
                  <div className="flex justify-between"><strong className="text-critical uppercase">{issue.theme}</strong><span className="text-critical">URGÊNCIA {issue.urgency}/10</span></div>
                  <p className="text-on-surface mt-1">{issue.title}</p>
                  <p className="text-outline mt-1">{issue.summary}</p>
                </article>
              )) : <EmptyState>Nenhuma dor local negativa registrada para este território.</EmptyState>}
            </div>
          </section>

          <section className="bg-[#0E0E0E] border border-surface-border p-4">
            <div className="flex gap-2 items-center border-b border-surface-border pb-2 mb-3">
              <TrendingUp className="w-4 h-4 text-primary" /><h2 className="text-label-caps text-primary">TEMAS OBSERVADOS</h2>
            </div>
            {themes.length ? themes.map((theme, index) => (
              <div key={theme} className="flex gap-3 p-2 bg-surface border border-surface-border mb-2">
                <strong className="text-primary">{index + 1}º</strong><span className="uppercase">{theme}</span>
              </div>
            )) : <EmptyState>Execute a varredura de notícias para identificar temas locais.</EmptyState>}
          </section>

          <section className="bg-[#0E0E0E] border border-surface-border p-4">
            <div className="flex gap-2 items-center border-b border-surface-border pb-2 mb-3">
              <Shield className="w-4 h-4 text-warning" /><h2 className="text-label-caps text-warning">RISCOS OBSERVADOS</h2>
            </div>
            {territorio.riskFactors.map((factor) => (
              <div key={factor.label} className="p-2 bg-warning/5 border border-warning/10 mb-2 flex justify-between">
                <span>{factor.label}</span><strong className="text-warning">{factor.value}</strong>
              </div>
            ))}
          </section>
        </div>

        <div className="col-span-12 lg:col-span-4 space-y-4">
          <section className="bg-[#0E0E0E] border border-primary p-4">
            <div className="flex gap-2 items-center border-b border-primary/30 pb-2 mb-3">
              <Target className="w-4 h-4 text-primary" /><h2 className="text-label-caps text-primary">AÇÃO PRIORITÁRIA</h2>
            </div>
            <p className="bg-primary/5 border-l-2 border-primary p-3 text-on-surface leading-relaxed">{territorio.recommendedAction}</p>
          </section>

          <section className="bg-[#0E0E0E] border border-surface-border p-4">
            <div className="flex gap-2 items-center border-b border-surface-border pb-2 mb-3">
              <Megaphone className="w-4 h-4 text-primary" /><h2 className="text-label-caps text-primary">RECOMENDAÇÕES GERADAS</h2>
            </div>
            {territorio.recommendations.length ? territorio.recommendations.map((item) => (
              <article key={item.id} className="bg-surface border border-surface-border p-3 mb-2">
                <strong className="text-primary uppercase">{item.title}</strong>
                <p className="text-on-surface-variant mt-1">{item.action}</p>
              </article>
            )) : <EmptyState>Nenhuma recomendação gerada para este território.</EmptyState>}
          </section>

          <section className="bg-[#0E0E0E] border border-surface-border p-4">
            <div className="flex gap-2 items-center border-b border-surface-border pb-2 mb-3">
              <Database className="w-4 h-4 text-outline" /><h2 className="text-label-caps text-outline">RASTREABILIDADE</h2>
            </div>
            <p className="text-[9px] text-outline leading-relaxed">{NOTA_METODOLOGICA}</p>
            <p className="text-[9px] text-primary mt-3">ÚLTIMO CÁLCULO: {territorio.lastUpdated}</p>
          </section>
        </div>
      </div>

      <ExplicabilidadeModal isOpen={explainOpen} onClose={() => setExplainOpen(false)} score={territorio} sources={territorio.dataSources} />
    </div>
  );
}

export const Route = createFileRoute("/diagnostico/")({ component: DiagnosticoPage });
