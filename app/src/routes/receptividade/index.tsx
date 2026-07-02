import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "~/lib/supabase";
import {
  BarChart3,
  MapPin,
  TrendingUp,
  Users,
  Info,
  Loader2,
} from "lucide-react";

export const Route = createFileRoute("/receptividade/")({
  component: ReceptividadePage,
});

interface MunicipioReceptividade {
  cd_municipio: number;
  nm_municipio: string;
  latitude: number | null;
  longitude: number | null;
  score_medio: number;
  score_max: number;
  total_votos_proxy: number;
  total_zonas: number;
  classificacao: "ALTO" | "MEDIO" | "BAIXO" | "MUITO_BAIXO";
  ranking: number;
}

const COR_CLASSIFICACAO = {
  ALTO: { bg: "bg-green-500/20", text: "text-green-400", border: "border-green-500/40", label: "Alto" },
  MEDIO: { bg: "bg-yellow-500/20", text: "text-yellow-400", border: "border-yellow-500/40", label: "Médio" },
  BAIXO: { bg: "bg-orange-500/20", text: "text-orange-400", border: "border-orange-500/40", label: "Baixo" },
  MUITO_BAIXO: { bg: "bg-red-500/10", text: "text-red-400/70", border: "border-red-500/20", label: "Muito Baixo" },
};

function ScoreBadge({ score, classificacao }: { score: number; classificacao: string }) {
  const cor = COR_CLASSIFICACAO[classificacao as keyof typeof COR_CLASSIFICACAO] ?? COR_CLASSIFICACAO.MUITO_BAIXO;
  return (
    <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-xs font-bold ${cor.bg} ${cor.text} border ${cor.border}`}>
      {score.toFixed(1)}
    </span>
  );
}

function BarraScore({ score }: { score: number }) {
  const cor =
    score >= 70 ? "bg-green-500" :
    score >= 40 ? "bg-yellow-500" :
    score >= 15 ? "bg-orange-500" :
    "bg-red-500/50";

  return (
    <div className="w-full bg-surface-high h-1.5 rounded-none">
      <div className={`h-full ${cor} transition-all duration-500`} style={{ width: `${Math.min(score, 100)}%` }} />
    </div>
  );
}

export default function ReceptividadePage() {
  const [dados, setDados] = useState<MunicipioReceptividade[]>([]);
  const [loading, setLoading] = useState(true);
  const [filtro, setFiltro] = useState<string>("TODOS");
  const [busca, setBusca] = useState("");
  const [stats, setStats] = useState({ alto: 0, medio: 0, baixo: 0, total_votos: 0 });

  useEffect(() => {
    async function carregar() {
      setLoading(true);
      const { data, error } = await supabase
        .from("vw_receptividade_ranking_sp")
        .select("*")
        .order("score_medio", { ascending: false })
        .limit(500);

      if (error) {
        console.error(error);
        setLoading(false);
        return;
      }

      const lista = (data ?? []) as MunicipioReceptividade[];
      setDados(lista);

      const s = { alto: 0, medio: 0, baixo: 0, total_votos: 0 };
      for (const m of lista) {
        if (m.classificacao === "ALTO") s.alto++;
        else if (m.classificacao === "MEDIO") s.medio++;
        else if (m.classificacao === "BAIXO") s.baixo++;
        s.total_votos += m.total_votos_proxy ?? 0;
      }
      setStats(s);
      setLoading(false);
    }
    void carregar();
  }, []);

  const dadosFiltrados = dados.filter((m) => {
    const passaFiltro = filtro === "TODOS" || m.classificacao === filtro;
    const passaBusca = !busca || m.nm_municipio?.toLowerCase().includes(busca.toLowerCase());
    return passaFiltro && passaBusca;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-on-surface tracking-tight">
          Mapa de Receptividade — Natthalia Paccola 2026
        </h1>
        <p className="text-on-surface-variant text-sm mt-1">
          Score territorial calculado via candidatos proxy com perfil ideológico similar (Solidariedade e centro-direita) nas eleições municipais SP 2024
        </p>
      </div>

      {/* Metodologia */}
      <div className="border border-primary/20 bg-primary/5 p-4 flex gap-3">
        <Info className="w-4 h-4 text-primary shrink-0 mt-0.5" />
        <div className="text-xs text-on-surface-variant space-y-1">
          <p className="text-primary font-semibold">Como funciona o score</p>
          <p>Candidatos do Solidariedade recebem peso 100. Partidos ideologicamente próximos (PODE, Republicanos, MDB, PSD, PP…) recebem pesos de 40 a 75.</p>
          <p>Multiplicamos os votos reais de 2024 pelo peso do partido em cada zona eleitoral. O resultado é normalizado 0–100. Zonas onde o eleitorado já votou em perfis similares têm maior probabilidade de receptividade à Natthalia.</p>
        </div>
      </div>

      {/* KPIs */}
      {!loading && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { label: "Municípios Alto", value: stats.alto, icon: TrendingUp, cor: "text-green-400" },
            { label: "Municípios Médio", value: stats.medio, icon: BarChart3, cor: "text-yellow-400" },
            { label: "Municípios Baixo", value: stats.baixo, icon: MapPin, cor: "text-orange-400" },
            { label: "Votos Proxy SP", value: stats.total_votos.toLocaleString("pt-BR"), icon: Users, cor: "text-primary" },
          ].map((k) => (
            <div key={k.label} className="border border-surface-border bg-surface-subtle p-4">
              <div className="flex items-center gap-2 mb-1">
                <k.icon className={`w-4 h-4 ${k.cor}`} />
                <span className="text-label-caps text-on-surface-variant" style={{ fontSize: "10px" }}>{k.label}</span>
              </div>
              <div className={`text-2xl font-bold ${k.cor}`}>{k.value}</div>
            </div>
          ))}
        </div>
      )}

      {/* Filtros */}
      <div className="flex flex-wrap gap-2 items-center">
        <input
          type="text"
          placeholder="Buscar município..."
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          className="bg-surface-subtle border border-surface-border text-on-surface text-sm px-3 py-1.5 w-48 focus:outline-none focus:border-primary"
        />
        {["TODOS", "ALTO", "MEDIO", "BAIXO"].map((f) => (
          <button
            key={f}
            onClick={() => setFiltro(f)}
            className={`px-3 py-1.5 text-label-caps text-xs border transition-all ${
              filtro === f
                ? "bg-primary text-[#050505] border-primary font-bold"
                : "border-surface-border text-on-surface-variant hover:border-primary/40"
            }`}
          >
            {f === "TODOS" ? "Todos" : COR_CLASSIFICACAO[f as keyof typeof COR_CLASSIFICACAO]?.label ?? f}
          </button>
        ))}
        <span className="text-on-surface-variant text-xs ml-auto">
          {dadosFiltrados.length} municípios
        </span>
      </div>

      {/* Tabela */}
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 text-primary animate-spin" />
        </div>
      ) : (
        <div className="border border-surface-border overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-surface-border bg-surface-subtle">
                <th className="text-left px-4 py-2 text-label-caps text-on-surface-variant" style={{ fontSize: "10px" }}>#</th>
                <th className="text-left px-4 py-2 text-label-caps text-on-surface-variant" style={{ fontSize: "10px" }}>MUNICÍPIO</th>
                <th className="text-left px-4 py-2 text-label-caps text-on-surface-variant" style={{ fontSize: "10px" }}>SCORE MÉDIO</th>
                <th className="text-left px-4 py-2 text-label-caps text-on-surface-variant" style={{ fontSize: "10px" }}>RECEPTIVIDADE</th>
                <th className="text-right px-4 py-2 text-label-caps text-on-surface-variant" style={{ fontSize: "10px" }}>VOTOS PROXY</th>
                <th className="text-right px-4 py-2 text-label-caps text-on-surface-variant" style={{ fontSize: "10px" }}>ZONAS</th>
                <th className="text-left px-4 py-2 text-label-caps text-on-surface-variant" style={{ fontSize: "10px" }}>POTENCIAL</th>
              </tr>
            </thead>
            <tbody>
              {dadosFiltrados.slice(0, 200).map((m, i) => {
                const cor = COR_CLASSIFICACAO[m.classificacao] ?? COR_CLASSIFICACAO.MUITO_BAIXO;
                return (
                  <tr key={m.cd_municipio} className="border-b border-surface-border/50 hover:bg-surface-high transition-colors">
                    <td className="px-4 py-2.5 text-on-surface-variant font-mono text-xs">{m.ranking}</td>
                    <td className="px-4 py-2.5">
                      <span className="text-on-surface font-medium">{m.nm_municipio ?? `Cód. ${m.cd_municipio}`}</span>
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="space-y-1">
                        <ScoreBadge score={m.score_medio} classificacao={m.classificacao} />
                        <BarraScore score={m.score_medio} />
                      </div>
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="w-32">
                        <BarraScore score={m.score_medio} />
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-right text-on-surface-variant font-mono text-xs">
                      {(m.total_votos_proxy ?? 0).toLocaleString("pt-BR")}
                    </td>
                    <td className="px-4 py-2.5 text-right text-on-surface-variant font-mono text-xs">
                      {m.total_zonas}
                    </td>
                    <td className="px-4 py-2.5">
                      <span className={`text-xs font-semibold ${cor.text}`}>{cor.label}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {dadosFiltrados.length > 200 && (
            <div className="text-center py-3 text-on-surface-variant text-xs border-t border-surface-border">
              Exibindo 200 de {dadosFiltrados.length} municípios
            </div>
          )}
        </div>
      )}
    </div>
  );
}
