import { useMemo } from "react";
import { Users } from "lucide-react";
import { getTema } from "~/lib/temas";
import { SENTIMENTO_CORES } from "~/lib/temas";
import { type LocalVotacaoEnriquecido } from "~/hooks/useLocaisVotacao";
import { type NoticiaLocal } from "~/hooks/useInteligencia";
import { DataQualityBadge } from "~/components/ui/DataQualityBadge";
import { DATA_SOURCES } from "~/lib/dataQuality";

type Classificacao = "OURO" | "PRATA" | "BRONZE" | "OBSERVAR" | "NENHUM";

const CLASS_COLORS: Record<Classificacao, string> = {
  OURO: "#58FF3A",
  PRATA: "#A0A0A0",
  BRONZE: "#FFB800",
  OBSERVAR: "#FF5C5C",
  NENHUM: "#555555",
};

function scoreColor(v: number): string {
  if (v >= 75) return "#58FF3A";
  if (v >= 50) return "#FFB800";
  if (v >= 25) return "#FF8C00";
  return "#FF5C5C";
}

export function LocalPanel({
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
    { label: "IOC", value: local.ioc ?? 0, suffix: "" },
    { label: "IAT", value: local.iat ?? 0, suffix: "%" },
    { label: "CVP", value: local.cvp ?? 0, suffix: "" },
    { label: "RISCO", value: local.risco ?? 0, suffix: "%" },
    { label: "SCORE", value: local.score ?? 0, suffix: "" },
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
      .map(([tema]) => {
        const safeTema = tema || "geral";
        return safeTema.charAt(0).toUpperCase() + safeTema.slice(1).replace("_", " ");
      })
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

    const tema = (principalDor.tema || "geral").toLowerCase();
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
