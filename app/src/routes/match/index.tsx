import { createFileRoute } from "@tanstack/react-router";
import { useState, useMemo, useEffect } from "react";
import { GitCompare, ChevronDown } from "lucide-react";
import { useCampanha } from "~/hooks/useCampanha";
import { useScores } from "~/hooks/useScores";

function scoreColor(v: number) {
  if (v >= 80) return "text-positive";
  if (v >= 60) return "text-primary";
  if (v >= 40) return "text-warning";
  return "text-critical";
}

function MetricBar({ label, a, b }: { label: string; a: number; b: number }) {
  // Garantir limites 0-100
  const valA = Math.max(0, Math.min(100, a));
  const valB = Math.max(0, Math.min(100, b));
  return (
    <div className="mb-4">
      <div className="flex justify-between items-center mb-1">
        <span className={`text-data-sm font-bold font-mono ${scoreColor(a)}`}>{a.toFixed(1)}</span>
        <span className="text-label-caps text-[10px] text-outline">{label}</span>
        <span className={`text-data-sm font-bold font-mono ${scoreColor(b)}`}>{b.toFixed(1)}</span>
      </div>
      <div className="flex gap-1 h-2">
        <div className="flex-1 bg-surface-border relative overflow-hidden">
          <div className="absolute top-0 right-0 h-full bg-primary" style={{ width: `${valA}%` }} />
        </div>
        <div className="flex-1 bg-surface-border relative overflow-hidden">
          <div className="absolute top-0 left-0 h-full bg-warning" style={{ width: `${valB}%` }} />
        </div>
      </div>
    </div>
  );
}

function TerritoryCard({ t, side }: { t: any; side: "A" | "B" }) {
  const cor = side === "A" ? "border-primary" : "border-warning";
  const tag = side === "A" ? "text-primary bg-primary/10" : "text-warning bg-warning/10";
  
  if (!t) {
    return (
      <div className={`bg-[#0E0E0E] border ${cor} p-6 flex items-center justify-center h-64`}>
        <p className="text-data-sm text-outline font-mono">SELECIONE UM TERRITÓRIO</p>
      </div>
    );
  }

  return (
    <div className={`bg-[#0E0E0E] border ${cor} p-6 flex flex-col gap-4`}>
      <div className="flex justify-between items-start">
        <div>
          <p className="text-label-caps text-[10px] text-outline">TERRITÓRIO {side}</p>
          <h3 className="text-headline-md text-on-surface truncate max-w-[250px]">{t.nome}</h3>
          <p className="text-data-sm text-on-surface-variant font-mono">Zona {t.zona}</p>
        </div>
        <div className="text-right">
          <p className={`text-display-lg font-mono ${scoreColor(t.score)}`} style={t.score >= 80 ? { filter: "drop-shadow(0 0 8px rgba(88,255,58,0.6))" } : undefined}>
            {t.score.toFixed(0)}
          </p>
          <span className={`text-[10px] text-label-caps px-2 py-0.5 border ${tag}`}>{t.classe}</span>
        </div>
      </div>

      {/* Dados */}
      <div className="grid grid-cols-2 gap-2">
        <div className="bg-surface border border-surface-border p-2">
          <p className="text-label-caps text-[9px] text-outline uppercase">ELEITORES</p>
          <p className="text-data-sm text-on-surface font-bold font-mono">
            {t.dados.eleitores.toLocaleString("pt-BR")}
          </p>
        </div>
        <div className="bg-surface border border-surface-border p-2">
          <p className="text-label-caps text-[9px] text-outline uppercase">VOTOS VÁLIDOS</p>
          <p className="text-data-sm text-on-surface font-bold font-mono">
            {t.dados.votos_validos.toLocaleString("pt-BR")}
          </p>
        </div>
      </div>

      {/* Top partidos */}
      <div>
        <p className="text-label-caps text-[10px] text-outline mb-2">PARTIDO DA CAMPANHA VS PRINCIPAL CONCORRENTE</p>
        <div className="space-y-2">
          {t.top_partidos.map((p: any) => (
            <div key={p.sigla} className="flex items-center gap-2">
              <span className="text-data-sm text-on-surface w-16 font-mono">{p.sigla}</span>
              <div className="flex-1 h-1.5 bg-surface-border">
                <div className={`h-full ${side === "A" ? "bg-primary" : "bg-warning"}`} style={{ width: `${p.pct}%` }} />
              </div>
              <span className="text-data-sm text-on-surface-variant w-12 text-right font-mono">{p.pct.toFixed(1)}%</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function MatchPage() {
  const { campanha, loading: loadingCampanha } = useCampanha();
  const { scores, loading: loadingScores } = useScores({
    campanhaId: campanha?.id ?? null,
    limit: 100,
  });

  const [idA, setIdA] = useState<string>("");
  const [idB, setIdB] = useState<string>("");

  // Converter scores para formato amigável
  const mappedTerritorios = useMemo(() => {
    return scores.map((s) => {
      const municipioNome = s.cd_municipio === 58513 ? "Maricá/RJ" : s.cd_municipio === 64734 ? "Indaiatuba/SP" : `${s.sg_uf}`;
      const nome = `Zona ${s.nr_zona} - ${municipioNome}`;
      
      const explicacao = typeof s.explicacao === "string" ? JSON.parse(s.explicacao) : (s.explicacao || {});
      const eleitores = explicacao.total_eleitores ?? 10000;
      const votos_validos = explicacao.votos_total ?? 8000;
      
      // Partidos
      const candPartidoPct = explicacao.taxaPartido ? Number(explicacao.taxaPartido) : 15.0;
      const concorrenteVotos = explicacao.votos_concorrente_principal ?? 0;
      const concorrentePct = votos_validos > 0 ? (concorrenteVotos / votos_validos) * 100 : 25.0;

      return {
        id: s.id,
        nome,
        zona: s.nr_zona ?? 0,
        score: Number(s.score_prioridade),
        classe: s.classificacao?.toUpperCase() || "BRONZE",
        metricas: {
          ioc: Number(s.ioc),
          iat: Number(s.iat),
          cvp: Number(s.cvp),
          risco: Number(s.risco),
          concorrencia: Number(s.concorrencia),
          prioridade: Number(s.score_prioridade)
        },
        dados: {
          eleitores,
          votos_validos
        },
        top_partidos: [
          { sigla: campanha?.sg_partido || "PARTIDO", pct: candPartidoPct },
          { sigla: "CONCORRENTE", pct: concorrentePct }
        ]
      };
    });
  }, [scores, campanha]);

  // Setar defaults
  useEffect(() => {
    if (mappedTerritorios.length > 0) {
      if (!idA) setIdA(mappedTerritorios[0].id);
      if (!idB) {
        setIdB(mappedTerritorios[1]?.id ?? mappedTerritorios[0].id);
      }
    }
  }, [mappedTerritorios]);

  const territorioA = useMemo(() => {
    return mappedTerritorios.find((t) => t.id === idA) ?? null;
  }, [mappedTerritorios, idA]);

  const territorioB = useMemo(() => {
    return mappedTerritorios.find((t) => t.id === idB) ?? null;
  }, [mappedTerritorios, idB]);

  const loading = loadingCampanha || loadingScores;

  if (loading) {
    return (
      <div className="h-[calc(100vh-6rem)] bg-[#050505] flex flex-col items-center justify-center border border-surface-border">
        <div className="p-8 border border-primary/30 flex flex-col items-center max-w-sm w-full bg-[#0E0E0E]">
          <div className="w-12 h-12 border-2 border-primary border-t-transparent animate-spin mb-4" />
          <span className="text-label-caps text-primary tracking-widest text-sm animate-pulse">CARREGANDO COMPARATIVOS...</span>
          <span className="text-data-sm text-on-surface-variant opacity-60 mt-2 font-mono">CRUZANDO SCORE CARDS</span>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 h-[calc(100vh-6rem)]">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-headline-lg text-primary uppercase tracking-tighter flex items-center gap-3">
            <GitCompare className="w-8 h-8 animate-pulse" /> Match Territorial
          </h1>
          <p className="text-data-sm text-on-surface-variant opacity-60 uppercase">COMPARAÇÃO LADO-A-LADO DE TERRITÓRIOS</p>
        </div>
        
        {/* Dropdowns */}
        <div className="flex gap-4">
          <div className="flex items-center gap-2 bg-[#0E0E0E] border border-primary p-2">
            <span className="text-[10px] text-primary font-mono uppercase">LADO A:</span>
            <select
              className="bg-transparent text-sm text-primary font-mono focus:outline-none cursor-pointer"
              value={idA}
              onChange={(e) => setIdA(e.target.value)}
            >
              {mappedTerritorios.map((t) => (
                <option key={t.id} value={t.id} className="bg-[#0E0E0E] text-on-surface">
                  {t.nome}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2 bg-[#0E0E0E] border border-warning p-2">
            <span className="text-[10px] text-warning font-mono uppercase">LADO B:</span>
            <select
              className="bg-transparent text-sm text-warning font-mono focus:outline-none cursor-pointer"
              value={idB}
              onChange={(e) => setIdB(e.target.value)}
            >
              {mappedTerritorios.map((t) => (
                <option key={t.id} value={t.id} className="bg-[#0E0E0E] text-on-surface">
                  {t.nome}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Comparison cards */}
      <div className="flex-1 grid grid-cols-2 gap-6 overflow-auto">
        <TerritoryCard t={territorioA} side="A" />
        <TerritoryCard t={territorioB} side="B" />
      </div>

      {/* Metric comparison bars */}
      {territorioA && territorioB && (
        <div className="bg-[#0E0E0E] border border-surface-border p-6">
          <h3 className="text-label-caps text-primary mb-4 flex items-center gap-2">
            <span className="w-1 h-3 bg-primary" /> COMPARAÇÃO DE ÍNDICES
          </h3>
          <div className="grid grid-cols-2 gap-x-8">
            <MetricBar label="IOC (Oportunidade)" a={territorioA.metricas.ioc} b={territorioB.metricas.ioc} />
            <MetricBar label="IAT (Aderência)" a={territorioA.metricas.iat} b={territorioB.metricas.iat} />
            <MetricBar label="CVP (Custo/Voto Projetado)" a={territorioA.metricas.cvp} b={territorioB.metricas.cvp} />
            <MetricBar label="RISCO (Oposição)" a={territorioA.metricas.risco} b={territorioB.metricas.risco} />
            <MetricBar label="CONCORRÊNCIA" a={territorioA.metricas.concorrencia} b={territorioB.metricas.concorrencia} />
            <MetricBar label="SCORE PRIORIDADE" a={territorioA.metricas.prioridade} b={territorioB.metricas.prioridade} />
          </div>
        </div>
      )}
    </div>
  );
}

export const Route = createFileRoute("/match/")({
  component: MatchPage,
});
