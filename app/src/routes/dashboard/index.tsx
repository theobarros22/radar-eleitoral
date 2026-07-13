import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect, useMemo } from "react";
import {
  Radar,
  TrendingUp,
  TrendingDown,
  Minus,
  AlertTriangle,
  Megaphone,
} from "lucide-react";
import { useCampanha } from "~/hooks/useCampanha";
import { useScores } from "~/hooks/useScores";
import { useInteligencia } from "~/hooks/useInteligencia";
import { useSocioeconomico } from "~/hooks/useSocioeconomico";
import { useWarRoom } from "~/hooks/useWarRoom";
import { RadarGeoPanel } from "~/components/radar/RadarGeoPanel";
import { DataQualityBadge } from "~/components/ui/DataQualityBadge";
import { DATA_SOURCES } from "~/lib/dataQuality";
import { supabase } from "~/lib/supabase";

const CONCORRENCIA_MOCK = [
  { nome: "OPONENTE B", delta: "+2.1%", cor: "text-critical", barCor: "bg-critical/60", pct: 68 },
  { nome: "OPONENTE C", delta: "-0.4%", cor: "text-primary", barCor: "bg-primary/40", pct: 45 },
];


function DashboardPage() {
  const { campanha, loading: loadingCampanha } = useCampanha();
  const { scores, medias, loading: loadingScores, refresh: refreshScores } = useScores({
    campanhaId: campanha?.id ?? null,
    limit: 100
  });
  const { data: warRoomData, loading: loadingWarRoom } = useWarRoom();
  const { data: socioData, loading: loadingSocio } = useSocioeconomico(campanha?.nm_municipio ?? null, campanha?.sg_uf ?? null);
  const { noticias, loading: loadingNoticias } = useInteligencia(campanha?.id ?? null, campanha?.sg_uf ?? null);
  const hasRealScores = scores.length > 0 && medias != null;
  const hasRealNoticias = noticias.length > 0;
  const topTerritorioReal = scores[0] ?? null;
  const [autoScoreTried, setAutoScoreTried] = useState(false);

  const istData = useMemo(() => {
    if (!topTerritorioReal) return [];
    return [{
      bairro: `Zona ${topTerritorioReal.nr_zona ?? "N/D"}`,
      tema: `Classificação ${topTerritorioReal.classificacao ?? "observar"}`,
      isc: Number(topTerritorioReal.ioc ?? 0),
      urgencia: Number(topTerritorioReal.score_prioridade ?? 0) >= 80 ? 9 : Number(topTerritorioReal.score_prioridade ?? 0) >= 60 ? 7 : 5,
      potencial: Number(topTerritorioReal.score_prioridade ?? 0) >= 80 ? "Muito Alto" : Number(topTerritorioReal.score_prioridade ?? 0) >= 60 ? "Alto" : "Médio",
    }];
  }, [topTerritorioReal]);

  const dynamicKPIs = useMemo<any[]>(() => {
    if (!topTerritorioReal || !medias) {
      return [
        { label: "Ã ndice de Oportunidade (IOC)", valor: "SEM DADOS", cor: "text-outline", bloom: false, barra: 0, status: "SEM BASE REAL" },
        { label: "AderÃªncia (IAT)", valor: "SEM DADOS", cor: "text-outline", barra: 0, status: "SEM BASE REAL" },
        { label: "Custo de Votos (CVP)", valor: "SEM DADOS", cor: "text-outline", bloom: false, barra: 0, status: "SEM BASE REAL" },
        { label: "Score de Risco", valor: "SEM DADOS", cor: "text-outline", barra: 0, status: "SEM BASE REAL" },
      ];
    }

    const averageIsc = istData.reduce((sum, item) => sum + item.isc, 0) / istData.length;
    const recalculatedRisco = medias ? (medias.risco * 0.6 + averageIsc * 0.4) : averageIsc;

    return [
      {
        label: "Ãndice de Oportunidade (IOC)",
        valor: medias.ioc.toFixed(1),
        cor: "text-primary",
        bloom: true,
        barra: medias.ioc,
        status: medias.ioc >= 75 ? "EXCELENTE" : medias.ioc >= 55 ? "INTERMEDIÃRIO" : "REQUER ATENÃ‡ÃƒO",
      },
      {
        label: "AderÃªncia (IAT)",
        valor: `${medias.iat.toFixed(1)}%`,
        cor: "text-on-surface",
        barra: medias.iat,
        status: medias.iat >= 60 ? "ESTADO ESTÃVEL" : "BAIXO ENGAJAMENTO",
        icon: medias.iat >= 60 ? "flat" : "warn",
      },
      {
        label: "Custo por Voto (CVP)",
        valor: `R$ ${medias.cvp.toFixed(2)}`,
        cor: "text-positive",
        bloom: true,
        status: medias.cvp < 5 ? "ALTA EFICIÃŠNCIA" : "ALTO CUSTO",
        icon: medias.cvp < 5 ? "up" : "warn",
      },
      {
        label: "Score de Risco (Ponderado ISC)",
        valor: `${recalculatedRisco.toFixed(1)}%`,
        cor: "text-warning",
        barra: recalculatedRisco,
        status: recalculatedRisco < 25 ? "RISCO COMPATÃVEL" : recalculatedRisco < 50 ? "ALERTA MODERADO" : "ALERTA CRÃTICO (IST)",
        icon: recalculatedRisco >= 50 ? "warn" : "flat",
      },
    ];
  }, [hasRealScores, medias, istData, topTerritorioReal]);

  const dynamicAcoes = useMemo(() => {
    const negativeNoticias = noticias.filter(n => n.sentimento === "negativo");
    if (!topTerritorioReal && !hasRealNoticias) {
      return [
        { titulo: "Sem notÃ­cia territorial registrada", desc: "Aguardando varredura real de notÃ­cias vinculadas Ã  campanha.", prio: "BASE", prioCor: "bg-surface-high text-outline" },
      ];
    }

    return negativeNoticias.slice(0, 3).map((n) => {
      const temaLabel = n.tema.charAt(0).toUpperCase() + n.tema.slice(1);
      return {
        titulo: `AÃ§Ã£o de ${temaLabel} (${n.bairro || "Geral"})`,
        desc: `Responder Ã  dor local: "${n.titulo}" com proposta de campanha.`,
        prio: n.urgencia >= 8 ? "CRÃTICA" : n.urgencia >= 5 ? "ALTA" : "MÃ‰D",
        prioCor: n.urgencia >= 8 ? "bg-critical/10 text-critical border border-critical/30" : "bg-primary/10 text-primary",
      };
    });
  }, [hasRealNoticias, noticias, topTerritorioReal]);

  const dynamicNarrativas = useMemo(() => {
    const counts: Record<string, number> = {};
    noticias.forEach(n => {
      counts[n.tema] = (counts[n.tema] ?? 0) + 1;
    });
    const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    if ((!topTerritorioReal && !hasRealNoticias) || sorted.length === 0) {
      return [
        { nome: "Sem narrativa territorial validada", pct: 0 },
      ];
    }
    const maxVal = sorted[0][1];
    return sorted.slice(0, 4).map(([tema, count]) => {
      const pct = maxVal > 0 ? Math.round((count / maxVal) * 100) : 50;
      const label = tema.charAt(0).toUpperCase() + tema.slice(1).replace("_", " ");
      return {
        nome: label,
        pct,
      };
    });
  }, [hasRealNoticias, noticias, topTerritorioReal]);

  const alertaCritico = useMemo(() => {
    const sorted = noticias
      .filter(n => n.sentimento === "negativo")
      .sort((a, b) => b.urgencia - a.urgencia);
    return sorted[0] ?? null;
  }, [noticias]);

  const estrategistaIA = useMemo(() => {
    if (!topTerritorioReal) {
      return {
        territorioPrioritario: "Sem score territorial validado",
        riscoPrincipal: "Sem dados territoriais reais para emitir prioridade.",
        prioridadeDia: "Concluir a carga de scores territoriais da campanha.",
        narrativaRecomendada: "Nenhuma narrativa territorial deve ser inferida sem base real.",
        oportunidadePrincipal: "Sem municipio/zona validos para priorizacao.",
        proximaAcao: "Rodar o cruzamento real da campanha antes de operar o painel.",
      };
    }

    // 1. TerritÃ³rio PrioritÃ¡rio: Primeiro da lista de scores
    const prior = scores[0];
    const territorioPrioritario = prior
      ? `Zona ${prior.nr_zona ?? "N/D"} - Municipio ${prior.cd_municipio}`
      : "Sem zona territorial validada";

    // 2. Risco Principal: Dor mais urgente do Radar de NotÃ­cias
    const riscoNoticia = noticias.filter(n => n.sentimento === "negativo").sort((a, b) => b.urgencia - a.urgencia)[0];
    const riscoPrincipal = riscoNoticia
      ? `[${riscoNoticia.tema.toUpperCase()}] ${riscoNoticia.titulo} (${riscoNoticia.bairro || "Geral"})`
      : "Falta de mÃ©dicos e infraestrutura de saÃºde bÃ¡sica nos distritos perifÃ©ricos.";

    // 3. Prioridade do Dia: Baseada no risco principal
    const prioridadeDia = riscoNoticia
      ? `AÃ§Ã£o emergencial sobre ${riscoNoticia.tema} em ${riscoNoticia.bairro || "Geral"}`
      : "Responder a reclamaÃ§Ãµes locais de saneamento bÃ¡sico e asfalto.";

    // 4. Narrativa Recomendada: cruzamento com o perfil de centro da candidata
    const narrativaRecomendada = riscoNoticia
      ? `Propor a descentralizaÃ§Ã£o do atendimento e o uso do ID Digital para reduzir as filas no bairro ${riscoNoticia.bairro || "Geral"}, focando em soluÃ§Ãµes tÃ©cnicas em vez de embate polÃ­tico.`
      : "EficiÃªncia na saÃºde pÃºblica via ProntuÃ¡rio Digital Ãšnico, ampliaÃ§Ã£o de creches e apoio ao comÃ©rcio de bairro.";

    // 5. Oportunidade Principal: Maior afinidade IAT e concorrÃªncia controlÃ¡vel
    const opt = [...scores].sort((a, b) => Number(b.iat) - Number(a.iat))[0];
    const oportunidadePrincipal = opt
      ? `Zona ${opt.nr_zona ?? "N/D"} (${opt.cd_municipio}) Â· Alta afinidade ideolÃ³gica (${opt.iat}% IAT)`
      : "Sem zona validada para afinidade";

    // 6. PrÃ³xima AÃ§Ã£o Recomendada: Cruzamento de oportunidade com CVP e prioridade
    const proximaAcao = prior
      ? `Realizar caminhada corpo a corpo na Zona ${prior.nr_zona ?? "N/D"} (municipio ${prior.cd_municipio}).`
      : "AÃ§Ã£o bloqueada atÃ© existir cruzamento territorial real.";

    return {
      territorioPrioritario,
      riscoPrincipal,
      prioridadeDia,
      narrativaRecomendada,
      oportunidadePrincipal,
      proximaAcao,
    };
  }, [hasRealScores, scores, noticias, topTerritorioReal]);

  const coords = useMemo(() => {
    if (campanha?.sg_uf === "SP") {
      if (campanha?.nm_municipio?.toLowerCase().includes("campinas")) {
        return { lat: -22.9064, lon: -47.0616 };
      }
      return { lat: -23.0888, lon: -47.2223 }; // Indaiatuba
    } else {
      if (campanha?.nm_municipio?.toLowerCase().includes("niter")) {
        return { lat: -22.8858, lon: -43.1153 }; // NiterÃ³i
      }
      return { lat: -22.9194, lon: -42.8183 }; // MaricÃ¡
    }
  }, [campanha]);
  const lat = coords.lat;
  const lon = coords.lon;

  useEffect(() => {
    if (!campanha?.id || loadingCampanha || loadingScores || autoScoreTried || hasRealScores) return;
    setAutoScoreTried(true);
    void supabase.functions.invoke("calcular-scores", {
      body: {
        campanha_id: campanha.id,
        sg_uf: campanha.sg_uf,
        cargo: campanha.cargo,
      },
    }).finally(() => {
      refreshScores();
    });
  }, [autoScoreTried, campanha?.cargo, campanha?.id, campanha?.sg_uf, hasRealScores, loadingCampanha, loadingScores, refreshScores]);

  if (loadingCampanha || loadingScores || loadingNoticias || loadingWarRoom) {
    return (
      <div className="h-[calc(100vh-6rem)] bg-[#050505] flex flex-col items-center justify-center border border-surface-border">
        <div className="p-8 border border-primary/30 flex flex-col items-center max-w-sm w-full bg-[#0E0E0E]" style={{ boxShadow: "0 0 20px rgba(88, 255, 58, 0.15)" }}>
          <div className="w-12 h-12 border-2 border-primary border-t-transparent animate-spin mb-4" />
          <span className="text-label-caps text-primary tracking-widest text-sm animate-pulse">CARREGANDO COMANDO...</span>
          <span className="text-sm text-on-surface-variant opacity-60 mt-2 font-mono">SINCRONIZANDO COM O SUPABASE</span>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-12 gap-0 h-[calc(100vh-6rem)] overflow-hidden">
      {/* Left + Center (9 cols) */}
      <div className="col-span-9 p-6 flex flex-col gap-6 overflow-y-auto">
        {/* Header HUD with Data Quality Badge */}
        <div className="flex justify-between items-center bg-[#0E0E0E] p-3 border border-surface-border">
          <div className="flex items-center gap-2">
            <span className="text-label-caps text-primary text-[12px] font-bold">[INTEGRAÃ‡ÃƒO LIVE] DASHBOARD OPERACIONAL</span>
          </div>
          <DataQualityBadge sources={[DATA_SOURCES.tse, DATA_SOURCES.ibge, DATA_SOURCES.googleTrends]} compact />
        </div>
        {/* KPI Cards */}
        <div className="grid grid-cols-4 gap-4">
          {dynamicKPIs.map((k, i) => (
            <div key={i} className="bg-surface-low border border-surface-border p-4 flex flex-col justify-between h-32 relative overflow-hidden group">
              {i === 0 && <div className="absolute top-0 right-0 p-1 opacity-20"><Radar className="w-10 h-10" /></div>}
              <div>
                <p className="text-label-caps text-[11px] text-outline uppercase tracking-wider">{k.label}</p>
                <h2 className={`text-display-lg mt-1 ${k.cor}`} style={k.bloom ? { filter: "drop-shadow(0 0 8px rgba(88,255,58,0.6))" } : undefined}>
                  {k.valor}
                </h2>
              </div>
              {k.barra != null && (
                <div className="flex items-center gap-2">
                  <span className="w-full h-1 bg-surface-border relative overflow-hidden">
                    <span className="absolute top-0 left-0 h-full bg-primary" style={{ width: `${k.barra}%`, boxShadow: "0 0 15px rgba(88,255,58,0.3)" }} />
                  </span>
                </div>
              )}
              {k.status && (
                <div className={`flex items-center justify-between text-data-sm ${k.cor === "text-positive" ? "text-positive" : k.cor === "text-warning" ? "text-warning" : "text-outline"}`}>
                  <span>{k.status}</span>
                  {k.icon === "up" && <TrendingUp className="w-4 h-4" />}
                  {k.icon === "flat" && <Minus className="w-4 h-4" />}
                  {k.icon === "warn" && <AlertTriangle className="w-3 h-3" />}
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Main Panel Grid */}
        <div className="grid grid-cols-12 gap-4 flex-grow min-h-[500px]">
          {/* Radar Visual (8 cols) */}
          <div className="col-span-12 lg:col-span-8 bg-surface-low border border-surface-border relative h-full">
          <RadarGeoPanel
            ufAtiva={campanha?.sg_uf ?? null}
            cidadeAtiva={campanha?.nm_municipio ?? null}
            lat={lat}
            lon={lon}
            noticias={noticias}
          />
          </div>

          {/* Painel Operacional IST (4 cols) */}
          <div className="col-span-12 lg:col-span-4 bg-surface-low border border-surface-border flex flex-col h-full overflow-hidden">
            <div className="p-3 border-b border-surface-border bg-primary/5 flex justify-between items-center shrink-0">
              <span className="text-label-caps text-[12px] text-primary font-bold">OPERACIONAL // INTEL. SOCIAL TERRITORIAL</span>
              <span className="text-[10px] bg-primary/10 text-primary border border-primary/20 px-1.5 font-mono">IST / ISC</span>
            </div>
            
            <div className="p-4 flex-grow overflow-y-auto space-y-4 font-mono text-[12px]">
              <p className="text-on-surface-variant text-[11px] leading-7">
                Cidade Base: <span className="text-primary font-bold">{campanha?.nm_municipio ?? "Sem base territorial real"}</span>
              </p>
              
              <div className="space-y-2">
                {istData.map((item) => (
                  <div key={item.bairro} className="bg-[#050505] border border-surface-border p-2.5 space-y-1.5">
                    <div className="flex justify-between items-center">
                      <span className="text-on-surface font-bold">{item.bairro}</span>
                      <span className={`text-[10px] px-1.5 font-bold ${
                        item.isc >= 80 ? "bg-critical/10 text-critical border border-critical/30" : "bg-primary/10 text-primary border border-primary/20"
                      }`}>
                        ISC: {item.isc}
                      </span>
                    </div>
                    
                    <div className="grid grid-cols-2 gap-2 text-[11px] text-on-surface-variant">
                      <div>
                      <span className="text-[9px] text-outline block">TEMA CRÃTICO</span>
                        <span className="text-on-surface font-semibold truncate block">{item.tema}</span>
                      </div>
                      <div>
                      <span className="text-[9px] text-outline block">POTENCIAL ELEITORAL</span>
                        <span className="text-primary font-semibold block">{item.potencial}</span>
                      </div>
                    </div>

                    <div className="flex justify-between items-center text-[11px] border-t border-surface-border/50 pt-1">
                      <span className="text-outline">URGÃŠNCIA DA PAUTA</span>
                      <span className="text-on-surface font-bold">{item.urgencia}/10</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Indicadores Socioeconômicos */}
        <div className="bg-surface-low border border-surface-border p-4 flex flex-col gap-4">
          <div className="flex justify-between items-center border-b border-surface-border pb-2">
            <h4 className="text-label-caps text-[12px] text-primary flex items-center gap-2 font-bold">
              <TrendingUp className="w-4 h-4" /> INTELIGÊNCIA SOCIOECONÔMICA (PIB vs RENDA IRPF)
            </h4>
            {loadingSocio ? (
              <span className="text-[10px] bg-warning/10 text-warning border border-warning/20 px-2 py-0.5 font-mono">
                CARREGANDO DADOS...
              </span>
            ) : socioData ? (
              <span className="text-[10px] bg-positive/10 text-positive border border-positive/20 px-2 py-0.5 font-mono">
                BASE IBGE/IRPF ATIVA
              </span>
            ) : (
              <span className="text-[10px] bg-warning/10 text-warning border border-warning/20 px-2 py-0.5 font-mono">
                AGUARDANDO DADOS (CODEX)
              </span>
            )}
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-[#050505] border border-surface-border p-4 flex flex-col justify-between">
              <span className="text-[10px] text-outline font-mono mb-2">PIB PER CAPITA MUNICIPAL</span>
              <span className="text-xl font-bold font-mono text-on-surface">
                {socioData ? `R$ ${socioData.pib_per_capita.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : "NÃO CONECTADO"}
              </span>
              <span className="text-[10px] text-on-surface-variant mt-2 line-clamp-2">Compara a riqueza gerada no município com a média estadual.</span>
            </div>

            <div className="bg-[#050505] border border-surface-border p-4 flex flex-col justify-between">
              <span className="text-[10px] text-outline font-mono mb-2">RENDA MÉDIA DECLARADA (IRPF)</span>
              <span className={`text-xl font-bold font-mono ${socioData?.renda_media ? "text-primary" : "text-outline"}`}>
                {socioData?.renda_media ? `R$ ${socioData.renda_media.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : "NÃO CONECTADO"}
              </span>
              <span className="text-[10px] text-on-surface-variant mt-2 line-clamp-2">Renda real circulante baseada nos declarantes de imposto de renda local.</span>
            </div>

            <div className="bg-[#0E0E0E] border border-primary/30 p-4 flex flex-col justify-between relative overflow-hidden">
              <div className="absolute -right-4 -top-4 opacity-5"><Megaphone className="w-24 h-24" /></div>
              <span className="text-[10px] text-primary font-bold font-mono mb-2 tracking-widest z-10">CLASSIFICAÇÃO ESTRATÉGICA</span>
              <p className="text-[12px] text-on-surface leading-relaxed z-10">
                {socioData?.pib_per_capita ? 
                  `Município classificado como: ${socioData.faixa}. ${socioData.renda_media ? "A disparidade entre o PIB gerado e a renda efetiva revela onde a riqueza fica retida ou evade da cidade." : "Nossa narrativa deve focar em retenção de renda e distribuição da riqueza, aguardando dados de renda efetiva."}` 
                  : "Dados estruturais pendentes para gerar classificação."
                }
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Right Panel: Estrategista IA (3 cols) */}
      <aside className="col-span-3 border-l border-surface-border bg-[#0E0E0E] overflow-y-auto flex flex-col font-sans text-sm">
        {/* Logo area */}
        <div className="p-4 border-b border-surface-border bg-surface-low flex items-center justify-center">
          <div className="flex items-center gap-2">
            <Radar className="w-8 h-8 text-primary" style={{ filter: "drop-shadow(0 0 4px #58FF3A)" }} />
            <span className="text-label-caps text-primary tracking-widest text-sm font-bold">ESTRATEGISTA IA</span>
          </div>
        </div>

        {/* 1. AÃ‡ÃƒO PRIORITÃRIA */}
        <section className="p-4 border-b border-surface-border space-y-2">
          <h4 className="text-label-caps text-[12px] text-primary flex items-center gap-2 font-bold">
            <span className="w-1.5 h-3 bg-primary" /> AÃ‡ÃƒO PRIORITÃRIA
          </h4>
          <div className="bg-primary/5 border border-primary/20 p-3">
            <p className="text-on-surface font-bold text-[12px]">{estrategistaIA.proximaAcao}</p>
          </div>
        </section>

        {/* 2. PRIORIDADE DO DIA */}
        <section className="p-4 border-b border-surface-border space-y-2">
          <h4 className="text-label-caps text-[10px] text-primary flex items-center gap-2 font-bold">
            <span className="w-1.5 h-3 bg-primary" /> PRIORIDADE DO DIA
          </h4>
          <div className="p-3 bg-surface border border-surface-border">
            <p className="text-on-surface font-semibold text-[11px]">{estrategistaIA.prioridadeDia}</p>
          </div>
        </section>

        {/* 3. NARRATIVA RECOMENDADA */}
        <section className="p-4 border-b border-surface-border space-y-2">
          <h4 className="text-label-caps text-[10px] text-primary flex items-center gap-2 font-bold">
            <span className="w-1.5 h-3 bg-primary" /> NARRATIVA RECOMENDADA
          </h4>
          <div className="p-3 bg-surface border border-surface-border text-outline leading-7 text-[13px]">
            {estrategistaIA.narrativaRecomendada}
          </div>
        </section>

        {/* 4. TERRITÃ“RIO PRIORITÃRIO */}
        <section className="p-4 border-b border-surface-border space-y-2">
          <h4 className="text-label-caps text-[10px] text-primary flex items-center gap-2 font-bold">
            <span className="w-1.5 h-3 bg-primary" /> TERRITÃ“RIO PRIORITÃRIO
          </h4>
          <div className="p-3 bg-surface border border-surface-border font-bold text-primary flex justify-between items-center text-[11px]">
            <span>{estrategistaIA.territorioPrioritario}</span>
            <span className="text-[9px] px-1 bg-primary/10 border border-primary/30 font-normal">ALTO IOC</span>
          </div>
        </section>

        {/* 5. RISCO PRINCIPAL */}
        <section className="p-4 border-b border-surface-border space-y-2">
          <h4 className="text-label-caps text-[12px] text-critical flex items-center gap-2 font-bold">
            <span className="w-1.5 h-3 bg-critical animate-pulse" /> RISCO PRINCIPAL
          </h4>
          <div className="p-3 bg-critical/5 border border-critical/20 text-critical text-[13px] leading-7">
            {estrategistaIA.riscoPrincipal}
          </div>
        </section>

        {/* 6. OPORTUNIDADE PRINCIPAL */}
        <section className="p-4 flex-grow space-y-2">
          <h4 className="text-label-caps text-[10px] text-primary flex items-center gap-2 font-bold">
            <span className="w-1.5 h-3 bg-primary" /> OPORTUNIDADE PRINCIPAL
          </h4>
          <div className="p-3 bg-surface border border-surface-border text-on-surface text-[11px]">
            {estrategistaIA.oportunidadePrincipal}
          </div>
        </section>
      </aside>

      {/* Floating HUD */}
      <div className="fixed bottom-4 left-[272px] z-30 flex gap-4">
        <div className="bg-surface/80 glass border border-surface-border px-3 py-1 text-data-sm text-[10px] text-primary flex items-center gap-2 font-mono">
          <span className="w-2 h-2 bg-primary rounded-full animate-pulse" /> LIVE_FEED: CONECTADO
        </div>
        <div className="bg-surface/80 glass border border-surface-border px-3 py-1 text-data-sm text-[10px] text-outline font-mono">
          {hasRealScores ? "CPU: 24% | RAM: 1.2GB | SENSORES: ATIVOS" : "SEM BASE REAL | AGUARDANDO SCORES | SENSORES EM ESPERA"}
        </div>
      </div>

      <style>{`
        @keyframes sweep { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        @keyframes scanH { 0%, 100% { transform: translateY(-150px); opacity: 0; } 50% { transform: translateY(150px); opacity: 1; } }
      `}</style>
    </div>
  );
}

export const Route = createFileRoute("/dashboard/")({
  component: DashboardPage,
});

