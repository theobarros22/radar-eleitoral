import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import {
  GitBranch,
  Sparkles,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  ChevronRight,
  BarChart3,
} from "lucide-react";

// ─── CENÁRIOS MOCK ────────────────────────────────────────────────────────────
const CENARIOS_PERGUNTAS = [
  "E se aumentarmos investimento na Zona Sul?",
  "E se priorizarmos saúde em vez de segurança?",
  "E se o principal adversário crescer 20%?",
  "E se focarmos em abstenção?",
  "E se a campanha tiver orçamento reduzido?",
  "Rua vs. digital: qual estratégia é superior?",
];

interface ResultadoCenario {
  pergunta: string;
  cenarioA: {
    titulo: string;
    impacto: string;
    risco: "BAIXO" | "MÉDIO" | "ALTO";
    custo: string;
    resumo: string;
  };
  cenarioB: {
    titulo: string;
    impacto: string;
    risco: "BAIXO" | "MÉDIO" | "ALTO";
    custo: string;
    resumo: string;
  };
  recomendacao: string;
  confianca: number;
}

const RESULTADOS_MOCK: Record<string, ResultadoCenario> = {
  "E se aumentarmos investimento na Zona Sul?": {
    pergunta: "E se aumentarmos investimento na Zona Sul?",
    cenarioA: {
      titulo: "Manter investimento atual",
      impacto: "+2% penetração estimada",
      risco: "BAIXO",
      custo: "Sem custo adicional",
      resumo: "Manutenção do status quo. A Zona Sul continua com presença moderada. Adversários podem avançar sem resposta.",
    },
    cenarioB: {
      titulo: "Dobrar investimento Zona Sul",
      impacto: "+11% penetração estimada",
      risco: "BAIXO",
      custo: "+R$ 15.000–25.000",
      resumo: "Zona Sul sem adversários fortes. Potencial de dominância do território. ROI estimado superior a outras regiões com a mesma verba.",
    },
    recomendacao: "Cenário B é recomendado. Zona Sul apresenta janela de oportunidade clara com ausência de adversários. Retorno estratégico justifica o investimento.",
    confianca: 78,
  },
  "E se priorizarmos saúde em vez de segurança?": {
    pergunta: "E se priorizarmos saúde em vez de segurança?",
    cenarioA: {
      titulo: "Priorizar segurança",
      impacto: "+4% com eleitorado 35-55",
      risco: "ALTO",
      custo: "Sem custo adicional",
      resumo: "Adversário principal (Carlos Drummond) domina segurança com score 78. Enfrentamento direto com baixa chance de diferenciação.",
    },
    cenarioB: {
      titulo: "Priorizar saúde pública",
      impacto: "+14% potencial de alcance",
      risco: "BAIXO",
      custo: "Requer produção de conteúdo específico",
      resumo: "Saúde é o tema mais buscado na região sem dono. Janela narrativa completamente aberta. Diferenciação imediata e sustentável.",
    },
    recomendacao: "Cenário B é fortemente recomendado. Saúde oferece diferenciação real. Segurança coloca a campanha em terreno dominado por adversário mais forte.",
    confianca: 88,
  },
  "Rua vs. digital: qual estratégia é superior?": {
    pergunta: "Rua vs. digital: qual estratégia é superior?",
    cenarioA: {
      titulo: "Foco em rua",
      impacto: "+8% conversão em territórios visitados",
      risco: "MÉDIO",
      custo: "Alto — equipe, logística, material",
      resumo: "Alta conversão em territórios com presença física. Escalabilidade limitada. Eficaz em municípios menores e bairros-alvo.",
    },
    cenarioB: {
      titulo: "Foco digital + tráfego pago",
      impacto: "+22% alcance com custo por contato menor",
      risco: "BAIXO",
      custo: "Médio — anúncios, produção de conteúdo",
      resumo: "Maior escala e rastreabilidade. Eficaz para top-of-mind e construção de imagem. Menos conversão direta que presença física.",
    },
    recomendacao: "Estratégia híbrida é ideal: digital para escala e imagem, rua para conversão nos territórios prioritários (Top 5 do Ranking). Alocar 60% digital / 40% rua.",
    confianca: 82,
  },
};

const RISCO_COR: Record<string, string> = {
  BAIXO: "#10B981",
  MÉDIO: "#F59E0B",
  ALTO: "#EF4444",
};

function SimuladorPage() {
  const [perguntaSelecionada, setPerguntaSelecionada] = useState<string | null>(null);
  const [simulando, setSimulando] = useState(false);
  const [resultado, setResultado] = useState<ResultadoCenario | null>(null);

  const handleSimular = (pergunta: string) => {
    setPerguntaSelecionada(pergunta);
    setSimulando(true);
    setResultado(null);
    setTimeout(() => {
      setSimulando(false);
      setResultado(RESULTADOS_MOCK[pergunta] || null);
    }, 1800);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <GitBranch className="w-6 h-6 text-primary" />
        <div>
          <h1 className="text-headline-md text-on-surface uppercase tracking-tight">
            Simulador de Cenários
          </h1>
          <p className="text-[10px] text-on-surface-variant font-mono uppercase tracking-wider mt-0.5">
            Estimativa estratégica · Não representa previsão eleitoral
          </p>
        </div>
      </div>

      {/* Aviso */}
      <div className="bg-yellow-500/5 border border-yellow-500/20 p-3 flex items-start gap-2">
        <AlertTriangle className="w-4 h-4 text-yellow-400 shrink-0 mt-0.5" />
        <p className="text-[10px] text-yellow-300/80 font-mono">
          O Simulador usa tendências e estimativas estratégicas com base nos dados disponíveis.
          Os resultados são hipóteses, não previsões eleitorais.
        </p>
      </div>

      {/* Perguntas */}
      <div className="bg-[#0E0E0E] border border-surface-border">
        <div className="p-4 border-b border-surface-border">
          <h2 className="text-sm font-bold text-on-surface font-mono uppercase tracking-wider">
            Selecione um cenário para simular
          </h2>
        </div>
        <div className="p-4 space-y-2">
          {CENARIOS_PERGUNTAS.map((p) => (
            <button
              key={p}
              id={`btn-cenario-${p.substring(0, 20).replace(/\s/g, "-")}`}
              onClick={() => handleSimular(p)}
              className={`w-full text-left flex items-center justify-between p-3 border transition-all font-mono text-xs ${
                perguntaSelecionada === p
                  ? "border-primary text-primary bg-primary/5"
                  : "border-surface-border text-on-surface-variant hover:border-primary/40 hover:text-on-surface"
              }`}
            >
              <span>{p}</span>
              <ChevronRight className="w-4 h-4 shrink-0" />
            </button>
          ))}
        </div>
      </div>

      {/* Simulando */}
      {simulando && (
        <div className="bg-[#0E0E0E] border border-primary/30 p-8 text-center">
          <Sparkles className="w-8 h-8 text-primary animate-pulse mx-auto mb-3" />
          <p className="text-on-surface font-mono text-sm">Radar calculando cenários...</p>
          <p className="text-[10px] text-on-surface-variant font-mono mt-1">
            Cruzando dados eleitorais, territoriais e de concorrência
          </p>
        </div>
      )}

      {/* Resultado */}
      {resultado && !simulando && (
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-primary" />
            <h2 className="text-sm font-bold text-primary font-mono uppercase tracking-wider">
              Resultado da Simulação
            </h2>
            <span className="ml-auto text-[10px] text-on-surface-variant font-mono">
              Confiança: {resultado.confianca}%
            </span>
          </div>

          {/* Cenários A vs B */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[
              { cenario: resultado.cenarioA, label: "CENÁRIO A", cor: "#64748B" },
              { cenario: resultado.cenarioB, label: "CENÁRIO B ★", cor: "#58FF3A" },
            ].map(({ cenario, label, cor }) => (
              <div
                key={label}
                className="bg-[#0E0E0E] border border-surface-border p-4 space-y-3"
                style={{ borderColor: cor === "#58FF3A" ? "rgba(88,255,58,0.3)" : undefined }}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold font-mono uppercase tracking-wider" style={{ color: cor }}>
                    {label}
                  </span>
                  <span
                    className="text-[9px] font-bold font-mono px-2 py-0.5 border uppercase"
                    style={{ color: RISCO_COR[cenario.risco], borderColor: `${RISCO_COR[cenario.risco]}30`, backgroundColor: `${RISCO_COR[cenario.risco]}10` }}
                  >
                    Risco {cenario.risco}
                  </span>
                </div>
                <p className="text-sm font-bold text-on-surface font-mono">{cenario.titulo}</p>
                <div className="space-y-1.5">
                  <div>
                    <span className="text-[9px] text-outline uppercase font-mono tracking-wider">Impacto estimado</span>
                    <p className="text-[11px] text-primary font-bold font-mono">{cenario.impacto}</p>
                  </div>
                  <div>
                    <span className="text-[9px] text-outline uppercase font-mono tracking-wider">Custo operacional</span>
                    <p className="text-[11px] text-on-surface font-mono">{cenario.custo}</p>
                  </div>
                </div>
                <p className="text-[10px] text-on-surface-variant font-mono leading-relaxed">{cenario.resumo}</p>
              </div>
            ))}
          </div>

          {/* Recomendação final */}
          <div className="bg-primary/5 border border-primary/20 p-4">
            <div className="flex items-center gap-2 mb-2">
              <TrendingUp className="w-4 h-4 text-primary" />
              <p className="text-[10px] text-primary font-mono font-bold uppercase tracking-wider">
                Recomendação do Radar
              </p>
            </div>
            <p className="text-[11px] text-on-surface font-mono leading-relaxed">{resultado.recomendacao}</p>
          </div>
        </div>
      )}
    </div>
  );
}

import { PlanGate } from "~/components/ui/PlanGate";
function SimuladorGated() {
  return (
    <PlanGate feature="simulador_cenarios" message="Simulador de Cenários disponível no plano completo.">
      <SimuladorPage />
    </PlanGate>
  );
}

export const Route = createFileRoute("/simulador/")({
  component: SimuladorGated,
});
