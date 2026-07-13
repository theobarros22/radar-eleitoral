import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  ClipboardList,
  Plus,
  Filter,
  Sparkles,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Play,
  Shield,
  ThumbsUp,
  Radio,
  Eye,
  Flag,
  MapPin,
  Megaphone,
  Monitor,
  Users,
  FileText,
  Video,
  ChevronDown,
  ChevronUp,
  Calendar,
  User,
  Database,
} from "lucide-react";
import { DataQualityBadge } from "~/components/ui/DataQualityBadge";
import { getConfidenceColor, NOTA_METODOLOGICA } from "~/lib/scores";
import { DATA_SOURCES } from "~/lib/dataQuality";
import { supabase } from "~/lib/supabase";
import { useCampanha } from "~/hooks/useCampanha";

// ─── TIPOS ──────────────────────────────────────────────────────────────────
type StatusAcao =
  | "pendente"
  | "em_producao"
  | "em_compliance"
  | "aprovado"
  | "publicado"
  | "monitorando"
  | "concluido";

type PrioridadeAcao = "ALTA" | "MÉDIA" | "BAIXA";

type TipoAcao =
  | "VIDEO"
  | "CARROSSEL"
  | "ANUNCIO"
  | "VISITA"
  | "EVENTO"
  | "POST"
  | "PESQUISA"
  | "RELATORIO"
  | "COMPLIANCE"
  | "ROTEIRO";

interface Acao {
  id: string;
  tipo: TipoAcao;
  titulo: string;
  descricao: string;
  territorio: string;
  tema: string;
  canal: string;
  prioridade: PrioridadeAcao;
  responsavel: string;
  prazo: string;
  status: StatusAcao;
  signalVerde?: "aguardando" | "aprovado" | "atencao" | "reprovado" | null;
  risco?: "BAIXO" | "MÉDIO" | "ALTO";
  recomendacaoRadar?: string;
  confidenceScore?: number;
  origem?: string;
}

// ─── STATUS CONFIG ────────────────────────────────────────────────────────────
const STATUS_CONFIG: Record<
  StatusAcao,
  { label: string; cor: string; bg: string; Icon: React.ElementType }
> = {
  pendente: { label: "Pendente", cor: "#64748B", bg: "rgba(100,116,139,0.1)", Icon: Clock },
  em_producao: { label: "Em produção", cor: "#F59E0B", bg: "rgba(245,158,11,0.1)", Icon: Play },
  em_compliance: { label: "Em compliance", cor: "#A855F7", bg: "rgba(168,85,247,0.1)", Icon: Shield },
  aprovado: { label: "Aprovado", cor: "#10B981", bg: "rgba(16,185,129,0.1)", Icon: ThumbsUp },
  publicado: { label: "Publicado", cor: "#06B6D4", bg: "rgba(6,182,212,0.1)", Icon: Radio },
  monitorando: { label: "Monitorando", cor: "#3B82F6", bg: "rgba(59,130,246,0.1)", Icon: Eye },
  concluido: { label: "Concluído", cor: "#58FF3A", bg: "rgba(88,255,58,0.1)", Icon: CheckCircle2 },
};

const TIPO_CONFIG: Record<TipoAcao, { Icon: React.ElementType; label: string }> = {
  VIDEO: { Icon: Video, label: "Vídeo" },
  CARROSSEL: { Icon: Monitor, label: "Carrossel" },
  ANUNCIO: { Icon: Megaphone, label: "Anúncio" },
  VISITA: { Icon: MapPin, label: "Visita" },
  EVENTO: { Icon: Users, label: "Evento" },
  POST: { Icon: Monitor, label: "Post" },
  PESQUISA: { Icon: FileText, label: "Pesquisa" },
  RELATORIO: { Icon: FileText, label: "Relatório" },
  COMPLIANCE: { Icon: Shield, label: "Compliance" },
  ROTEIRO: { Icon: ClipboardList, label: "Roteiro" },
};

const PRIORIDADE_COR: Record<PrioridadeAcao, string> = {
  ALTA: "#EF4444",
  MÉDIA: "#F59E0B",
  BAIXA: "#64748B",
};

// ─── DADOS MOCK (FICTÍCIOS) ──────────────────────────────────────────────────
const PERIODOS = ["3 dias", "7 dias", "30 dias"] as const;
type Periodo = typeof PERIODOS[number];

// ─── COMPONENTE CARD DE AÇÃO ──────────────────────────────────────────────────
function AcaoCard({ acao, expanded, onToggle }: { acao: Acao; expanded: boolean; onToggle: () => void }) {
  const statusConf = STATUS_CONFIG[acao.status];
  const tipoConf = TIPO_CONFIG[acao.tipo];
  const StatusIcon = statusConf.Icon;
  const TipoIcon = tipoConf.Icon;

  return (
    <div className="bg-[#0E0E0E] border border-surface-border hover:border-surface-high transition-all">
      {/* Main row */}
      <div className="flex items-center gap-3 p-3">
        {/* Tipo icon */}
        <div className="w-8 h-8 bg-surface-subtle border border-surface-border flex items-center justify-center shrink-0">
          <TipoIcon className="w-4 h-4 text-on-surface-variant" />
        </div>

        {/* Info principal */}
        <div className="flex-1 min-w-0">
          <p className="text-sm text-on-surface font-mono font-medium truncate">{acao.titulo}</p>
          <div className="flex items-center gap-2 mt-0.5 flex-wrap">
            <span className="text-[9px] text-on-surface-variant font-mono">{acao.territorio}</span>
            <span className="text-on-surface-variant/30 text-[9px]">·</span>
            <span className="text-[9px] text-on-surface-variant font-mono">{acao.tema}</span>
            <span className="text-on-surface-variant/30 text-[9px]">·</span>
            <span className="text-[9px] text-on-surface-variant font-mono">{acao.canal}</span>
          </div>
        </div>

        {/* Prioridade */}
        <div
          className="text-[9px] font-bold font-mono uppercase px-2 py-0.5 shrink-0 hidden sm:block"
          style={{
            color: PRIORIDADE_COR[acao.prioridade],
            backgroundColor: `${PRIORIDADE_COR[acao.prioridade]}12`,
            border: `1px solid ${PRIORIDADE_COR[acao.prioridade]}30`,
          }}
        >
          {acao.prioridade}
        </div>

        {/* Status */}
        <div
          className="flex items-center gap-1 px-2 py-0.5 text-[9px] font-bold font-mono uppercase tracking-wider shrink-0"
          style={{ color: statusConf.cor, backgroundColor: statusConf.bg, border: `1px solid ${statusConf.cor}30` }}
        >
          <StatusIcon className="w-3 h-3" />
          <span className="hidden md:inline">{statusConf.label}</span>
        </div>

        {/* Prazo + Responsavel */}
        <div className="text-right shrink-0 hidden lg:block">
          <div className="text-[10px] text-on-surface font-mono">{acao.prazo}</div>
          <div className="text-[9px] text-on-surface-variant font-mono">{acao.responsavel}</div>
        </div>

        {/* Toggle */}
        <button
          id={`btn-toggle-acao-${acao.id}`}
          onClick={onToggle}
          className="ml-1 text-on-surface-variant hover:text-primary transition-colors shrink-0"
        >
          {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
      </div>

      {/* Expanded */}
      {expanded && (
        <div className="border-t border-surface-border p-4 space-y-3 bg-[#070707]">
          <p className="text-[11px] text-on-surface-variant font-mono leading-relaxed">{acao.descricao}</p>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
            {[
              { label: "Território", val: acao.territorio, Icon: MapPin },
              { label: "Canal", val: acao.canal, Icon: Monitor },
              { label: "Prazo", val: acao.prazo, Icon: Calendar },
              { label: "Responsável", val: acao.responsavel, Icon: User },
            ].map((info) => (
              <div key={info.label} className="bg-surface-subtle border border-surface-border p-2">
                <div className="flex items-center gap-1 mb-1">
                  <info.Icon className="w-2.5 h-2.5 text-outline" />
                  <span className="text-[9px] text-outline uppercase tracking-wider font-mono">{info.label}</span>
                </div>
                <span className="text-[10px] text-on-surface font-mono">{info.val}</span>
              </div>
            ))}
          </div>

          {acao.recomendacaoRadar && (
            <div
              className="p-3 border flex items-start gap-2"
              style={{ backgroundColor: "rgba(88,255,58,0.03)", borderColor: "rgba(88,255,58,0.15)" }}
            >
              <Sparkles className="w-3 h-3 text-primary shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="text-[9px] text-primary font-mono font-bold uppercase tracking-wider mb-0.5">
                  Recomendação do Radar
                </p>
                <p className="text-[10px] text-on-surface font-mono">{acao.recomendacaoRadar}</p>
                {acao.origem && (
                  <p className="text-[9px] text-on-surface-variant/60 font-mono mt-1">
                    Origem: {acao.origem}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Confiança e qualidade de dados */}
          {acao.confidenceScore !== undefined && (
            <div className="flex items-center gap-2">
              <Database className="w-3 h-3 text-outline" />
              <span className="text-[9px] text-outline font-mono uppercase tracking-wider">
                Confiança da recomendação:
              </span>
              <span
                className="text-[9px] font-bold font-mono"
                style={{ color: getConfidenceColor(acao.confidenceScore >= 70 ? "Alta" : acao.confidenceScore >= 40 ? "Média" : "Baixa") }}
              >
                {acao.confidenceScore}/100
              </span>
              <DataQualityBadge
                sources={[DATA_SOURCES.simulacao]}
                compact
              />
            </div>
          )}

          {acao.signalVerde && (
            <div className="flex items-center gap-2">
              <Shield className="w-3 h-3 text-purple-400" />
              <span className="text-[9px] text-purple-400 font-mono uppercase tracking-wider">
                Sinal Verde: {acao.signalVerde === "aguardando" ? "Aguardando análise" : acao.signalVerde === "aprovado" ? "Aprovado" : "Verificar"}
              </span>
            </div>
          )}

          {acao.risco && (
            <div className="flex items-center gap-2">
              <Flag className="w-3 h-3 text-outline" />
              <span
                className="text-[9px] font-mono uppercase tracking-wider"
                style={{ color: acao.risco === "ALTO" ? "#EF4444" : acao.risco === "MÉDIO" ? "#F59E0B" : "#10B981" }}
              >
                Risco político: {acao.risco}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── PÁGINA PRINCIPAL ─────────────────────────────────────────────────────────
function PlanoAcaoPage() {
  const { campanha } = useCampanha();
  const [acoes, setAcoes] = useState<Acao[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [periodo, setPeriodo] = useState<Periodo>("7 dias");
  const [statusFiltro, setStatusFiltro] = useState<StatusAcao | "todos">("todos");
  const [prioridadeFiltro, setPrioridadeFiltro] = useState<PrioridadeAcao | "todos">("todos");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [gerando, setGerando] = useState(false);

  useEffect(() => {
    let ativo = true;
    async function carregar() {
      if (!campanha?.id) { setAcoes([]); setCarregando(false); return; }
      setCarregando(true); setErro(null);
      const { data, error } = await supabase.from("recomendacoes").select("*").eq("campanha_id", campanha.id).order("created_at", { ascending: false });
      if (!ativo) return;
      if (error) { setErro(error.message); setAcoes([]); }
      else setAcoes((data ?? []).map((r: any, i: number): Acao => {
        const c = r.conteudo && typeof r.conteudo === "object" ? r.conteudo : {};
        const status = (["pendente","em_producao","em_compliance","aprovado","publicado","monitorando","concluido"].includes(r.status) ? r.status : "pendente") as StatusAcao;
        const prioridade = String(c.prioridade ?? c.priority ?? "MÉDIA").toUpperCase();
        const tipo = ["VIDEO","CARROSSEL","ANUNCIO","VISITA","EVENTO","POST","PESQUISA","RELATORIO","COMPLIANCE","ROTEIRO"].includes(String(c.tipo ?? "").toUpperCase()) ? String(c.tipo).toUpperCase() as TipoAcao : "RELATORIO";
        return { id: r.id ?? String(i), tipo, titulo: r.titulo ?? c.titulo ?? "Recomendação do Radar", descricao: c.descricao ?? c.acao ?? c.recomendacao ?? "", territorio: c.territorio ?? r.nm_municipio ?? (r.cd_municipio ? `Município ${r.cd_municipio}` : "Geral"), tema: c.tema ?? r.tipo ?? "Geral", canal: c.canal ?? "Estratégia", prioridade: (["ALTA","MÉDIA","BAIXA"].includes(prioridade) ? prioridade : "MÉDIA") as PrioridadeAcao, responsavel: c.responsavel ?? "Radar IA", prazo: c.prazo ?? "A definir", status, risco: (["BAIXO","MÉDIO","ALTO"].includes(String(c.risco).toUpperCase()) ? String(c.risco).toUpperCase() : undefined) as Acao["risco"], recomendacaoRadar: c.recomendacao ?? c.acao, confidenceScore: r.score_confianca != null ? Math.round(Number(r.score_confianca) * 100) : undefined, origem: r.tipo ?? "recomendacoes" };
      }));
      setCarregando(false);
    }
    carregar();
    return () => { ativo = false; };
  }, [campanha?.id]);

  const acoesFiltradas = acoes.filter((a) => {
    if (statusFiltro !== "todos" && a.status !== statusFiltro) return false;
    if (prioridadeFiltro !== "todos" && a.prioridade !== prioridadeFiltro) return false;
    return true;
  });

  // Métricas
  const total = acoes.length;
  const pendentes = acoes.filter((a) => a.status === "pendente").length;
  const emExecucao = acoes.filter(
    (a) => a.status === "em_producao" || a.status === "em_compliance" || a.status === "aprovado"
  ).length;
  const concluidas = acoes.filter(
    (a) => a.status === "concluido" || a.status === "publicado"
  ).length;

  const handleGerar = () => {
    setGerando(true);
    setTimeout(() => setGerando(false), 2500);
  };

  return (
    <div className="space-y-6">
      {/* ── Header ── */}
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <ClipboardList className="w-6 h-6 text-primary" />
          <div>
            <h1 className="text-headline-md text-on-surface uppercase tracking-tight">
              Plano de Ação
            </h1>
            <p className="text-[10px] text-on-surface-variant font-mono uppercase tracking-wider mt-0.5">
              {total} ações · {emExecucao} em execução · Gerado pelo Radar IA
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            id="btn-nova-acao"
            className="flex items-center gap-2 px-3 py-2 border border-surface-border text-on-surface-variant hover:text-primary hover:border-primary transition-all font-mono text-[10px] font-bold uppercase tracking-wider"
          >
            <Plus className="w-3.5 h-3.5" />
            Nova ação
          </button>
          <button
            id="btn-gerar-plano-ia"
            onClick={handleGerar}
            disabled={gerando}
            className="flex items-center gap-2 px-4 py-2 bg-primary text-[#050505] hover:brightness-110 transition-all font-mono text-[10px] font-bold uppercase tracking-wider disabled:opacity-60"
            style={{ boxShadow: gerando ? "none" : "0 0 16px rgba(88,255,58,0.25)" }}
          >
            <Sparkles className={`w-3.5 h-3.5 ${gerando ? "animate-spin" : ""}`} />
            {gerando ? "Gerando..." : "Gerar Plano com IA"}
          </button>
        </div>
      </div>

      {/* ── Seletor de período ── */}
      <div className="flex items-center gap-1">
        {PERIODOS.map((p) => (
          <button
            key={p}
            id={`btn-periodo-${p.replace(" ", "-")}`}
            onClick={() => setPeriodo(p)}
            className="px-4 py-1.5 font-mono text-[10px] uppercase tracking-wider font-bold transition-all border"
            style={
              periodo === p
                ? { backgroundColor: "rgba(88,255,58,0.1)", borderColor: "#58FF3A", color: "#58FF3A" }
                : { backgroundColor: "transparent", borderColor: "#2A2A2A", color: "#64748B" }
            }
          >
            {p}
          </button>
        ))}
      </div>

      {/* ── Cards de métricas ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: "Total de ações", val: total, cor: "#58FF3A" },
          { label: "Pendentes", val: pendentes, cor: "#64748B" },
          { label: "Em execução", val: emExecucao, cor: "#F59E0B" },
          { label: "Concluídas", val: concluidas, cor: "#10B981" },
        ].map((m) => (
          <div key={m.label} className="bg-[#0E0E0E] border border-surface-border p-4">
            <p className="text-[9px] text-on-surface-variant uppercase tracking-wider font-mono mb-1">
              {m.label}
            </p>
            <p className="text-3xl font-black font-mono" style={{ color: m.cor }}>
              {m.val}
            </p>
          </div>
        ))}
      </div>

      {/* ── Filtros ── */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex items-center gap-2 text-[10px] text-on-surface-variant font-mono uppercase tracking-wider">
          <Filter className="w-3.5 h-3.5" />
          Filtros:
        </div>
        {/* Filtro status */}
        <select
          id="filtro-status-plano"
          value={statusFiltro}
          onChange={(e) => setStatusFiltro(e.target.value as any)}
          className="bg-[#0E0E0E] border border-surface-border text-on-surface-variant text-[10px] font-mono px-3 py-1.5 outline-none focus:border-primary transition-colors"
        >
          <option value="todos">Todos os status</option>
          {Object.entries(STATUS_CONFIG).map(([key, conf]) => (
            <option key={key} value={key}>{conf.label}</option>
          ))}
        </select>
        {/* Filtro prioridade */}
        <select
          id="filtro-prioridade-plano"
          value={prioridadeFiltro}
          onChange={(e) => setPrioridadeFiltro(e.target.value as any)}
          className="bg-[#0E0E0E] border border-surface-border text-on-surface-variant text-[10px] font-mono px-3 py-1.5 outline-none focus:border-primary transition-colors"
        >
          <option value="todos">Todas as prioridades</option>
          <option value="ALTA">Alta prioridade</option>
          <option value="MÉDIA">Média prioridade</option>
          <option value="BAIXA">Baixa prioridade</option>
        </select>
        <span className="text-[10px] text-on-surface-variant font-mono ml-auto">
          {acoesFiltradas.length} de {total} ações
        </span>
      </div>

      {/* ── Lista de ações ── */}
      {carregando && <div className="border border-surface-border p-8 text-center text-on-surface-variant font-mono text-sm">Carregando recomendações reais...</div>}
      {erro && <div className="border border-critical/50 p-4 text-critical font-mono text-xs">Falha ao carregar recomendações: {erro}</div>}
      <div className="space-y-2">
        {["ALTA", "MÉDIA", "BAIXA"].map((prioridade) => {
          const acoesPrioridade = acoesFiltradas.filter((a) => a.prioridade === prioridade);
          if (acoesPrioridade.length === 0) return null;
          return (
            <div key={prioridade}>
              <div className="flex items-center gap-2 mb-2 mt-4 first:mt-0">
                <div className="w-2 h-2" style={{ backgroundColor: PRIORIDADE_COR[prioridade as PrioridadeAcao] }} />
                <span
                  className="text-[10px] font-bold font-mono uppercase tracking-widest"
                  style={{ color: PRIORIDADE_COR[prioridade as PrioridadeAcao] }}
                >
                  Prioridade {prioridade}
                </span>
                <span className="text-[9px] text-on-surface-variant font-mono">
                  · {acoesPrioridade.length} ações
                </span>
              </div>
              <div className="space-y-1.5">
                {acoesPrioridade.map((acao) => (
                  <AcaoCard
                    key={acao.id}
                    acao={acao}
                    expanded={expandedId === acao.id}
                    onToggle={() => setExpandedId(expandedId === acao.id ? null : acao.id)}
                  />
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {/* ── Aviso se vazio ── */}
      {acoesFiltradas.length === 0 && (
        <div className="bg-[#0E0E0E] border border-surface-border p-8 text-center">
          <ClipboardList className="w-8 h-8 text-surface-border mx-auto mb-3" />
          <p className="text-on-surface-variant text-sm font-mono">Nenhuma ação encontrada com esses filtros.</p>
        </div>
      )}

      {/* ── Nota de metodologia ── */}
      <div className="text-[10px] text-on-surface-variant/40 font-mono text-center uppercase tracking-wider space-y-1">
        <p>Plano gerado com base em scores territoriais, análise de concorrência e dados de campanha ·
        Peças sensíveis devem passar pela validação do Sinal Verde</p>
        <p className="text-[9px]">{NOTA_METODOLOGICA.slice(0, 120)}…</p>
      </div>
    </div>
  );
}

export const Route = createFileRoute("/execucao/")({
  component: PlanoAcaoPage,
});
