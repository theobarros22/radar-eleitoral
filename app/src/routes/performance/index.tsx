import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect, useMemo } from "react";
import {
  BarChart3,
  Zap,
  Target,
  MapPin,
  DollarSign,
  TrendingUp,
  RefreshCw,
  Megaphone,
  Users,
  AlertTriangle,
  Copy,
  Upload,
  Database,
  Eye,
  Trash2,
} from "lucide-react";
import { supabase } from "~/lib/supabase";
import { invokeEdgeFunction } from "~/lib/edgeHelpers";
import { useCampanha } from "~/hooks/useCampanha";
import { useSocialAnalytics } from "~/hooks/useSocialAnalytics";
import { getTema, SENTIMENTO_CORES } from "~/lib/temas";
import SocialDataUpload from "~/components/radar/SocialDataUpload";
import { InteligenciaSuperior } from "~/components/candidato/InteligenciaSuperior";

type Aba = "estrategia" | "dados" | "inteligencia";

// ── Types ───────────────────────────────────────────────────
interface EstrategiaTrafego {
  resumo_executivo: string;
  orcamento_sugerido: {
    total_mensal: number;
    meta_ads: number;
    google_ads: number;
    tiktok: number;
  };
  segmentos: Array<{
    nome: string;
    bairros: string[];
    tema_principal: string;
    publico_alvo: string;
    faixa_etaria: string;
    plataforma: string;
    formato: string;
    copy_sugerida: string;
    cta: string;
    investimento_pct: number;
    justificativa: string;
  }>;
  cronograma_semanal: Array<{
    semana: number;
    foco: string;
    acoes: string[];
  }>;
  kpis_esperados: Array<{
    metrica: string;
    meta: string;
    prazo: string;
  }>;
  alertas: string[];
}

interface NoticiaRow {
  id: string;
  titulo: string;
  resumo: string;
  tema: string;
  sentimento: string;
  urgencia: number;
  bairro: string | null;
  municipio: string | null;
  fonte: string | null;
}

// ── Page ────────────────────────────────────────────────────
function PerformanceMidiaPage() {
  const { campanha, loading: loadingCampanha } = useCampanha();
  const [noticias, setNoticias] = useState<NoticiaRow[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [gerando, setGerando] = useState(false);
  const [estrategia, setEstrategia] = useState<EstrategiaTrafego | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [aba, setAba] = useState<Aba>("estrategia");

  const { dados: dadosSociais, contexto: contextoSocial, recarregar } =
    useSocialAnalytics(campanha?.id ?? null);

  async function excluirDadoSocial(id: string) {
    await supabase.from("social_analytics").delete().eq("id", id);
    recarregar();
  }

  // Fetch intelligence data
  useEffect(() => {
    if (!campanha?.id) { setLoadingData(false); return; }
    (async () => {
      try {
        const { data } = await (supabase as any)
          .from("inteligencia_territorial")
          .select("id, titulo, resumo, tema, sentimento, urgencia, bairro, municipio, fonte")
          .eq("campanha_id", campanha.id)
          .eq("ativo", true)
          .order("urgencia", { ascending: false });
        if (data) setNoticias(data);
      } catch {} finally { setLoadingData(false); }
    })();
  }, [campanha?.id]);

  // Stats
  const stats = useMemo(() => {
    const temas: Record<string, number> = {};
    const bairros: Record<string, number> = {};
    let neg = 0, pos = 0;
    noticias.forEach((n) => {
      temas[n.tema] = (temas[n.tema] ?? 0) + 1;
      if (n.bairro) bairros[n.bairro] = (bairros[n.bairro] ?? 0) + 1;
      if (n.sentimento === "negativo") neg++;
      if (n.sentimento === "positivo") pos++;
    });
    return { temas, bairros, neg, pos, total: noticias.length };
  }, [noticias]);

  async function gerarEstrategia() {
    if (!campanha || noticias.length === 0) return;
    setGerando(true);
    setErro(null);

    // Montar contexto dos dados
    const temasResumo = Object.entries(stats.temas)
      .sort((a, b) => b[1] - a[1])
      .map(([t, c]) => `${getTema(t).label}: ${c} alertas`)
      .join(", ");

    const bairrosResumo = Object.entries(stats.bairros)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([b, c]) => `${b} (${c})`)
      .join(", ");

    const doresTop = noticias
      .filter((n) => n.sentimento === "negativo")
      .slice(0, 10)
      .map((n) => `- [${n.tema}] ${n.titulo} (bairro: ${n.bairro ?? "geral"}, urgencia: ${n.urgencia}/10)`)
      .join("\n");

    const oportunidades = noticias
      .filter((n) => n.sentimento === "positivo")
      .slice(0, 5)
      .map((n) => `- [${n.tema}] ${n.titulo} (bairro: ${n.bairro ?? "geral"})`)
      .join("\n");

    const secaoSocial = contextoSocial
      ? `\n${contextoSocial.resumoTexto}\n`
      : "\nDADOS DE MÍDIA SOCIAL: Não disponíveis — use benchmarks do setor eleitoral.\n";

    const instrucoesSocial = contextoSocial
      ? `- Use os CPM/CPC REAIS do candidato (R$ ${contextoSocial.cpmMedio.toFixed(2)} e R$ ${contextoSocial.cpcMedio.toFixed(2)}) para calcular alcance esperado e metas de KPI.
- Taxa de engajamento historica: ${(contextoSocial.taxaEngajamentoMedia * 100).toFixed(2)}% — use como baseline.
- Plataformas mais eficientes: ${contextoSocial.plataformasMaisEficientes.join(", ")} — priorize na distribuicao de orcamento.`
      : "- Nao ha dados reais do candidato. Use benchmarks eleitorais brasileiros (CPM: R$ 8-15, CPC: R$ 1.50-4.00).";

    const prompt = `Voce e um estrategista de trafego pago politico-eleitoral de elite. Gere uma estrategia completa de midia paga para a campanha abaixo.

CANDIDATO: ${campanha.nome_candidato}
CARGO: ${campanha.cargo}
ESTADO: ${campanha.sg_uf}
PARTIDO: ${campanha.sg_partido}
ORCAMENTO DISPONIVEL: R$ ${(campanha.orcamento ?? 50000).toLocaleString("pt-BR")}
${secaoSocial}

DADOS DE INTELIGENCIA TERRITORIAL (coletados pelo Radar Eleitoral):
- Total de sinais: ${stats.total}
- Alertas negativos: ${stats.neg} | Positivos: ${stats.pos}
- Distribuicao por tema: ${temasResumo}
- Bairros mais ativos: ${bairrosResumo}

DORES DETECTADAS (top 10):
${doresTop || "Nenhuma dor detectada"}

OPORTUNIDADES DETECTADAS:
${oportunidades || "Nenhuma oportunidade detectada"}

INSTRUCOES ADICIONAIS:
${instrucoesSocial}

GERE a estrategia no formato JSON abaixo. RETORNE APENAS JSON VALIDO.

{
  "resumo_executivo": "string com 2-3 frases resumindo a estrategia",
  "orcamento_sugerido": {
    "total_mensal": number,
    "meta_ads": number em reais,
    "google_ads": number em reais,
    "tiktok": number em reais
  },
  "segmentos": [
    {
      "nome": "nome do segmento de campanha",
      "bairros": ["bairro1", "bairro2"],
      "tema_principal": "tema do radar",
      "publico_alvo": "descricao do publico",
      "faixa_etaria": "ex: 25-45",
      "plataforma": "Meta Ads / Google Ads / TikTok",
      "formato": "video curto / carrossel / stories / search",
      "copy_sugerida": "texto do anuncio pronto para usar",
      "cta": "call to action",
      "investimento_pct": porcentagem do orcamento,
      "justificativa": "por que investir aqui baseado nos dados"
    }
  ],
  "cronograma_semanal": [
    { "semana": 1, "foco": "descricao", "acoes": ["acao1", "acao2"] }
  ],
  "kpis_esperados": [
    { "metrica": "nome", "meta": "valor esperado", "prazo": "periodo" }
  ],
  "alertas": ["alerta ou risco 1", "alerta 2"]
}

REGRAS:
- Crie 3-5 segmentos de campanha baseados nas DORES e OPORTUNIDADES reais
- Cada segmento deve ter copy PRONTA para usar
- Distribua o orcamento de forma inteligente (mais dinheiro onde ha mais dor + mais eleitores)
- Inclua cronograma de 4 semanas
- KPIs devem ser metricas reais de midia paga (CPM, CPC, CTR, alcance, frequencia)
- Alertas sobre riscos eleitorais ou legais relevantes`;

    try {
      const { data, error } = await invokeEdgeFunction("gerar-estrategia-midia", {
        body: { campanha_id: campanha.id, prompt },
      });

      if (error) throw error;
      if (!data?.estrategia) throw new Error(data?.error ?? "Estrategia nao retornada");

      setEstrategia(data.estrategia as EstrategiaTrafego);
    } catch (e: any) {
      setErro(e.message ?? "Erro ao gerar estrategia");
    } finally {
      setGerando(false);
    }
  }

  function copiarCopy(text: string, index: number) {
    navigator.clipboard.writeText(text);
    setCopiedIndex(index);
    setTimeout(() => setCopiedIndex(null), 2000);
  }

  if (loadingCampanha || loadingData) {
    return (
      <div className="h-[calc(100vh-6rem)] flex items-center justify-center">
        <div className="p-8 border border-primary/30 flex flex-col items-center bg-[#0E0E0E]" style={{ boxShadow: "0 0 20px rgba(88, 255, 58, 0.15)" }}>
          <div className="w-12 h-12 border-2 border-primary border-t-transparent animate-spin mb-4" />
          <span className="text-label-caps text-primary tracking-widest text-sm animate-pulse">CARREGANDO DADOS...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="h-[calc(100vh-6rem)] overflow-y-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <BarChart3 className="w-6 h-6 text-primary" />
          <div>
            <h1 className="text-lg font-bold text-on-surface">Estrategia de Trafego Pago</h1>
            <p className="text-xs text-on-surface-variant">
              {campanha?.nome_candidato} · {campanha?.cargo} · {campanha?.sg_uf}
            </p>
          </div>
        </div>
        <button
          onClick={gerarEstrategia}
          disabled={gerando || noticias.length === 0}
          className="flex items-center gap-2 border border-primary text-primary px-5 py-2.5 text-sm font-mono tracking-widest hover:bg-primary hover:text-[#050505] transition-all disabled:opacity-50"
          style={{ boxShadow: "0 0 12px rgba(88, 255, 58, 0.2)" }}
        >
          {gerando ? (
            <>
              <RefreshCw className="w-4 h-4 animate-spin" />
              GERANDO ESTRATEGIA...
            </>
          ) : (
            <>
              <Zap className="w-4 h-4" />
              GERAR ESTRATEGIA DE TRAFEGO
            </>
          )}
        </button>
      </div>

      {/* Context cards */}
      <div className="grid grid-cols-4 gap-4">
        <div className="bg-surface-low border border-surface-border p-4">
          <p className="text-[10px] text-outline tracking-widest">SINAIS CAPTADOS</p>
          <p className="text-2xl font-bold text-primary font-mono mt-1">{stats.total}</p>
        </div>
        <div className="bg-surface-low border border-surface-border p-4">
          <p className="text-[10px] text-outline tracking-widest">DORES DETECTADAS</p>
          <p className="text-2xl font-bold text-critical font-mono mt-1">{stats.neg}</p>
        </div>
        <div className="bg-surface-low border border-surface-border p-4">
          <p className="text-[10px] text-outline tracking-widest">OPORTUNIDADES</p>
          <p className="text-2xl font-bold text-positive font-mono mt-1">{stats.pos}</p>
        </div>
        <div
          className={`p-4 border cursor-pointer transition-all ${
            dadosSociais.length > 0
              ? "bg-primary/10 border-primary/40"
              : "bg-surface-low border-surface-border hover:border-primary/30"
          }`}
          onClick={() => setAba("dados")}
        >
          <p className="text-[10px] text-outline tracking-widest">DADOS SOCIAIS</p>
          <p className={`text-2xl font-bold font-mono mt-1 ${dadosSociais.length > 0 ? "text-primary" : "text-on-surface-variant"}`}>
            {dadosSociais.length}
          </p>
          {dadosSociais.length === 0 && <p className="text-[10px] text-primary/60 mt-1">Importar →</p>}
        </div>
      </div>

      {/* Banner dados sociais ativos */}
      {contextoSocial && (
        <div className="bg-primary/5 border border-primary/20 p-4 flex items-center gap-4">
          <Database className="w-4 h-4 text-primary shrink-0" />
          <div className="flex-1">
            <p className="text-xs text-primary font-bold">DADOS REAIS DO CANDIDATO ATIVOS</p>
            <p className="text-[11px] text-on-surface-variant mt-0.5">
              CPM real: R$ {contextoSocial.cpmMedio.toFixed(2)} · CPC real: R$ {contextoSocial.cpcMedio.toFixed(2)} ·
              Engajamento: {(contextoSocial.taxaEngajamentoMedia * 100).toFixed(2)}% ·
              Top plataformas: {contextoSocial.plataformasMaisEficientes.join(", ")}
            </p>
          </div>
          <span className="text-[10px] text-primary/60 border border-primary/20 px-2 py-0.5 shrink-0">IA JÁ USA ESSES DADOS</span>
        </div>
      )}

      {/* Abas */}
      <div className="flex border-b border-surface-border">
        {(["estrategia", "inteligencia", "dados"] as Aba[]).map((a) => (
          <button
            key={a}
            onClick={() => setAba(a)}
            className={`px-5 py-2.5 text-sm font-mono tracking-widest transition-colors flex items-center gap-2 ${
              aba === a ? "border-b-2 border-primary text-primary" : "text-on-surface-variant hover:text-on-surface"
            }`}
          >
            {a === "estrategia" ? <><Eye className="w-3 h-3" />ESTRATEGIA</> : a === "inteligencia" ? <><Zap className="w-3 h-3" />INTELIGÊNCIA SUPERIOR</> : (
              <><Upload className="w-3 h-3" />DADOS DE MIDIA
                {dadosSociais.length > 0 && (
                  <span className="bg-primary text-[#050505] text-[9px] font-bold px-1.5 py-0.5 rounded-full">{dadosSociais.length}</span>
                )}
              </>
            )}
          </button>
        ))}
      </div>

      {aba === "inteligencia" && <div className="h-[calc(100vh-18rem)] min-h-[560px]"><InteligenciaSuperior campanhaId={campanha?.id ?? null} cdMunicipio={campanha?.nm_municipio ?? null} sgUf={campanha?.sg_uf} /></div>}

      {/* ── ABA DADOS ── */}
      {aba === "dados" && (
        <div className="space-y-6">
          <div className="bg-surface-low border border-surface-border p-6">
            <div className="flex items-center gap-2 mb-4">
              <Upload className="w-4 h-4 text-primary" />
              <h3 className="text-[10px] text-primary tracking-widest font-bold">IMPORTAR DADOS DE REDES SOCIAIS</h3>
            </div>
            <p className="text-xs text-on-surface-variant mb-5">
              Importe relatórios do Meta Business Suite, Google Ads ou TikTok for Business.
              Os dados serão usados pela IA para calibrar CPM, CPC e alcance com base no histórico real do candidato.
            </p>
            {campanha?.id && <SocialDataUpload campanhaId={campanha.id} onSucesso={recarregar} />}
          </div>

          {dadosSociais.length > 0 && (
            <div className="bg-surface-low border border-surface-border p-6 space-y-4">
              <h3 className="text-[10px] text-outline tracking-widest">IMPORTAÇÕES SALVAS ({dadosSociais.length})</h3>
              {contextoSocial && (
                <div className="grid grid-cols-3 gap-3">
                  {[
                    { label: "ALCANCE TOTAL", value: (contextoSocial.alcanceOrganicoTotal + contextoSocial.alcancePagoTotal).toLocaleString("pt-BR") },
                    { label: "CUSTO TOTAL MÍDIA", value: `R$ ${contextoSocial.custoTotalMidia.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}` },
                    { label: "ENGAJAMENTO MÉDIO", value: `${(contextoSocial.taxaEngajamentoMedia * 100).toFixed(2)}%` },
                    { label: "CPM MÉDIO REAL", value: `R$ ${contextoSocial.cpmMedio.toFixed(2)}` },
                    { label: "CPC MÉDIO REAL", value: `R$ ${contextoSocial.cpcMedio.toFixed(2)}` },
                    { label: "TOP PLATAFORMAS", value: contextoSocial.plataformasMaisEficientes.join(", ") || "—" },
                  ].map((m) => (
                    <div key={m.label} className="border border-surface-border p-3">
                      <p className="text-[10px] text-outline">{m.label}</p>
                      <p className="text-sm font-bold text-primary font-mono mt-1">{m.value}</p>
                    </div>
                  ))}
                </div>
              )}
              <div className="space-y-2">
                {dadosSociais.map((d) => {
                  const ico: Record<string, string> = { facebook: "📘", instagram: "📸", google_ads: "🔍", tiktok: "🎵", outro: "📊" };
                  return (
                    <div key={d.id} className="flex items-center gap-3 border border-surface-border p-3">
                      <span className="text-lg">{ico[d.plataforma] ?? "📊"}</span>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-bold text-on-surface truncate">{d.arquivo_nome}</p>
                        <p className="text-[10px] text-on-surface-variant">
                          {(d.plataforma ?? "OUTRO").toUpperCase()} · {d.periodo_inicio} → {d.periodo_fim}
                          {d.alcance_total ? ` · Alcance: ${Number(d.alcance_total).toLocaleString("pt-BR")}` : ""}
                          {d.custo_total ? ` · Custo: R$ ${Number(d.custo_total).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}` : ""}
                        </p>
                      </div>
                      <button onClick={() => excluirDadoSocial(d.id)} className="text-on-surface-variant hover:text-critical transition-colors p-1">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="bg-surface-low border border-surface-border p-6">
            <h3 className="text-[10px] text-outline tracking-widest mb-3">COMO EXPORTAR OS DADOS</h3>
            <div className="grid grid-cols-3 gap-4">
              {[
                { plat: "📘 Facebook / Instagram", steps: ["Meta Business Suite → Insights", "Selecione o período", "Clique em 'Exportar dados'", "Formato CSV"] },
                { plat: "🔍 Google Ads", steps: ["Google Ads → Relatórios", "Selecione campanha / período", "Download → CSV ou Excel"] },
                { plat: "🎵 TikTok Ads", steps: ["TikTok for Business → Relatórios", "Personalize as métricas", "Exportar → CSV"] },
              ].map((g) => (
                <div key={g.plat} className="space-y-2">
                  <p className="text-xs font-bold text-on-surface">{g.plat}</p>
                  {g.steps.map((s, i) => (
                    <p key={i} className="text-[11px] text-on-surface-variant flex gap-2">
                      <span className="text-primary/60 shrink-0">{i + 1}.</span>{s}
                    </p>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── ABA ESTRATEGIA ── */}
      {aba === "estrategia" && noticias.length === 0 && (
        <div className="bg-surface-low border border-primary/20 p-8 text-center">
          <Target className="w-12 h-12 text-primary/30 mx-auto mb-4" />
          <p className="text-on-surface-variant">Nenhum dado de inteligencia disponivel.</p>
          <p className="text-xs text-on-surface-variant mt-1">Execute uma varredura no Dashboard ou Mapa Tatico primeiro.</p>
        </div>
      )}

      {aba === "estrategia" && erro && (
        <div className="bg-critical/10 border border-critical/30 p-4 flex items-center gap-3">
          <AlertTriangle className="w-5 h-5 text-critical shrink-0" />
          <p className="text-sm text-critical">{erro}</p>
        </div>
      )}

      {/* Estrategia gerada */}
      {aba === "estrategia" && estrategia && (
        <div className="space-y-6">
          {/* Resumo executivo */}
          <div className="bg-surface-low border border-primary/30 p-6" style={{ boxShadow: "0 0 15px rgba(88, 255, 58, 0.08)" }}>
            <h3 className="text-label-caps text-primary text-[10px] mb-2 flex items-center gap-2">
              <span className="w-1 h-3 bg-primary" /> RESUMO EXECUTIVO
            </h3>
            <p className="text-on-surface text-sm leading-relaxed">{estrategia.resumo_executivo}</p>
          </div>

          {/* Orcamento */}
          <div className="bg-surface-low border border-surface-border p-6">
            <h3 className="text-label-caps text-[10px] text-outline mb-4 flex items-center gap-2">
              <DollarSign className="w-3 h-3" /> DISTRIBUICAO DE ORCAMENTO
            </h3>
            <div className="grid grid-cols-4 gap-4">
              <div className="border border-surface-border p-3 text-center">
                <p className="text-[10px] text-outline">TOTAL MENSAL</p>
                <p className="text-xl font-bold text-primary font-mono">
                  R$ {(estrategia.orcamento_sugerido.total_mensal ?? 0).toLocaleString("pt-BR")}
                </p>
              </div>
              {[
                { label: "META ADS", value: estrategia.orcamento_sugerido.meta_ads, cor: "#3b82f6" },
                { label: "GOOGLE ADS", value: estrategia.orcamento_sugerido.google_ads, cor: "#f59e0b" },
                { label: "TIKTOK", value: estrategia.orcamento_sugerido.tiktok, cor: "#ec4899" },
              ].map((p) => (
                <div key={p.label} className="border border-surface-border p-3 text-center">
                  <p className="text-[10px] text-outline">{p.label}</p>
                  <p className="text-lg font-bold font-mono" style={{ color: p.cor }}>
                    R$ {(p.value ?? 0).toLocaleString("pt-BR")}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Segmentos de campanha */}
          <div>
            <h3 className="text-label-caps text-[10px] text-outline mb-4 flex items-center gap-2">
              <Target className="w-3 h-3" /> SEGMENTOS DE CAMPANHA ({estrategia.segmentos?.length ?? 0})
            </h3>
            <div className="space-y-4">
              {(estrategia.segmentos ?? []).map((seg, i) => {
                const tema = getTema(seg.tema_principal);
                return (
                  <div key={i} className="bg-surface-low border border-surface-border overflow-hidden">
                    {/* Header */}
                    <div className="flex items-center justify-between p-4 border-b border-surface-border"
                      style={{ borderLeftWidth: 4, borderLeftColor: tema.cor }}>
                      <div className="flex items-center gap-3">
                        <span className="text-[9px] font-bold px-2 py-0.5 tracking-wider"
                          style={{ background: tema.corBg, color: tema.cor }}>
                          {tema.label.toUpperCase()}
                        </span>
                        <span className="text-sm font-bold text-on-surface">{seg.nome}</span>
                      </div>
                      <span className="text-sm font-mono font-bold text-primary">{seg.investimento_pct}%</span>
                    </div>

                    {/* Details */}
                    <div className="p-4 grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <div className="flex items-start gap-2">
                          <MapPin className="w-3 h-3 text-on-surface-variant mt-0.5 shrink-0" />
                          <div>
                            <p className="text-[10px] text-outline">BAIRROS</p>
                            <p className="text-xs text-on-surface">{(seg.bairros ?? []).join(", ")}</p>
                          </div>
                        </div>
                        <div className="flex items-start gap-2">
                          <Users className="w-3 h-3 text-on-surface-variant mt-0.5 shrink-0" />
                          <div>
                            <p className="text-[10px] text-outline">PUBLICO</p>
                            <p className="text-xs text-on-surface">{seg.publico_alvo} · {seg.faixa_etaria}</p>
                          </div>
                        </div>
                        <div className="flex items-start gap-2">
                          <BarChart3 className="w-3 h-3 text-on-surface-variant mt-0.5 shrink-0" />
                          <div>
                            <p className="text-[10px] text-outline">PLATAFORMA / FORMATO</p>
                            <p className="text-xs text-on-surface">{seg.plataforma} · {seg.formato}</p>
                          </div>
                        </div>
                      </div>
                      <div>
                        <p className="text-[10px] text-outline mb-1">JUSTIFICATIVA</p>
                        <p className="text-xs text-on-surface-variant leading-relaxed">{seg.justificativa}</p>
                      </div>
                    </div>

                    {/* Copy sugerida */}
                    <div className="border-t border-surface-border p-4 bg-[#0A0A0A]">
                      <div className="flex items-center justify-between mb-2">
                        <p className="text-[10px] text-primary tracking-widest flex items-center gap-1">
                          <Megaphone className="w-3 h-3" /> COPY PRONTA
                        </p>
                        <button
                          onClick={() => copiarCopy(seg.copy_sugerida, i)}
                          className="flex items-center gap-1 text-[10px] text-on-surface-variant hover:text-primary transition-colors"
                        >
                          <Copy className="w-3 h-3" />
                          {copiedIndex === i ? "COPIADO!" : "COPIAR"}
                        </button>
                      </div>
                      <p className="text-sm text-on-surface italic leading-relaxed">"{seg.copy_sugerida}"</p>
                      <p className="text-xs text-primary mt-2 font-bold">CTA: {seg.cta}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Cronograma */}
          {estrategia.cronograma_semanal && estrategia.cronograma_semanal.length > 0 && (
            <div className="bg-surface-low border border-surface-border p-6">
              <h3 className="text-label-caps text-[10px] text-outline mb-4">CRONOGRAMA SEMANAL</h3>
              <div className="grid grid-cols-4 gap-3">
                {estrategia.cronograma_semanal.map((sem) => (
                  <div key={sem.semana} className="border border-surface-border p-3">
                    <p className="text-[10px] text-primary font-bold mb-1">SEMANA {sem.semana}</p>
                    <p className="text-xs text-on-surface font-bold mb-2">{sem.foco}</p>
                    <div className="space-y-1">
                      {(sem.acoes ?? []).map((a, j) => (
                        <p key={j} className="text-[11px] text-on-surface-variant flex items-start gap-1">
                          <span className="text-primary mt-0.5">-</span> {a}
                        </p>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* KPIs */}
          {estrategia.kpis_esperados && estrategia.kpis_esperados.length > 0 && (
            <div className="bg-surface-low border border-surface-border p-6">
              <h3 className="text-label-caps text-[10px] text-outline mb-4 flex items-center gap-2">
                <TrendingUp className="w-3 h-3" /> KPIS ESPERADOS
              </h3>
              <div className="grid grid-cols-3 gap-3">
                {estrategia.kpis_esperados.map((kpi, i) => (
                  <div key={i} className="border border-surface-border p-3">
                    <p className="text-[10px] text-outline">{kpi.metrica}</p>
                    <p className="text-lg font-bold text-primary font-mono">{kpi.meta}</p>
                    <p className="text-[10px] text-on-surface-variant">{kpi.prazo}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Alertas */}
          {estrategia.alertas && estrategia.alertas.length > 0 && (
            <div className="bg-critical/5 border border-critical/20 p-6">
              <h3 className="text-label-caps text-[10px] text-critical mb-3 flex items-center gap-2">
                <AlertTriangle className="w-3 h-3" /> ALERTAS E RISCOS
              </h3>
              <div className="space-y-2">
                {estrategia.alertas.map((a, i) => (
                  <div key={i} className="flex items-start gap-2">
                    <span className="text-critical text-xs mt-0.5">!</span>
                    <p className="text-sm text-critical/80">{a}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Empty state - antes de gerar */}
      {aba === "estrategia" && !estrategia && noticias.length > 0 && !gerando && (
        <div className="bg-surface-low border border-surface-border p-12 text-center">
          <Zap className="w-16 h-16 text-primary/20 mx-auto mb-4" />
          <p className="text-on-surface font-bold text-lg">Pronto para gerar estrategia</p>
          <p className="text-on-surface-variant text-sm mt-2 max-w-lg mx-auto">
            O Radar detectou {stats.total} sinais em {Object.keys(stats.bairros).length} bairros.
            {contextoSocial
              ? ` + dados reais de mídia (CPM: R$ ${contextoSocial.cpmMedio.toFixed(2)} · CPC: R$ ${contextoSocial.cpcMedio.toFixed(2)}).`
              : " Importe dados de redes sociais para resultados mais precisos."}
          </p>
          {!contextoSocial && (
            <button onClick={() => setAba("dados")} className="mt-3 text-sm text-primary/70 underline hover:text-primary">
              Importar dados de mídia social →
            </button>
          )}
          <div className="flex justify-center gap-6 mt-6">
            {Object.entries(stats.temas).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([tema, count]) => {
              const t = getTema(tema);
              return (
                <div key={tema} className="flex items-center gap-2">
                  <div className="w-2.5 h-2.5 rotate-45" style={{ background: t.cor }} />
                  <span className="text-xs text-on-surface-variant">{t.label}: {count}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export const Route = createFileRoute("/performance/")({
  component: PerformanceMidiaPage,
});
