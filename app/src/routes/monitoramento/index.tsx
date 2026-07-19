import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect, useMemo } from "react";
import {
  Activity,
  AlertTriangle,
  Globe,
  Plus,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
  RefreshCw,
  Search,
  ExternalLink,
  Flame,
  FileCheck2,
  Trash2,
} from "lucide-react";
import { useCampanha } from "~/hooks/useCampanha";
import { supabase } from "~/lib/supabase";
import { invokeEdgeFunction } from "~/lib/edgeHelpers";
import { SinalVerdeModal } from "~/components/ui/SinalVerdeModal";
import { FacebookObserverConfig } from "~/components/radar/FacebookObserverConfig";
import { FeedNoticias } from "~/components/radar/FeedNoticias";

interface MonitoredTerm {
  id: string;
  term: string;
  term_type: "candidato" | "concorrente" | "partido" | "tema" | "crise" | "territorio" | "outro";
  is_active: boolean;
  source_scope: "news" | "social" | "all";
}

interface ReputationMention {
  id: string;
  title: string;
  summary: string;
  source_name: string;
  source_url: string;
  sentiment: "positivo" | "neutro" | "negativo" | "critico" | "oportunidade";
  reputational_risk: number;
  political_risk: number;
  communication_risk: number;
  legal_attention_level: number;
  urgency_score: number;
  ai_summary: string;
  ai_recommendation: string;
  recommended_action: string;
  status: string;
  created_at: string;
  monitored_term?: { term: string };
}

interface CrisisAlert {
  id: string;
  title: string;
  severity: "baixo" | "medio" | "alto" | "critico";
  status: string;
  recommended_response: string;
  recommended_tone: string;
  created_at: string;
}

function ReputationMonitorPage() {
  const { campanha, loading: loadingCampanha } = useCampanha();
  const [terms, setTerms] = useState<MonitoredTerm[]>([]);
  const [mentions, setMentions] = useState<ReputationMention[]>([]);
  const [alerts, setAlerts] = useState<CrisisAlert[]>([]);
  const [loadingData, setLoadingData] = useState(true);

  // Varredura states
  const [executingVarredura, setExecutingVarredura] = useState(false);
  const [varreduraResult, setVarreduraResult] = useState<string | null>(null);

  // Add term form states
  const [newTerm, setNewTerm] = useState("");
  const [newTermType, setNewTermType] = useState<MonitoredTerm["term_type"]>("candidato");
  const [newTermScope, setNewTermScope] = useState<MonitoredTerm["source_scope"]>("all");
  const [addingTerm, setAddingTerm] = useState(false);

  // Sinal Verde Modal
  const [selectedMentionForSinalVerde, setSelectedMentionForSinalVerde] = useState<ReputationMention | null>(null);
  const [isSinalVerdeOpen, setIsSinalVerdeOpen] = useState(false);

  // Fetch initial data
  const fetchData = async () => {
    if (!campanha?.id) return;
    setLoadingData(true);
    try {
      // Fetch Terms
      const { data: termsData } = await (supabase as any)
        .from("monitored_terms")
        .select("*")
        .eq("campaign_id", campanha.id)
        .order("created_at", { ascending: false });
      setTerms(termsData || []);

      // Fetch Mentions from noticias_monitoramento (substituting reputation_mentions)
      const { data: mentionsData } = await (supabase as any)
        .from("noticias_monitoramento")
        .select(`
          id, titulo, resumo, url, publicado_at, sentimento,
          fontes_monitoramento(nome)
        `)
        .order("publicado_at", { ascending: false })
        .limit(25);

      const mappedMentions = (mentionsData || []).map((n: any) => ({
        id: n.id,
        title: n.titulo,
        summary: n.resumo || "",
        source_name: n.fontes_monitoramento?.nome || "Firecrawl",
        source_url: n.url,
        sentiment: n.sentimento === "alerta" ? "critico" : (n.sentimento || "neutro"),
        reputational_risk: (n.sentimento === "alerta" || n.sentimento === "negativo") ? 8 : 2,
        political_risk: (n.sentimento === "alerta" || n.sentimento === "negativo") ? 7 : 2,
        communication_risk: (n.sentimento === "alerta" || n.sentimento === "negativo") ? 6 : 1,
        legal_attention_level: 1,
        urgency_score: (n.sentimento === "alerta" || n.sentimento === "negativo") ? 8 : 3,
        ai_summary: n.resumo || "",
        ai_recommendation: "",
        recommended_action: "",
        status: "aberto",
        created_at: n.publicado_at,
        monitored_term: { term: "Geral" }
      }));

      setMentions(mappedMentions);

      // Fetch Crisis Alerts
      const { data: alertsData } = await (supabase as any)
        .from("crisis_alerts")
        .select("*")
        .eq("campaign_id", campanha.id)
        .eq("status", "aberto")
        .order("created_at", { ascending: false });
      setAlerts(alertsData || []);
    } catch (err) {
      console.error("Erro carregando dados de reputação:", err);
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [campanha?.id]);

  // Run Manual Varredura
  const handleExecutarVarredura = async () => {
    if (!campanha?.id) return;
    setExecutingVarredura(true);
    setVarreduraResult(null);

    try {
      const { data, error } = await invokeEdgeFunction("monitor-reputation", {
        body: { campaign_id: campanha.id },
      });

      if (error) throw error;

      if (data?.inserted > 0) {
        setVarreduraResult(`Varredura concluída. ${data.inserted} novas menções encontradas!`);
      } else {
        setVarreduraResult("Nenhuma nova menção encontrada.");
      }

      // Reload data
      await fetchData();
    } catch (err: any) {
      console.error("Erro ao varrer reputação:", err);
      setVarreduraResult(`Erro ao executar varredura: ${err.message || "Tente novamente."}`);
    } finally {
      setExecutingVarredura(false);
    }
  };

  // Add Monitored Term
  const handleAddTerm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!campanha?.id || !newTerm.trim()) return;
    setAddingTerm(true);

    try {
      const { error } = await (supabase as any).from("monitored_terms").insert({
        campaign_id: campanha.id,
        term: newTerm.trim(),
        term_type: newTermType,
        source_scope: newTermScope,
        is_active: true,
      });

      if (error) throw error;

      setNewTerm("");
      await fetchData();
    } catch (err: any) {
      console.error("Erro ao adicionar termo:", err);
      alert(`Erro: ${err.message}`);
    } finally {
      setAddingTerm(false);
    }
  };

  // Deactivate Monitored Term
  const handleToggleTerm = async (id: string, currentActive: boolean) => {
    try {
      const { error } = await (supabase as any)
        .from("monitored_terms")
        .update({ is_active: !currentActive })
        .eq("id", id);

      if (error) throw error;
      await fetchData();
    } catch (err) {
      console.error("Erro ao alterar termo:", err);
    }
  };

  // Send to Crisis Alerts manual trigger
  const handleSendToCrisis = async (mention: ReputationMention) => {
    try {
      const { error } = await (supabase as any).from("crisis_alerts").insert({
        campaign_id: campanha!.id,
        mention_id: mention.id,
        alert_type: "reputacao",
        severity: mention.reputational_risk >= 9 ? "critico" : mention.reputational_risk >= 7 ? "alto" : "medio",
        title: `Encaminhado da Reputação: ${mention.title.substring(0, 80)}...`,
        description: mention.ai_summary || mention.summary,
        recommended_response: mention.ai_recommendation,
        recommended_tone: "preventivo",
        status: "aberto",
      });

      if (error) throw error;
      alert("Enviado para a Sala de Crise com sucesso!");
      await fetchData();
    } catch (err: any) {
      console.error("Erro ao enviar para crise:", err);
      alert(`Erro: ${err.message}`);
    }
  };

  // Stats
  const stats = useMemo(() => {
    let positive = 0, negative = 0, critical = 0, neutro = 0, oportunidade = 0;
    let totalRepRisk = 0;

    mentions.forEach((m) => {
      if (m.sentiment === "positivo") positive++;
      else if (m.sentiment === "negativo") negative++;
      else if (m.sentiment === "critico") critical++;
      else if (m.sentiment === "oportunidade") oportunidade++;
      else neutro++;

      totalRepRisk += m.reputational_risk;
    });

    const averageRisk = mentions.length ? (totalRepRisk / mentions.length).toFixed(1) : "0.0";
    
    // Predominant sentiment
    const counts = { positive, negative, critical, neutro, oportunidade };
    const predominant = Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];

    const sentimentLabels: Record<string, string> = {
      positive: "POSITIVO",
      negative: "NEGATIVO",
      critical: "CRÍTICO",
      neutro: "NEUTRO",
      oportunidade: "OPORTUNIDADE",
    };

    return {
      total: mentions.length,
      predominant: sentimentLabels[predominant] || "NEUTRO",
      activeAlerts: alerts.length,
      averageRisk,
      activeTerms: terms.filter((t) => t.is_active).length,
    };
  }, [mentions, alerts, terms]);

  if (loadingCampanha || (loadingData && mentions.length === 0)) {
    return (
      <div className="h-[calc(100vh-6rem)] flex items-center justify-center">
        <div className="p-8 border border-primary/30 flex flex-col items-center bg-[#0E0E0E]" style={{ boxShadow: "0 0 20px rgba(88, 255, 58, 0.15)" }}>
          <div className="w-12 h-12 border-2 border-primary border-t-transparent animate-spin mb-4" />
          <span className="text-label-caps text-primary tracking-widest text-sm animate-pulse">CARREGANDO SISTEMA DE ESCUTA...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="h-[calc(100vh-6rem)] overflow-y-auto p-6 space-y-6 font-mono text-xs">
      
      {/* ── HEADER ── */}
      <div className="flex justify-between items-start border-b border-surface-border pb-4 flex-wrap gap-4">
        <div>
          <div className="flex items-center gap-3">
            <Activity className="w-6 h-6 text-primary" />
            <h1 className="text-lg font-bold text-on-surface uppercase tracking-wider">Monitoramento de Reputação</h1>
            <span className="bg-primary/10 border border-primary/30 text-primary px-2 py-0.5 text-[9px] font-bold">
              VARREDURA MANUAL E PERIÓDICA
            </span>
          </div>
          <p className="text-on-surface-variant text-xs mt-1">
            Acompanhe menções públicas, riscos reputacionais emergentes e alertas de crise da campanha.
          </p>
          <p className="text-[10px] text-outline mt-1 italic">
            * Classificação automatizada sujeita à revisão humana. Fontes sociais reais devem sempre vir com URL de origem.
          </p>
        </div>

        <div className="flex flex-col items-end gap-2">
          <button
            onClick={handleExecutarVarredura}
            disabled={executingVarredura}
            className="flex items-center gap-2 border border-primary text-primary px-5 py-2.5 text-xs font-mono tracking-widest hover:bg-primary hover:text-[#050505] transition-all disabled:opacity-50"
            style={{ boxShadow: "0 0 12px rgba(88, 255, 58, 0.2)" }}
          >
            {executingVarredura ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                EXECUTANDO VARREDURA...
              </>
            ) : (
              <>
                <Search className="w-4 h-4" />
                EXECUTAR VARREDURA DE REPUTAÇÃO
              </>
            )}
          </button>
          {varreduraResult && (
            <span className="text-[10px] text-primary mt-1 border border-primary/20 bg-primary/5 px-2 py-0.5">
              {varreduraResult}
            </span>
          )}
        </div>
      </div>

      {/* ── METRICS PANELS ── */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <div className="bg-surface-low border border-surface-border p-4">
          <p className="text-[10px] text-outline tracking-widest">TOTAL DE MENÇÕES</p>
          <p className="text-2xl font-bold text-primary mt-1">{stats.total}</p>
        </div>
        <div className="bg-surface-low border border-surface-border p-4">
          <p className="text-[10px] text-outline tracking-widest">SENTIMENTO PREDOMINANTE</p>
          <p className="text-lg font-bold text-on-surface mt-2">{stats.predominant}</p>
        </div>
        <div className="bg-surface-low border border-surface-border p-4">
          <p className="text-[10px] text-outline tracking-widest">ALERTAS ATIVOS</p>
          <p className="text-2xl font-bold text-critical mt-1">{stats.activeAlerts}</p>
        </div>
        <div className="bg-surface-low border border-surface-border p-4">
          <p className="text-[10px] text-outline tracking-widest">RISCO REPUTACIONAL MÉDIO</p>
          <p className="text-2xl font-bold text-warning mt-1">{stats.averageRisk}/10</p>
        </div>
        <div className="bg-surface-low border border-surface-border p-4">
          <p className="text-[10px] text-outline tracking-widest">TERMOS ATIVOS</p>
          <p className="text-2xl font-bold text-on-surface mt-1">{stats.activeTerms}</p>
        </div>
        <div className="bg-surface-low border border-surface-border p-4">
          <p className="text-[10px] text-outline tracking-widest">TIPO DE FONTE</p>
          <p className="text-sm font-bold text-primary mt-2">FONTE PÚBLICA / RSS</p>
        </div>
      </div>

      <section className="border border-surface-border bg-[#0E0E0E]">
        <div className="border-b border-surface-border px-4 py-3 flex items-center justify-between">
          <h2 className="text-sm font-bold text-primary uppercase tracking-wider flex items-center gap-2">
            <Globe className="w-4 h-4" /> Notícias reais do RJ
          </h2>
          <span className="text-[9px] text-outline">FONTE: FIRECRAWL</span>
        </div>
        <FeedNoticias sg_uf={campanha?.sg_uf ?? "RJ"} className="h-[430px] w-full border-l-0" maxItems={25} />
      </section>

      {/* ── MAIN CONTENT GRID ── */}
      <div className="grid grid-cols-12 gap-6">

        {/* TIMELINE DE MENÇÕES (7 Colunas) */}
        <div className="col-span-12 lg:col-span-8 space-y-4">
          <h2 className="text-sm font-bold text-primary uppercase tracking-wider flex items-center gap-2">
            <Globe className="w-4 h-4" /> TIMELINE DE MENÇÕES PÚBLICAS
          </h2>

          <div className="space-y-4">
            {mentions.length === 0 ? (
              <div className="p-8 border border-dashed border-surface-border text-center text-outline bg-surface-low">
                Nenhuma menção capturada ainda. Insira termos monitorados e clique em "Executar Varredura de Reputação" para começar.
              </div>
            ) : (
              mentions.map((item) => {
                const isNegativeOrCritical = item.sentiment === "negativo" || item.sentiment === "critico";
                const isPositive = item.sentiment === "positivo" || item.sentiment === "oportunidade";

                return (
                  <div
                    key={item.id}
                    className={`border p-4 bg-[#0E0E0E] relative transition-all ${
                      isNegativeOrCritical
                        ? "border-critical/40 hover:border-critical"
                        : "border-surface-border hover:border-primary/40"
                    }`}
                    style={{ borderLeftWidth: 4, borderLeftColor: isNegativeOrCritical ? "#FF5C5C" : isPositive ? "#58FF3A" : "#a3a3a3" }}
                  >
                    {/* Source & Tags */}
                    <div className="flex justify-between items-center mb-2 flex-wrap gap-2">
                      <span className="text-[10px] text-outline uppercase font-bold flex items-center gap-1.5">
                        {item.source_name} · Termo: {item.monitored_term?.term || "Geral"}
                      </span>
                      <div className="flex gap-2">
                        <span className={`px-2 py-0.5 border text-[9px] font-bold uppercase ${
                          isNegativeOrCritical
                            ? "bg-critical/10 text-critical border-critical/30"
                            : isPositive
                            ? "bg-[#58FF3A]/10 text-[#58FF3A] border-[#58FF3A]/30"
                            : "bg-surface-subtle text-on-surface border-surface-border"
                        }`}>
                          {item.sentiment}
                        </span>
                        <span className="text-[9px] text-outline">
                          {new Date(item.created_at).toLocaleString("pt-BR")}
                        </span>
                      </div>
                    </div>

                    {/* Title & Summary */}
                    <h3 className="text-sm font-bold text-on-surface leading-snug mb-2">
                      {item.title}
                    </h3>
                    <p className="text-on-surface-variant text-[11px] leading-relaxed mb-4">
                      {item.summary || item.ai_summary}
                    </p>

                    {/* Risk Indicators */}
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 border-t border-b border-surface-border/50 py-3 mb-4 text-[10px]">
                      <div>
                        <span className="text-outline block">Risco Reputacional</span>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <div className="w-full bg-surface-subtle h-1.5 rounded-full overflow-hidden">
                            <div className="bg-warning h-full" style={{ width: `${item.reputational_risk * 10}%` }} />
                          </div>
                          <span className="font-bold text-on-surface font-mono">{item.reputational_risk}/10</span>
                        </div>
                      </div>
                      <div>
                        <span className="text-outline block">Risco Político</span>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <div className="w-full bg-surface-subtle h-1.5 rounded-full overflow-hidden">
                            <div className="bg-primary h-full" style={{ width: `${item.political_risk * 10}%` }} />
                          </div>
                          <span className="font-bold text-on-surface font-mono">{item.political_risk}/10</span>
                        </div>
                      </div>
                      <div>
                        <span className="text-outline block">Risco Comunicação</span>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <div className="w-full bg-surface-subtle h-1.5 rounded-full overflow-hidden">
                            <div className="bg-cyan-400 h-full" style={{ width: `${item.communication_risk * 10}%` }} />
                          </div>
                          <span className="font-bold text-on-surface font-mono">{item.communication_risk}/10</span>
                        </div>
                      </div>
                      <div>
                        <span className="text-outline block">Atenção Jurídica</span>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <div className="w-full bg-surface-subtle h-1.5 rounded-full overflow-hidden">
                            <div className="bg-red-400 h-full" style={{ width: `${item.legal_attention_level * 10}%` }} />
                          </div>
                          <span className="font-bold text-on-surface font-mono">{item.legal_attention_level}/10</span>
                        </div>
                      </div>
                      <div>
                        <span className="text-outline block">Pontuação Urgência</span>
                        <span className="font-bold text-on-surface block mt-1 font-mono">{item.urgency_score}/10</span>
                      </div>
                    </div>

                    {/* AI Recommendation */}
                    {item.ai_recommendation && (
                      <div className="bg-surface-subtle p-3 border border-surface-border mb-4">
                        <span className="text-primary font-bold block mb-1">RECOMENDAÇÃO DA IA:</span>
                        <p className="text-on-surface-variant text-[11px] leading-relaxed italic">
                          "{item.ai_recommendation}"
                        </p>
                      </div>
                    )}

                    {/* Actions */}
                    <div className="flex justify-between items-center flex-wrap gap-2">
                      <a
                        href={item.source_url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-primary hover:underline flex items-center gap-1 font-bold text-[10px]"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        ABRIR ORIGEM
                      </a>

                      <div className="flex gap-2">
                        {item.legal_attention_level >= 7 && (
                          <button
                            onClick={() => {
                              setSelectedMentionForSinalVerde(item);
                              setIsSinalVerdeOpen(true);
                            }}
                            className="px-3 py-1.5 border border-primary text-primary hover:bg-primary hover:text-background transition-all font-bold flex items-center gap-1 text-[10px] uppercase"
                          >
                            <FileCheck2 className="w-3.5 h-3.5" />
                            Validar no Sinal Verde
                          </button>
                        )}
                        <button
                          onClick={() => handleSendToCrisis(item)}
                          className="px-3 py-1.5 border border-critical text-critical hover:bg-critical hover:text-background transition-all font-bold flex items-center gap-1 text-[10px] uppercase"
                        >
                          <Flame className="w-3.5 h-3.5" />
                          Enviar para Crise
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* SIDEBAR DE CONFIGURAÇÃO: TERMOS MONITORADOS & ALERTAS DE CRISE (4 Colunas) */}
        <div className="col-span-12 lg:col-span-4 space-y-6">

          {/* TERMOS MONITORADOS */}
          <div className="border border-surface-border bg-[#0E0E0E] p-4 space-y-4">
            <h2 className="text-xs font-bold text-primary uppercase tracking-wider flex items-center gap-2">
              <Search className="w-4 h-4" /> TERMOS MONITORADOS
            </h2>

            <form onSubmit={handleAddTerm} className="space-y-3 border-b border-surface-border pb-4">
              <div>
                <label className="text-[10px] text-outline block mb-1">Novo Termo de Busca</label>
                <input
                  type="text"
                  required
                  placeholder="ex: Candidato Niterói"
                  value={newTerm}
                  onChange={(e) => setNewTerm(e.target.value)}
                  className="w-full bg-[#050505] border border-surface-border p-2 text-on-surface font-mono outline-none focus:border-primary text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] text-outline block mb-1">Tipo de Termo</label>
                  <select
                    value={newTermType}
                    onChange={(e) => setNewTermType(e.target.value as any)}
                    className="w-full bg-[#050505] border border-surface-border p-2 text-on-surface font-mono outline-none focus:border-primary text-[10px]"
                  >
                    <option value="candidato">Candidato</option>
                    <option value="concorrente">Concorrente</option>
                    <option value="partido">Partido</option>
                    <option value="tema">Tema</option>
                    <option value="crise">Crise</option>
                    <option value="territorio">Território</option>
                    <option value="outro">Outro</option>
                  </select>
                </div>

                <div>
                  <label className="text-[10px] text-outline block mb-1">Escopo de Busca</label>
                  <select
                    value={newTermScope}
                    onChange={(e) => setNewTermScope(e.target.value as any)}
                    className="w-full bg-[#050505] border border-surface-border p-2 text-on-surface font-mono outline-none focus:border-primary text-[10px]"
                  >
                    <option value="all">Todas as Fontes</option>
                    <option value="news">Notícias RSS</option>
                  </select>
                </div>
              </div>

              <button
                type="submit"
                disabled={addingTerm}
                className="w-full bg-primary/10 border border-primary/45 hover:bg-primary hover:text-background text-primary py-2 text-label-caps font-bold transition-all flex items-center justify-center gap-1 text-[10px]"
              >
                <Plus className="w-3.5 h-3.5" />
                ADICIONAR TERMO
              </button>
            </form>

            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {terms.length === 0 ? (
                <p className="text-[11px] text-outline text-center py-2">Nenhum termo cadastrado.</p>
              ) : (
                terms.map((t) => (
                  <div key={t.id} className="flex justify-between items-center p-2 bg-[#050505] border border-surface-border/55">
                    <div>
                      <p className="text-[11px] font-bold text-on-surface">{t.term}</p>
                      <span className="text-[9px] text-outline uppercase">{t.term_type} · {t.source_scope}</span>
                    </div>
                    <button
                      onClick={() => handleToggleTerm(t.id, t.is_active)}
                      className={`px-2 py-1 border text-[9px] font-bold transition-all ${
                        t.is_active
                          ? "border-primary/30 text-primary bg-primary/5 hover:bg-primary/10"
                          : "border-outline text-outline bg-surface-subtle"
                      }`}
                    >
                      {t.is_active ? "ATIVO" : "INATIVO"}
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* ALERTAS DE CRISE ATIVOS */}
          <div className="border border-surface-border bg-[#0E0E0E] p-4 space-y-4">
            <h2 className="text-xs font-bold text-critical uppercase tracking-wider flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 animate-pulse" /> ALERTAS DE CRISE ATIVOS
            </h2>

            <div className="space-y-3">
              {alerts.length === 0 ? (
                <div className="p-4 border border-dashed border-surface-border text-center text-outline">
                  Nenhum alerta de crise ativo.
                </div>
              ) : (
                alerts.map((a) => (
                  <div key={a.id} className="border border-critical bg-critical/5 p-3 space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="text-[9px] font-bold text-critical uppercase">
                        RISCO {a.severity}
                      </span>
                      <span className="text-[9px] text-outline">
                        {new Date(a.created_at).toLocaleDateString("pt-BR")}
                      </span>
                    </div>
                    <p className="text-[11px] font-bold text-on-surface leading-snug">
                      {a.title}
                    </p>
                    <p className="text-[10px] text-on-surface-variant italic leading-relaxed">
                      "{a.recommended_response?.substring(0, 120)}..."
                    </p>
                    <div className="pt-2 flex justify-between items-center">
                      <span className="text-[9px] text-outline">TOM: {a.recommended_tone}</span>
                      <a
                        href="/crise"
                        className="text-critical hover:underline font-bold text-[9px] flex items-center gap-1 uppercase"
                      >
                        Abrir Sala de Crise
                      </a>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Integracoes sociais */}
          <div className="border border-surface-border bg-[#0E0E0E] p-4 space-y-3">
            <div className="flex justify-between items-center">
              <h2 className="text-xs font-bold text-outline uppercase tracking-wider">Mídias Proprietárias</h2>
              <span className="bg-blue-500/10 border border-blue-500/30 text-blue-400 px-1.5 py-0.5 text-[8px] font-bold">
                NAO CONECTADO
              </span>
            </div>
            <p className="text-[10px] text-outline italic">
              Nenhuma metrica social sera exibida sem importacao ou conexao oficial da campanha.
            </p>

            <a href="/performance" className="block border border-primary/30 p-2 text-center text-[10px] text-primary hover:bg-primary/10">
              Importar relatorio oficial de midia
            </a>
          </div>

        </div>

      </div>

      {/* ── FACEBOOK INTELLIGENCE ── */}
      <div className="border border-surface-border bg-[#0A0A0A] p-4">
        <FacebookObserverConfig />
      </div>

      {/* ── MODAL SINAL VERDE ── */}
      <SinalVerdeModal
        isOpen={isSinalVerdeOpen}
        onClose={() => {
          setIsSinalVerdeOpen(false);
          setSelectedMentionForSinalVerde(null);
        }}
        conteudo={selectedMentionForSinalVerde ? `TÍTULO: ${selectedMentionForSinalVerde.title}\nCONTEÚDO: ${selectedMentionForSinalVerde.summary}\nRECOMENDAÇÃO: ${selectedMentionForSinalVerde.ai_recommendation}` : ""}
        tipo="Crise"
        tema="POLÍTICA"
        territorio="Geral"
        onSaveToLibrary={async (result) => {
          alert(`Parecer gerado no Sinal Verde: ${result.status_juridico}`);
          setIsSinalVerdeOpen(false);
          setSelectedMentionForSinalVerde(null);
          await fetchData();
        }}
      />

    </div>
  );
}

export const Route = createFileRoute("/monitoramento/")({
  component: ReputationMonitorPage,
});
