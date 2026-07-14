import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect, useMemo, useRef } from "react";
import {
  AlertTriangle,
  MapPin,
  Calendar,
  History,
  Radar,
  Activity,
  User,
  BarChart3,
  Sparkles,
  TrendingUp,
  CheckCircle,
  XCircle,
  AlertCircle
} from "lucide-react";
import { useWarRoom } from "~/hooks/useWarRoom";
import { useInteligencia } from "~/hooks/useInteligencia";
import { useLocaisVotacao } from "~/hooks/useLocaisVotacao";
import { useTerritoriosReais } from "~/hooks/useTerritoriosReais";
import { ExplicabilidadeModal, ExplicabilidadeTrigger } from "~/components/ui/ExplicabilidadeModal";
import { getScoreColor, getConfidenceColor } from "~/lib/scores";
import { supabase } from "~/lib/supabase";
import L from "leaflet";

function MiniMapa({
  locais,
  noticias,
  centerCoords,
}: {
  locais: any[];
  noticias: any[];
  centerCoords: [number, number];
}) {
  const mapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!mapRef.current) return;
    if ((mapRef.current as any)._leaflet_id) return;

    const map = L.map(mapRef.current, {
      center: centerCoords,
      zoom: 11,
      zoomControl: false,
      attributionControl: false,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png").addTo(map);

    // Adiciona locais de votação como pequenos círculos verdes
    locais.slice(0, 15).forEach((loc) => {
      if (loc.lat && loc.lng) {
        L.circle([loc.lat, loc.lng], {
          radius: 150,
          color: "#58FF3A",
          fillColor: "#58FF3A",
          fillOpacity: 0.4,
        }).addTo(map);
      }
    });

    // Adiciona notícias como pequenos círculos vermelhos/azuis
    noticias.forEach((n) => {
      if (n.lat && n.lng) {
        const color = n.sentimento === "negativo" ? "#FF5C5C" : "#3A9BFF";
        L.circle([n.lat, n.lng], {
          radius: 250,
          color,
          fillColor: color,
          fillOpacity: 0.5,
        }).addTo(map);
      }
    });

    return () => {
      map.remove();
    };
  }, [locais, noticias, centerCoords]);

  return <div ref={mapRef} className="w-full h-48 border border-surface-border" />;
}

function LiveClock() {
  const [time, setTime] = useState("");
  useEffect(() => {
    const tick = () => {
      const now = new Date();
      setTime(
        `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}:${String(now.getSeconds()).padStart(2, "0")}`
      );
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);
  return <span className="text-data-lg text-primary">{time}</span>;
}

function WarRoom() {
  const { data: warRoomData, campanha, loading: loadingWarRoom, situacaoDiaria, decisoes, refreshData } = useWarRoom();
  const { noticias, loading: loadingNoticias } = useInteligencia(
    campanha?.id ?? null,
    campanha?.sg_uf ?? null
  );
  const { locais } = useLocaisVotacao(
    campanha?.id ?? null,
    campanha?.sg_uf ?? null
  );
  const { topTerritory, loading: loadingTerritorios } = useTerritoriosReais(20);

  const isSP = campanha?.sg_uf === "SP";
  const cidadeBase = campanha?.nm_municipio?.trim() || null;
  const centerCoords = useMemo<[number, number]>(() => {
    if (!cidadeBase) {
      return isSP ? [-23.5505, -46.6333] : [-22.9194, -42.8183];
    }
    if (cidadeBase.toLowerCase().includes("campinas")) {
      return [-22.9064, -47.0616];
    }
    if (cidadeBase.toLowerCase().includes("niter")) {
      return [-22.8858, -43.1153];
    }
    if (cidadeBase.toLowerCase().includes("maric")) {
      return [-22.9194, -42.8183];
    }
    return isSP ? [-23.0902, -47.2181] : [-22.8858, -43.1153];
  }, [cidadeBase, isSP]);

  const [explicabilidadeOpen, setExplicabilidadeOpen] = useState(false);
  const topSources = topTerritory?.dataSources ?? [];

  const handleDecisaoAcao = async (acao: any, status: 'aceita' | 'rejeitada') => {
    if (!campanha) return;
    try {
      await supabase.from("decisoes").insert({
        campanha_id: campanha.id,
        tipo: 'outro',
        referencia_tabela: 'situacao_diaria',
        decisao: status,
        justificativa: status === 'aceita' ? 'Ação recomendada aceita via War Room' : 'Ação recomendada rejeitada via War Room',
        dossie_hash: situacaoDiaria?.dossie_hash
      });
      alert(`Ação ${status} registrada com sucesso.`);
      refreshData();
    } catch (err) {
      console.error(err);
      alert("Falha ao registrar a decisão");
    }
  };

  const loading = loadingWarRoom || loadingNoticias || loadingTerritorios;

  if (loading) {
    return (
      <div className="h-[calc(100vh-6rem)] bg-[#050505] flex flex-col items-center justify-center border border-surface-border">
        <div className="p-8 border border-primary/30 flex flex-col items-center max-w-sm w-full bg-[#0E0E0E]">
          <div className="w-12 h-12 border-2 border-primary border-t-transparent animate-spin mb-4" />
          <span className="text-label-caps text-primary tracking-widest text-sm animate-pulse">SALA DE GUERRA INICIALIZANDO...</span>
          <span className="text-sm text-on-surface-variant opacity-60 mt-2 font-mono">SINCRONIZANDO TIMELINE E LOGS</span>
        </div>
      </div>
    );
  }

  const farolColors = {
    verde: "bg-primary text-black",
    ambar: "bg-warning text-black",
    vermelho: "bg-critical text-white",
  };
  
  const statusGeral = situacaoDiaria?.status_geral;
  const farolClass = statusGeral ? farolColors[statusGeral as keyof typeof farolColors] : "bg-surface-border text-outline";
  const farolLabel = statusGeral ? `STATUS GERAL: ${statusGeral.toUpperCase()}` : "STATUS: AGUARDANDO IA";

  const riscos = situacaoDiaria?.riscos || [];
  const oportunidades = situacaoDiaria?.oportunidades || [];
  const acoes = situacaoDiaria?.acoes_recomendadas || [];

  return (
    <div className="flex flex-col gap-4 h-[calc(100vh-6rem)] overflow-hidden relative">
      <div className="absolute inset-0 pointer-events-none z-10" style={{ overflow: "hidden" }}>
        <div className="w-full h-[2px] bg-primary/10 absolute" style={{ animation: "scan 8s linear infinite" }} />
      </div>

      {/* Farol */}
      <div className={`p-4 border border-surface-border shrink-0 flex justify-between items-center ${farolClass}`}>
        <div className="flex items-center gap-3">
          <Activity className="w-6 h-6" />
          <h2 className="text-xl font-bold uppercase tracking-widest">{farolLabel}</h2>
        </div>
        <LiveClock />
      </div>

      <div className="flex flex-1 gap-4 overflow-hidden min-h-0">
        <div className="w-1/4 flex flex-col gap-4 min-w-0">
          <section className="bg-[#0E0E0E] border border-surface-border p-4 flex flex-col shrink-0">
            <div className="flex justify-between items-center mb-3 border-b border-surface-border pb-2">
              <h3 className="text-label-caps text-primary">COMANDO ATIVO</h3>
              <User className="w-4 h-4 text-primary" />
            </div>
            <div className="p-2 border border-primary/20 bg-surface">
              <p className="text-[12px] font-bold text-primary">{campanha?.nome_candidato || "Campanha sem nome"}</p>
              <p className="text-[10px] text-outline font-mono mt-0.5">{campanha?.cargo || "Cargo nao informado"} | {campanha?.sg_partido || "Partido nao informado"}</p>
            </div>
          </section>

          {/* Scores Estratégicos */}
          <section className="bg-[#0E0E0E] border border-surface-border p-4 flex flex-col shrink-0">
            <div className="flex justify-between items-center mb-3 border-b border-surface-border pb-2">
              <div className="flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-primary" />
                <h3 className="text-label-caps text-primary">SCORES ESTRATÉGICOS</h3>
              </div>
              <ExplicabilidadeTrigger
                id="btn-explicabilidade-warroom"
                onClick={() => setExplicabilidadeOpen(true)}
                variant="ghost"
              />
            </div>
            <div className="space-y-2">
              {[
                { label: "Oportunidade", val: topTerritory.opportunityScore },
                { label: "Risco", val: topTerritory.riskScore, invert: true },
                { label: "Execução", val: topTerritory.executionScore },
                { label: "Prioridade", val: topTerritory.priorityScore },
              ].map((item) => {
                const color = item.invert ? (item.val >= 65 ? "#EF4444" : item.val >= 40 ? "#F59E0B" : "#10B981") : getScoreColor(item.val);
                return (
                  <div key={item.label}>
                    <div className="flex justify-between text-[10px] mb-0.5">
                      <span className="text-outline font-mono uppercase tracking-wider">{item.label}</span>
                      <span className="font-bold font-mono" style={{ color }}>{item.val}</span>
                    </div>
                    <div className="h-0.5 bg-surface-border">
                      <div className="h-0.5" style={{ width: `${item.val}%`, backgroundColor: color }} />
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="mt-2 pt-2 border-t border-surface-border flex items-center justify-between">
              <span className="text-[10px] text-outline font-mono uppercase">
                Top território: {topTerritory.name}
              </span>
              <span
                className="text-[10px] font-bold font-mono uppercase"
                style={{ color: getConfidenceColor(topTerritory.confidenceLevel) }}
              >
                Confiança {topTerritory.confidenceLevel} · {topTerritory.confidenceScore}/100
              </span>
            </div>
          </section>

          <section className="bg-[#0E0E0E] border border-surface-border p-4 flex flex-col min-h-0">
            <div className="flex justify-between items-center mb-3 border-b border-surface-border pb-2">
              <h3 className="text-label-caps text-primary">STATUS DA CAMPANHA</h3>
              <Activity className="w-4 h-4 text-primary" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              {warRoomData.kpis.slice(0, 4).map((k, i) => (
                <div key={i} className="bg-surface border border-surface-border p-2">
                  <p className="text-[10px] text-outline tracking-wider font-mono">{k.label}</p>
                  <p className="text-data-lg text-primary font-bold mt-1">{k.value}</p>
                </div>
              ))}
            </div>
          </section>
        </div>

        <div className="flex-1 grid grid-cols-3 gap-4 min-w-0">
          {/* Riscos */}
          <section className="bg-[#0E0E0E] border border-critical/50 p-4 flex flex-col min-h-0">
            <div className="flex items-center gap-2 mb-4 border-b border-critical/30 pb-2">
              <AlertCircle className="text-critical w-5 h-5" />
              <h3 className="text-label-caps text-critical uppercase tracking-widest">Riscos Iminentes</h3>
            </div>
            <div className="overflow-y-auto space-y-3 pr-2">
              {riscos.length > 0 ? (
                riscos.map((r: any, idx: number) => (
                  <div key={idx} className="bg-critical/10 p-3 border-l-2 border-critical text-sm">
                    <p className="font-bold text-critical mb-1">{r.titulo || "Risco detectado"}</p>
                    <p className="opacity-80 text-on-surface">{r.descricao}</p>
                    <div className="mt-2 text-[10px] text-critical/60 font-mono">
                      IMPACTO: {r.impacto?.toUpperCase() || 'MÉDIO'} | PROBABILIDADE: {r.probabilidade?.toUpperCase() || 'MÉDIA'}
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-outline italic text-sm text-center py-4">Nenhum risco apontado pela IA.</div>
              )}
            </div>
          </section>

          {/* Oportunidades */}
          <section className="bg-[#0E0E0E] border border-primary/50 p-4 flex flex-col min-h-0">
            <div className="flex items-center gap-2 mb-4 border-b border-primary/30 pb-2">
              <Sparkles className="text-primary w-5 h-5" />
              <h3 className="text-label-caps text-primary uppercase tracking-widest">Oportunidades</h3>
            </div>
            <div className="overflow-y-auto space-y-3 pr-2">
              {oportunidades.length > 0 ? (
                oportunidades.map((o: any, idx: number) => (
                  <div key={idx} className="bg-primary/10 p-3 border-l-2 border-primary text-sm">
                    <p className="font-bold text-primary mb-1">{o.titulo || "Oportunidade de Crescimento"}</p>
                    <p className="opacity-80 text-on-surface">{o.descricao}</p>
                    <div className="mt-2 text-[10px] text-primary/60 font-mono">
                      RETORNO ESPERADO: {o.retorno?.toUpperCase() || 'MÉDIO'}
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-outline italic text-sm text-center py-4">Nenhuma oportunidade mapeada no dia.</div>
              )}
            </div>
          </section>

          {/* Ações Recomendadas */}
          <section className="bg-[#0E0E0E] border border-surface-border p-4 flex flex-col min-h-0">
            <div className="flex items-center gap-2 mb-4 border-b border-surface-border pb-2">
              <TrendingUp className="text-on-surface w-5 h-5" />
              <h3 className="text-label-caps text-on-surface uppercase tracking-widest">Ações Recomendadas</h3>
            </div>
            <div className="overflow-y-auto space-y-4 pr-2">
              {acoes.length > 0 ? (
                acoes.map((a: any, idx: number) => (
                  <div key={idx} className="bg-surface p-3 border border-surface-border text-sm flex flex-col gap-2">
                    <p className="font-bold text-on-surface">{a.titulo || "Ação Estratégica"}</p>
                    <p className="opacity-80 text-on-surface text-xs">{a.descricao}</p>
                    <div className="flex gap-2 mt-2">
                      <button 
                        onClick={() => handleDecisaoAcao(a, 'aceita')}
                        className="flex-1 flex items-center justify-center gap-1 py-1.5 border border-primary text-primary hover:bg-primary hover:text-black font-bold uppercase text-[10px] transition-colors"
                      >
                        <CheckCircle className="w-3 h-3" /> Aprovar
                      </button>
                      <button 
                        onClick={() => handleDecisaoAcao(a, 'rejeitada')}
                        className="flex-1 flex items-center justify-center gap-1 py-1.5 border border-critical text-critical hover:bg-critical hover:text-white font-bold uppercase text-[10px] transition-colors"
                      >
                        <XCircle className="w-3 h-3" /> Rejeitar
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-outline italic text-sm text-center py-4">Nenhuma ação recomendada pela IA hoje.</div>
              )}
            </div>
          </section>
        </div>

        <div className="w-1/4 flex flex-col gap-4 min-w-0">
          <section className="flex-1 bg-[#0E0E0E] border border-surface-border p-4 flex flex-col min-h-0">
            <div className="flex justify-between items-center mb-3 border-b border-surface-border pb-2">
              <h3 className="text-label-caps text-primary uppercase">HISTÓRICO DE DECISÕES</h3>
              <History className="w-4 h-4 text-primary" />
            </div>
            <div className="flex-1 overflow-y-auto space-y-4 pr-1">
              {decisoes && decisoes.length > 0 ? decisoes.map((d) => (
                <div key={d.id} className={`border-l pl-3 ${d.decisao === 'aceita' ? 'border-primary' : d.decisao === 'rejeitada' ? 'border-critical' : 'border-warning'}`}>
                  <p className={`text-[10px] font-mono font-bold ${d.decisao === 'aceita' ? 'text-primary' : d.decisao === 'rejeitada' ? 'text-critical' : 'text-warning'}`}>
                    DECISÃO: {d.decisao.toUpperCase()}
                  </p>
                  <p className="text-[12px] opacity-80 mt-1 italic">"{d.justificativa}"</p>
                  <p className="text-[10px] opacity-50 mt-1 font-mono uppercase">
                    {new Date(d.decidido_em).toLocaleString("pt-BR")}
                  </p>
                </div>
              )) : (
                <div className="text-outline italic text-xs text-center py-4">Nenhuma decisão registrada.</div>
              )}
            </div>
          </section>
        </div>
      </div>

      {/* Modal de Explicabilidade */}
      <ExplicabilidadeModal
        isOpen={explicabilidadeOpen}
        onClose={() => setExplicabilidadeOpen(false)}
        score={topTerritory}
        sources={topSources}
      />
      <style>{`@keyframes scan { 0% { top: 0; } 100% { top: 100%; } }`}</style>
    </div>
  );
}

export const Route = createFileRoute("/warroom/")({
  component: WarRoom,
});
