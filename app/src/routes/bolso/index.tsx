import { createFileRoute, Link } from "@tanstack/react-router";
import { BrainCircuit, Map, MoreHorizontal, Newspaper, Trophy } from "lucide-react";
import { useState } from "react";
import { InteligenciaSuperior } from "~/components/candidato/InteligenciaSuperior";
import { useCampanha } from "~/hooks/useCampanha";
import { useInteligencia } from "~/hooks/useInteligencia";
import { useScores } from "~/hooks/useScores";

type Aba = "hoje" | "inteligencia" | "mapa" | "ranking" | "mais";

function RadarDeBolso() {
  const { campanha } = useCampanha();
  const { scores } = useScores({ campanhaId: campanha?.id ?? null, limit: 5 });
  const { noticias } = useInteligencia(campanha?.id ?? null, campanha?.sg_uf ?? null);
  const [aba, setAba] = useState<Aba>("hoje");
  const tabs = [{ id: "hoje", label: "Hoje", icon: Newspaper }, { id: "inteligencia", label: "IA", icon: BrainCircuit }, { id: "mapa", label: "Mapa", icon: Map }, { id: "ranking", label: "Ranking", icon: Trophy }, { id: "mais", label: "Mais", icon: MoreHorizontal }] as const;
  return <div className="md:hidden min-h-screen bg-[#050505] pb-20">
    <header className="sticky top-0 z-20 border-b border-surface-border bg-[#0E0E0E] px-4 py-3"><p className="text-primary text-[10px] font-mono tracking-widest">RADAR DE BOLSO</p><h1 className="text-sm font-bold truncate">{campanha?.nome_candidato ?? "Campanha ativa"}</h1></header>
    <main className="p-4">
      {aba === "inteligencia" && <InteligenciaSuperior campanhaId={campanha?.id ?? null} cdMunicipio={campanha?.nm_municipio ?? null} sgUf={campanha?.sg_uf} />}
      {aba === "hoje" && <section className="space-y-4"><h2 className="text-primary text-xs font-mono tracking-widest">PRIORIDADES DE HOJE</h2>{scores.length ? scores.map((s) => <div key={s.id} className="border border-surface-border bg-surface-low p-4"><p className="font-bold">Município {s.cd_municipio}</p><p className="text-xs text-on-surface-variant">Zona {s.nr_zona ?? "—"} · Score {Number(s.score_prioridade ?? 0).toFixed(1)}</p></div>) : <p className="text-sm text-outline">Sem scores disponíveis.</p>}<h2 className="pt-2 text-primary text-xs font-mono tracking-widest">ÚLTIMAS NOTÍCIAS</h2>{noticias.slice(0, 3).map((n: any) => <div key={n.id} className="border border-surface-border p-3 text-sm">{n.titulo}</div>)}</section>}
      {aba === "mapa" && <section className="space-y-3"><p className="text-sm text-on-surface-variant">Consulta territorial no mapa tático.</p><Link to="/mapa/" className="block border border-primary text-primary p-4 text-center">ABRIR MAPA TÁTICO</Link></section>}
      {aba === "ranking" && <section className="space-y-3"><p className="text-sm text-on-surface-variant">Ranking completo por território.</p><Link to="/ranking/" className="block border border-primary text-primary p-4 text-center">ABRIR RANKING</Link></section>}
      {aba === "mais" && <section className="space-y-3"><Link to="/meta/" className="block border border-surface-border p-4">Meta eleitoral</Link><Link to="/config/" className="block border border-surface-border p-4">Configurações</Link></section>}
    </main>
    <nav className="fixed bottom-0 left-0 right-0 z-20 grid grid-cols-5 border-t border-surface-border bg-[#0E0E0E]">{tabs.map(({ id, label, icon: Icon }) => <button key={id} onClick={() => setAba(id)} className={`py-3 text-[10px] ${aba === id ? "text-primary" : "text-outline"}`}><Icon className="mx-auto mb-1 h-4 w-4" />{label}</button>)}</nav>
  </div>;
}

export const Route = createFileRoute("/bolso/")({ component: RadarDeBolso });
