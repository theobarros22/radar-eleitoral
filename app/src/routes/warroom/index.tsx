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
} from "lucide-react";
import { useWarRoom } from "~/hooks/useWarRoom";
import { useInteligencia } from "~/hooks/useInteligencia";
import { useLocaisVotacao } from "~/hooks/useLocaisVotacao";
import { useTerritoriosReais } from "~/hooks/useTerritoriosReais";
import { ExplicabilidadeModal, ExplicabilidadeTrigger } from "~/components/ui/ExplicabilidadeModal";
import { getScoreColor, getConfidenceColor } from "~/lib/scores";
import { fetchGemini } from "~/lib/aiConfig";
import { parseAiJson } from "~/lib/parseAiJson";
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
  const spanRef = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const tick = () => {
      if (!spanRef.current) return;
      const now = new Date();
      spanRef.current.innerText = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}:${String(now.getSeconds()).padStart(2, "0")}`;
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);
  return <span ref={spanRef} className="text-data-lg text-primary"></span>;
}

function WarRoom() {
  const { data: warRoomData, campanha, loading: loadingWarRoom } = useWarRoom();
  const { noticias, loading: loadingNoticias } = useInteligencia(
    campanha?.id ?? null,
    campanha?.sg_uf ?? null
  );
  const { locais } = useLocaisVotacao(
    campanha?.id ?? null,
    campanha?.sg_uf ?? null
  );
  const { topTerritory, loading: loadingTerritorios } = useTerritoriosReais(20);

  const [mencoesReputacao, setMencoesReputacao] = useState<any[]>([]);
  const [alertasReputacao, setAlertasReputacao] = useState<any[]>([]);
  useEffect(() => {
    if (!campanha?.id) return;
    (async () => {
      try {
        const [{ data: mentions }, { data: alerts }] = await Promise.all([
          (supabase as any).from("reputation_mentions").select("*").eq("campaign_id", campanha.id),
          (supabase as any).from("crisis_alerts").select("*").eq("campaign_id", campanha.id).eq("status", "aberto"),
        ]);
        if (mentions) setMencoesReputacao(mentions);
        if (alerts) setAlertasReputacao(alerts);
      } catch (err) {
        console.error("Erro fetching reputation in War Room:", err);
      }
    })();
  }, [campanha?.id]);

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

  // Modal explicabilidade
  const [explicabilidadeOpen, setExplicabilidadeOpen] = useState(false);
  const topSources = topTerritory?.dataSources ?? [];

  // Decisões locais persistidas
  const [decisoes, setDecisoes] = useState<Array<{ id: string; titulo: string; desc: string; autor: string; hora: string }>>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("radar_decisoes");
      if (saved) return JSON.parse(saved);
    }
    return [];
  });

  const [novaDecisao, setNovaDecisao] = useState("");

  // Estados adicionais para Resposta IA do Alerta
  const [selectedAlertaForIA, setSelectedAlertaForIA] = useState<any | null>(null);
  const [iaResponse, setIaResponse] = useState<any | null>(null);
  const [iaLoading, setIaLoading] = useState(false);
  const [iaError, setIaError] = useState<string | null>(null);

  const handleGerarRespostaEstrategica = async (alerta: any) => {
    setSelectedAlertaForIA(alerta);
    setIaLoading(true);
    setIaResponse(null);
    setIaError(null);

    try {
      const prompt = `Você é o Diretor Estratégico de Campanha do Radar Eleitoral v5.0.
      Analise o seguinte alerta de crise/dor local:
      Título do Alerta: "${alerta.titulo}"
      Tema do Alerta: "${alerta.tema}"
      
      Retorne um objeto JSON contendo exatamente as seguintes respostas táticas em português (em formato de string curta, objetiva e formatada em tópicos se necessário):
      {
        "resposta_politica": "Ação política e articulação institucional imediata.",
        "resposta_comunicacao": "Diretriz de comunicação e narrativa para redes sociais.",
        "resposta_trafego": "Estratégia de geotargeting de tráfego pago nos bairros afetados.",
        "resposta_rua": "Planejamento de ação corpo a corpo no local.",
        "sugestao_agenda": "Agenda sugerida para o candidato.",
        "sugestao_video": "Pauta de roteiro para vídeo rápido no local.",
        "sugestao_posicionamento": "Nota de posicionamento oficial."
      }
      Seja muito direto, militar, tático e objetivo na voz de um coordenador de campanha de alta patente.`;

      const responseText = await fetchGemini(prompt, undefined, "application/json", campanha?.id);
      if (!responseText) throw new Error("A resposta da inteligência veio vazia.");

      const parsed = parseAiJson(responseText);
      setIaResponse(parsed);
    } catch (err: any) {
      console.error(err);
      setIaError(`Falha ao gerar resposta estratégica: ${err.message}`);
    } finally {
      setIaLoading(false);
    }
  };

  const handleSalvarAcoesComoDecisao = () => {
    if (!selectedAlertaForIA || !iaResponse) return;
    const now = new Date();
    const hora = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
    const idNum = Math.floor(1000 + Math.random() * 9000);
    
    const nova = {
      id: `#${idNum}`,
      titulo: `Ação de Resposta a Dor: ${selectedAlertaForIA.tema}`,
      desc: `Aprovado plano IA para: "${selectedAlertaForIA.titulo}". Agendada ação de rua e anúncios direcionados.`,
      autor: "DIRETOR IA",
      hora,
    };
    
    const atualizadas = [nova, ...decisoes];
    setDecisoes(atualizadas);
    localStorage.setItem("radar_decisoes", JSON.stringify(atualizadas));
    setSelectedAlertaForIA(null);
    setIaResponse(null);
  };

  const handleAddDecisao = (e: React.FormEvent) => {
    e.preventDefault();
    if (!novaDecisao.trim()) return;
    const now = new Date();
    const hora = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
    const idNum = Math.floor(1000 + randomFloat() * 9000);
    const nova = {
      id: `#${idNum}`,
      titulo: novaDecisao,
      desc: `Registrado ao vivo via cockpit.`,
      autor: "ESTRATEGISTA",
      hora,
    };
    const atualizadas = [nova, ...decisoes];
    setDecisoes(atualizadas);
    localStorage.setItem("radar_decisoes", JSON.stringify(atualizadas));
    setNovaDecisao("");
  };

  function randomFloat() {
    return Math.random();
  }

  const alertasCriticos = useMemo(() => {
    if (warRoomData.alertas && warRoomData.alertas.length > 0) {
      return warRoomData.alertas;
    }
    return noticias
      .filter((n) => n.sentimento === "negativo" && n.urgencia >= 8)
      .map((n) => ({
        id: n.id,
        severidade: "critico" as const,
        titulo: `[${n.bairro || "Geral"}] ${n.titulo}`,
        tempo: "Recent",
        tema: (n.tema ?? "GERAL").toUpperCase(),
      }));
  }, [warRoomData.alertas, noticias]);

  const agenda = useMemo(() => {
    const negativos = noticias
      .filter((n) => n.sentimento === "negativo")
      .slice(0, 2)
      .map((n) => ({
        hora: n.dataPublicacao ? String(n.dataPublicacao).slice(11, 16) : "AGORA",
        titulo: n.titulo,
        sub: `${n.tema} em ${n.bairro || "geral"} · ${n.fonte}`,
      }));

    const positivos = noticias
      .filter((n) => n.sentimento === "positivo")
      .slice(0, 2)
      .map((n) => ({
        hora: n.dataPublicacao ? String(n.dataPublicacao).slice(11, 16) : "AGORA",
        titulo: n.titulo,
        sub: `${n.tema} em ${n.bairro || "geral"} · ${n.fonte}`,
      }));

    return [...negativos, ...positivos];
  }, [noticias]);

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

  if (!topTerritory) {
    return (
      <div className="h-[calc(100vh-6rem)] bg-[#050505] flex items-center justify-center border border-surface-border">
        <div className="p-8 border border-warning/40 bg-[#0E0E0E] max-w-lg text-center">
          <BarChart3 className="w-8 h-8 text-warning mx-auto mb-3" />
          <h1 className="text-primary font-bold uppercase">Sala de Guerra aguardando scores</h1>
          <p className="text-outline font-mono text-sm mt-2 leading-7">
            Execute o cálculo de scores da campanha para liberar os indicadores estratégicos.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex gap-4 h-[calc(100vh-6rem)] overflow-hidden relative">
      <div className="absolute inset-0 pointer-events-none z-10" style={{ overflow: "hidden" }}>
        <div className="w-full h-[2px] bg-primary/10 absolute" style={{ animation: "scan 8s linear infinite" }} />
      </div>

      <div className="w-1/4 flex flex-col gap-4 min-w-0">
        <section className="bg-[#0E0E0E] border border-critical p-4 flex flex-col" style={{ boxShadow: "0 0 15px rgba(255, 92, 92, 0.2)" }}>
          <div className="flex justify-between items-center mb-3 border-b border-critical/30 pb-2">
            <h3 className="text-label-caps text-critical">ALERTAS CRÍTICOS</h3>
            <AlertTriangle className="w-4 h-4 text-critical animate-ping" />
          </div>
          <div className="space-y-3 overflow-y-auto max-h-80">
            {alertasCriticos.length > 0 ? (
              alertasCriticos.map((a) => (
                <div key={a.id} className="bg-critical/10 border-l-2 border-critical p-2.5 flex flex-col justify-between gap-2">
                  <p className="text-data-sm text-critical font-bold">{a.titulo}</p>
                  <button
                    onClick={() => handleGerarRespostaEstrategica(a)}
                    className="w-full border border-critical text-critical text-[11px] py-2 font-mono uppercase font-bold tracking-widest hover:bg-critical hover:text-[#050505] transition-all"
                  >
                    Gerar Resposta Estratégica
                  </button>
                </div>
              ))
            ) : (
              <p className="text-sm text-outline font-mono">Nenhum alerta crítico pendente.</p>
            )}
          </div>
        </section>

        {/* ── NOVO: Painel de Scores Estratégicos ── */}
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

        {/* Card Resumido de Monitoramento de Reputação */}
        <section className={`bg-[#0E0E0E] border p-4 flex flex-col shrink-0 ${
          mencoesReputacao.some(m => m.reputational_risk >= 7) 
            ? "border-critical shadow-[0_0_10px_rgba(255,92,92,0.15)]" 
            : "border-surface-border"
        }`}>
          <div className="flex justify-between items-center mb-3 border-b border-surface-border pb-2">
            <h3 className="text-label-caps text-primary">MONITORAMENTO DE REPUTAÇÃO</h3>
            <Activity className="w-4 h-4 text-primary" />
          </div>
          {(() => {
            const now = new Date();
            const last24h = mencoesReputacao.filter(m => {
              const d = new Date(m.created_at);
              return (now.getTime() - d.getTime()) <= 24 * 60 * 60 * 1000;
            }).length;

            const activeAlerts = alertasReputacao.length;

            const counts = mencoesReputacao.reduce((acc, m) => {
              acc[m.sentiment] = (acc[m.sentiment] ?? 0) + 1;
              return acc;
            }, {} as Record<string, number>);
            const predominant = (Object.entries(counts) as Array<[string, number]>)
              .sort((a, b) => b[1] - a[1])[0]?.[0] || "NEUTRO";

            const maxRisk = mencoesReputacao.reduce((max, m) => Math.max(max, m.reputational_risk), 0);

            return (
              <div className="space-y-3 font-mono text-[10px]">
                <div className="grid grid-cols-2 gap-2">
                  <div className="bg-surface p-2 border border-surface-border">
                    <span className="text-outline block">MENÇÕES 24H</span>
                    <span className="text-sm font-bold text-primary block mt-0.5">{last24h}</span>
                  </div>
                  <div className="bg-surface p-2 border border-surface-border">
                    <span className="text-outline block">ALERTAS ATIVOS</span>
                    <span className="text-sm font-bold text-critical block mt-0.5">{activeAlerts}</span>
                  </div>
                  <div className="bg-surface p-2 border border-surface-border col-span-2">
                    <div className="flex justify-between items-center">
                      <span className="text-outline">SENTIMENTO</span>
                      <span className="font-bold text-on-surface uppercase">{predominant}</span>
                    </div>
                  </div>
                  <div className="bg-surface p-2 border border-surface-border col-span-2">
                    <div className="flex justify-between items-center">
                      <span className="text-outline">MAIOR RISCO</span>
                      <span className="font-bold text-warning">{maxRisk}/10</span>
                    </div>
                  </div>
                </div>
                {maxRisk >= 7 && (
                  <div className="bg-critical/10 border border-critical/30 p-2 text-critical text-[9px] font-bold text-center">
                    ATENÇÃO: RISCO ELEVADO DETECTADO
                  </div>
                )}
                <a
                  href="/monitoramento"
                  className="w-full text-center border border-primary text-primary hover:bg-primary hover:text-background py-1.5 font-bold uppercase tracking-wider block"
                >
                  Abrir Monitoramento
                </a>
              </div>
            );
          })()}
        </section>

        <section className="bg-[#0E0E0E] border border-surface-border p-4 flex flex-col">
          <div className="flex justify-between items-center mb-3 border-b border-surface-border pb-2">
            <h3 className="text-label-caps text-primary">COMANDO ATIVO</h3>
            <User className="w-4 h-4 text-primary" />
          </div>
          <div className="p-2 border border-primary/20 bg-surface">
            <p className="text-[12px] font-bold text-primary">{campanha?.nome_candidato || "Campanha sem nome"}</p>
            <p className="text-[10px] text-outline font-mono mt-0.5">{campanha?.cargo || "Cargo nao informado"} | {campanha?.sg_partido || "Partido nao informado"}</p>
          </div>
          {/* Presença Digital Consolidada */}
          {campanha?.links_redes && (
            <div className="mt-3 pt-3 border-t border-surface-border/50 text-[10px]">
              <span className="text-outline uppercase text-[9px] tracking-wider block mb-2 font-bold">Presença Digital:</span>
              <div className="flex flex-wrap gap-1.5">
                {(() => {
                  const items: Array<{ label: string; url: string; principal: boolean }> = [];
                  const redes = campanha.links_redes;

                  const keys = ["instagram", "facebook", "tiktok", "youtube", "twitter", "site"];
                  keys.forEach((k) => {
                    const list = redes[k];
                    if (Array.isArray(list)) {
                      list.forEach((p: any) => {
                        if (p && p.url) {
                          items.push({
                            label: k.toUpperCase(),
                            url: p.url,
                            principal: !!p.principal
                          });
                        }
                      });
                    }
                  });

                  if (items.length === 0) {
                    const oldKeys = [
                      { key: "instagram_campanha", label: "INSTAGRAM" },
                      { key: "instagram_profissional", label: "INSTAGRAM" },
                      { key: "instagram_pessoal", label: "INSTAGRAM" },
                      { key: "facebook", label: "FACEBOOK" },
                      { key: "tiktok", label: "TIKTOK" },
                      { key: "youtube", label: "YOUTUBE" },
                      { key: "twitter", label: "TWITTER" },
                      { key: "website", label: "SITE" },
                    ];
                    oldKeys.forEach((ok) => {
                      const val = redes[ok.key];
                      if (val) {
                        const arr = Array.isArray(val) ? val : [val];
                        arr.forEach((url: string, idx: number) => {
                          if (url) {
                            items.push({
                              label: ok.label,
                              url,
                              principal: idx === 0 && ok.key.includes("campanha")
                            });
                          }
                        });
                      }
                    });
                  }

                  if (items.length === 0) {
                    return <span className="text-outline italic">Nenhum canal configurado.</span>;
                  }

                  return items.map((item, idx) => (
                    <span
                      key={idx}
                      className={`px-1.5 py-0.5 border text-[9px] font-mono tracking-tighter truncate max-w-[150px] ${
                        item.principal
                          ? "bg-primary/20 border-primary text-primary font-bold"
                          : "bg-surface-border/30 border-surface-border text-on-surface"
                      }`}
                      title={`${item.label}: ${item.url}`}
                    >
                      {item.label}: {item.url}
                    </span>
                  ));
                })()}
              </div>
            </div>
          )}
        </section>
      </div>

      <div className="flex-1 flex flex-col gap-4 min-w-0">
        <div className="grid grid-cols-12 gap-4 shrink-0">
          {/* HUD de Score Geral */}
          <div className="col-span-4 bg-[#0E0E0E] border border-primary p-3 flex items-center justify-between" style={{ boxShadow: "0 0 10px rgba(88, 255, 58, 0.1)" }}>
            <div>
              <span className="text-[9px] text-outline font-mono uppercase tracking-wider block">SCORE GERAL</span>
              <span className="text-2xl font-bold font-mono text-primary">{topTerritory.priorityScore}</span>
              <span className="text-[8px] text-outline block mt-1 font-mono uppercase">PRIORIDADE</span>
            </div>
            <div className="w-10 h-10 rounded-full border-2 border-primary/20 flex items-center justify-center relative">
              <div className="absolute inset-0 rounded-full border-2 border-primary border-t-transparent animate-spin" style={{ animationDuration: '3s' }} />
              <Radar className="w-4 h-4 text-primary" />
            </div>
          </div>

          {/* Mini Mapa */}
          <div className="col-span-8 bg-[#0E0E0E] border border-surface-border p-1 overflow-hidden relative">
            <MiniMapa locais={locais} noticias={noticias} centerCoords={centerCoords} />
            <div className="absolute top-2 right-2 z-20 bg-[#0E0E0E]/90 border border-surface-border px-1.5 py-0.5 text-[8px] text-primary font-mono font-bold uppercase tracking-wider">
              MUNICÍPIO: {cidadeBase ? cidadeBase.toUpperCase() : "DADOS INSUFICIENTES"}
            </div>
          </div>
        </div>

        <section className="flex-1 bg-[#0E0E0E] border border-primary p-6 flex flex-col overflow-hidden relative" style={{ boxShadow: "0 0 10px rgba(88, 255, 58, 0.15)" }}>
          <div className="absolute top-0 right-0 p-2 opacity-10">
            <Radar className="w-28 h-28 text-primary animate-pulse" />
          </div>

          <div className="flex justify-between items-center mb-6 border-b border-primary/30 pb-4">
            <div>
              <h2 className="text-headline-md text-primary uppercase tracking-tighter">Linha do Tempo da Inteligência</h2>
              <p className="text-data-sm opacity-60 uppercase">Notícias locais e dores consolidadas via IA</p>
            </div>
            <div className="text-right">
              <LiveClock />
              <p className="text-data-sm opacity-60 font-mono">
                {new Date().toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" }).toUpperCase()}
              </p>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto space-y-6 pl-8 border-l border-primary/20 relative">
            {noticias.length > 0 ? (
              noticias.map((ev, i) => {
                const isNegativo = ev.sentimento === "negativo";
                return (
                  <div key={ev.id} className="relative">
                    <div
                      className={`absolute -left-[37px] top-0 w-4 h-4 border-2 border-[#050505] ${
                        isNegativo ? "bg-critical" : ev.sentimento === "positivo" ? "bg-primary" : "bg-outline"
                      }`}
                      style={
                        isNegativo
                          ? { boxShadow: "0 0 10px rgba(255,92,92,0.4)" }
                          : ev.sentimento === "positivo"
                          ? { boxShadow: "0 0 8px rgba(88,255,58,0.3)" }
                          : undefined
                      }
                    />
                    <div className={`p-4 ${isNegativo ? "bg-critical/5 border border-critical/30" : "bg-surface border border-surface-border"}`}>
                      <div className="flex justify-between items-start mb-2">
                        <span className={`text-[9px] font-bold px-2 py-0.5 font-mono ${isNegativo ? "text-critical bg-critical/10" : "text-primary bg-primary/10"}`}>
                          {(ev.tema ?? "GERAL").toUpperCase()}
                        </span>
                        <span className="text-data-sm opacity-50 font-mono">{ev.dataPublicacao}</span>
                      </div>
                      <h4 className={`text-base font-bold mb-1 ${isNegativo ? "text-critical" : "text-primary"}`}>{ev.titulo}</h4>
                      <p className="text-[12px] opacity-80">{ev.resumo}</p>
                      <div className="mt-3 flex gap-2">
                        <span className="text-[9px] bg-surface-border text-outline px-2 border border-surface-border font-mono">
                          FONTE: {(ev.fonte ?? "DESCONHECIDA").toUpperCase()}
                        </span>
                        <span className="text-[9px] bg-surface-border text-outline px-2 border border-surface-border font-mono">
                          BAIRRO: {ev.bairro?.toUpperCase() || "GERAL"}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })
            ) : (
              <p className="text-data-sm text-outline font-mono">Nenhum alerta crítico registrado no feed.</p>
            )}
          </div>
        </section>
      </div>

      <div className="w-1/4 flex flex-col gap-4 min-w-0">
        <section className="bg-[#0E0E0E] border border-surface-border p-4 flex flex-col" style={{ height: "30%" }}>
          <div className="flex justify-between items-center mb-3 border-b border-surface-border pb-2">
            <h3 className="text-label-caps text-primary uppercase">AGENDA TÁTICA</h3>
            <Calendar className="w-4 h-4 text-primary" />
          </div>
          <div className="flex-1 overflow-y-auto space-y-3">
            {agenda.map((a, i) => (
              <div key={i} className="flex gap-3 border-b border-surface-border/30 pb-2 last:border-0">
                <div className="text-[10px] text-primary bg-primary/10 p-1 h-fit shrink-0 font-mono font-bold">{a.hora}</div>
                <div>
                  <p className="text-[12px] font-bold">{a.titulo}</p>
                  <p className="text-[10px] opacity-60 mt-0.5">{a.sub}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* PRÓXIMAS AÇÕES */}
        <section className="bg-[#0E0E0E] border border-surface-border p-4 flex flex-col" style={{ height: "32%" }}>
          <div className="flex justify-between items-center mb-3 border-b border-surface-border pb-2">
            <h3 className="text-label-caps text-primary uppercase">PRÓXIMAS AÇÕES TÁTICAS</h3>
            <TrendingUp className="w-4 h-4 text-primary" />
          </div>
          <div className="flex-1 overflow-y-auto space-y-2 text-[10px]">
            {agenda.length === 0 ? (
              <div className="p-3 border border-dashed border-surface-border text-outline">
                Nenhuma agenda real disponivel. Aguardando sinais territoriais suficientes.
              </div>
            ) : (
              agenda.map((a, i) => (
                <div key={i} className="p-2 bg-surface border border-surface-border flex justify-between items-center">
                  <div className="truncate pr-1">
                    <p className="font-bold text-on-surface leading-tight truncate">{a.titulo}</p>
                    <span className="text-[8px] text-outline uppercase font-mono mt-0.5 block">{a.sub}</span>
                  </div>
                  <span className="px-1.5 py-0.5 border text-[8px] font-mono font-bold uppercase tracking-wider shrink-0 text-primary border-primary/30 bg-primary/10">
                    {a.hora}
                  </span>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="flex-1 bg-[#0E0E0E] border border-surface-border p-4 flex flex-col min-h-0">
          <div className="flex justify-between items-center mb-3 border-b border-surface-border pb-2">
            <h3 className="text-label-caps text-primary uppercase">LOG DE MOVIMENTOS</h3>
            <History className="w-4 h-4 text-primary" />
          </div>
          <div className="flex-1 overflow-y-auto space-y-4 pr-1">
            {decisoes.map((d) => (
              <div key={d.id} className="border-l border-primary pl-3">
                <p className="text-data-sm text-primary font-mono font-bold">DECISÃO {d.id}</p>
                <p className="text-[12px] font-bold mt-0.5">{d.titulo}</p>
                <p className="text-[10px] opacity-50 mt-1 font-mono uppercase">
                  APROVADO POR {d.autor} // {d.hora}
                </p>
              </div>
            ))}
          </div>
          <form onSubmit={handleAddDecisao} className="mt-4">
            <input
              className="w-full bg-surface border-0 border-b border-surface-border focus:border-primary focus:outline-none text-data-sm text-primary placeholder:opacity-30 p-2 font-mono"
              placeholder="REGISTRAR DECISAO..."
              type="text"
              value={novaDecisao}
              onChange={(e) => setNovaDecisao(e.target.value)}
            />
          </form>
        </section>
      </div>

      {/* Modal de Explicabilidade */}
      <ExplicabilidadeModal
        isOpen={explicabilidadeOpen}
        onClose={() => setExplicabilidadeOpen(false)}
        score={topTerritory}
        sources={topSources}
      />

      {/* Modal de Resposta Estratégica IA */}
      {selectedAlertaForIA && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#050505]/80 backdrop-blur-sm p-4 font-mono">
          <div className="border border-primary bg-[#0E0E0E] max-w-2xl w-full max-h-[85vh] flex flex-col justify-between" style={{ boxShadow: "0 0 30px rgba(88, 255, 58, 0.2)" }}>
            
            {/* Modal Header */}
            <div className="p-4 border-b border-surface-border bg-surface-low flex justify-between items-center">
              <span className="text-label-caps text-primary font-bold text-xs uppercase tracking-wider">
                [UPLINK IA] RESPOSTA ESTRATÉGICA EM TEMPO REAL
              </span>
              <button 
                onClick={() => { setSelectedAlertaForIA(null); setIaResponse(null); }}
                className="text-on-surface hover:text-primary transition-colors text-sm font-bold"
              >
                FECHAR ×
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 overflow-y-auto flex-1 space-y-4 text-xs">
              <div className="border-l-2 border-critical bg-critical/5 p-3 mb-2">
                <span className="text-[10px] text-critical font-bold uppercase tracking-wider block mb-1">
                  ALERTA EM FOCO // {selectedAlertaForIA.tema}
                </span>
                <p className="text-[12px] text-critical/90 font-bold">{selectedAlertaForIA.titulo}</p>
              </div>

              {iaLoading && (
                <div className="flex flex-col items-center justify-center py-12 gap-3">
                  <div className="w-8 h-8 border-2 border-primary border-t-transparent animate-spin" />
                  <span className="text-label-caps text-primary tracking-widest text-xs animate-pulse">PROCESSANDO RESPOSTA ELEITORAL...</span>
                  <span className="text-outline text-[10px]">CRUZANDO REDES, BIOGRAFIA E COMPORTAMENTO HISTÓRICO...</span>
                </div>
              )}

              {iaError && (
                <div className="p-4 border border-critical bg-critical/10 text-critical text-center font-bold">
                  {iaError}
                </div>
              )}

              {iaResponse && (
                <div className="space-y-4">
                  {[
                    { title: "RESPOSTA POLÍTICA", content: iaResponse.resposta_politica },
                    { title: "RESPOSTA DE COMUNICAÇÃO", content: iaResponse.resposta_comunicacao },
                    { title: "RESPOSTA DE TRÁFEGO", content: iaResponse.resposta_trafego },
                    { title: "RESPOSTA DE RUA", content: iaResponse.resposta_rua },
                    { title: "SUGESTÃO DE AGENDA", content: iaResponse.sugestao_agenda },
                    { title: "SUGESTÃO DE VÍDEO", content: iaResponse.sugestao_video },
                    { title: "SUGESTÃO DE POSICIONAMENTO", content: iaResponse.sugestao_posicionamento }
                  ].map((field) => (
                    <div key={field.title} className="p-3 bg-surface border border-surface-border space-y-1">
                      <span className="text-[9px] text-primary font-bold tracking-widest uppercase">{field.title}</span>
                      <p className="text-[11px] leading-relaxed text-on-surface whitespace-pre-line">{field.content}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Modal Footer */}
            {iaResponse && (
              <div className="p-4 border-t border-surface-border bg-surface-low flex gap-3 justify-end">
                <button
                  onClick={() => { setSelectedAlertaForIA(null); setIaResponse(null); }}
                  className="px-4 py-2 border border-surface-border text-on-surface hover:bg-surface-high transition-all uppercase text-xs font-bold"
                >
                  Descartar
                </button>
                <button
                  onClick={handleSalvarAcoesComoDecisao}
                  className="px-4 py-2 border border-primary text-primary hover:bg-primary hover:text-background transition-all uppercase text-xs font-bold"
                >
                  Registrar como Decisão
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      <style>{`@keyframes scan { 0% { top: 0; } 100% { top: 100%; } }`}</style>
    </div>
  );
}

export const Route = createFileRoute("/warroom/")({
  component: WarRoom,
});
