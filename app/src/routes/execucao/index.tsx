import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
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
const ACOES_MOCK: Acao[] = [
  {
    id: "1",
    tipo: "VIDEO",
    titulo: "Reels: O que estou defendendo por Indaiatuba",
    descricao: "Vídeo curto 30-60s explicando a proposta de UBS 24h. Tom empático. Gravação em campo.",
    territorio: "Indaiatuba",
    tema: "Saúde",
    canal: "Instagram / TikTok",
    prioridade: "ALTA",
    responsavel: "Maria Costa",
    prazo: "15/jun",
    status: "em_producao",
    signalVerde: null,
    risco: "BAIXO",
    confidenceScore: 52,
    origem: "Score de Oportunidade: 84/100 (Indaiatuba — Centro)",
    recomendacaoRadar: "Saúde é o tema com maior janela de oportunidade. Nenhum adversário está posicionado.",
  },
  {
    id: "2",
    tipo: "ANUNCIO",
    titulo: "Tráfego pago — Saúde + Indaiatuba (Zona Sul)",
    descricao: "Campanha Meta Ads segmentada para eleitores 30-55 anos na Zona Sul de Indaiatuba.",
    territorio: "Indaiatuba",
    tema: "Saúde",
    canal: "Meta Ads",
    prioridade: "ALTA",
    responsavel: "Ana Torres",
    prazo: "16/jun",
    status: "em_compliance",
    signalVerde: "aguardando",
    risco: "MÉDIO",
    confidenceScore: 48,
    origem: "Score de Oportunidade: 78/100 (Campinas — Zona Sul)",
    recomendacaoRadar: "Revisar segmentação antes de publicar. Evitar afirmações não verificáveis.",
  },
  {
    id: "3",
    tipo: "VISITA",
    titulo: "Visita — UBS Centro / Indaiatuba",
    descricao: "Visita à unidade básica de saúde com equipe de rua. Captação de histórias reais.",
    territorio: "Indaiatuba",
    tema: "Saúde",
    canal: "Rua",
    prioridade: "ALTA",
    responsavel: "Carlos Mendes",
    prazo: "14/jun",
    status: "aprovado",
    risco: "BAIXO",
    recomendacaoRadar: "Priorizar registro em vídeo para reaproveitamento em conteúdo digital.",
  },
  {
    id: "4",
    tipo: "CARROSSEL",
    titulo: "Carrossel: Educação em números — SP Interior",
    descricao: "10 slides com dados do IBGE sobre educação no interior de SP. Design impactante.",
    territorio: "Interior SP",
    tema: "Educação",
    canal: "Instagram",
    prioridade: "ALTA",
    responsavel: "João Lima",
    prazo: "17/jun",
    status: "pendente",
    risco: "BAIXO",
    recomendacaoRadar: "Educação tem potencial em Campinas e Sorocaba. Cruzar com dados eleitorais.",
  },
  {
    id: "5",
    tipo: "EVENTO",
    titulo: "Café da Manhã com a Candidata — Bairro Universitário",
    descricao: "Evento presencial para 80-120 pessoas. Foco em jovens universitários. Mídia espontânea.",
    territorio: "Campinas",
    tema: "Juventude",
    canal: "Presencial",
    prioridade: "ALTA",
    responsavel: "Coordenação",
    prazo: "17/jun",
    status: "aprovado",
    risco: "BAIXO",
    recomendacaoRadar: "Adversários têm baixa adesão em jovens 18-25. Alta oportunidade de diferenciação.",
  },
  {
    id: "6",
    tipo: "ROTEIRO",
    titulo: "Roteiro Teleprompter — Proposta de Educação",
    descricao: "Script de 3-4 minutos para vídeo longo sobre proposta educacional. Tom técnico e propositivo.",
    territorio: "SP",
    tema: "Educação",
    canal: "YouTube",
    prioridade: "MÉDIA",
    responsavel: "Maria Costa",
    prazo: "18/jun",
    status: "pendente",
    risco: "BAIXO",
  },
  {
    id: "7",
    tipo: "VISITA",
    titulo: "Porta a porta — Periferia Leste / Campinas",
    descricao: "Ação de campo com equipe de 12 pessoas cobrindo 3 bairros da Periferia Leste.",
    territorio: "Campinas",
    tema: "Saúde",
    canal: "Rua",
    prioridade: "MÉDIA",
    responsavel: "Equipe de Campo",
    prazo: "14–16/jun",
    status: "em_producao",
    risco: "BAIXO",
    recomendacaoRadar: "Periferia Leste sem presença de nenhum adversário. Janela estratégica aberta.",
  },
  {
    id: "8",
    tipo: "POST",
    titulo: "Post: Posicionamento sobre segurança pública",
    descricao: "Post de texto + imagem com posicionamento claro sobre segurança. Revisar antes de publicar.",
    territorio: "Geral",
    tema: "Segurança",
    canal: "Instagram / TikTok",
    prioridade: "MÉDIA",
    responsavel: "João Lima",
    prazo: "19/jun",
    status: "pendente",
    signalVerde: null,
    risco: "MÉDIO",
    recomendacaoRadar: "Tema segurança tem adversário forte (Carlos Drummond). Posicionamento precisa ser diferenciado.",
  },
  {
    id: "9",
    tipo: "ANUNCIO",
    titulo: "Tráfego pago — Google Ads / Zona Leste",
    descricao: "Campanha Google Search para buscas sobre candidatos na Zona Leste.",
    territorio: "Zona Leste SP",
    tema: "Geral",
    canal: "Google Ads",
    prioridade: "ALTA",
    responsavel: "Tráfego",
    prazo: "10/jun",
    status: "publicado",
    risco: "BAIXO",
  },
  {
    id: "10",
    tipo: "COMPLIANCE",
    titulo: "Revisão de peças — Semana 24",
    descricao: "Revisão jurídica de todos os criativos e scripts produzidos na semana 24.",
    territorio: "Geral",
    tema: "Compliance",
    canal: "Jurídico",
    prioridade: "ALTA",
    responsavel: "Sinal Verde",
    prazo: "12/jun",
    status: "concluido",
    signalVerde: "aprovado",
    risco: "BAIXO",
  },
  {
    id: "11",
    tipo: "PESQUISA",
    titulo: "Mapeamento de bairros — Campinas Norte",
    descricao: "Levantamento de campo para identificar lideranças e pontos de contato em 5 bairros.",
    territorio: "Campinas Norte",
    tema: "Territorial",
    canal: "Campo",
    prioridade: "BAIXA",
    responsavel: "Ana Torres",
    prazo: "21/jun",
    status: "pendente",
    risco: "BAIXO",
    recomendacaoRadar: "Campinas Norte tem histórico eleitoral favorável. Dados de campo podem refinar score.",
  },
  {
    id: "12",
    tipo: "RELATORIO",
    titulo: "Relatório semanal de performance digital",
    descricao: "Análise automática do Radar com métricas da semana: alcance, engajamento, crescimento.",
    territorio: "Geral",
    tema: "Análise",
    canal: "Estratégia",
    prioridade: "MÉDIA",
    responsavel: "Radar IA",
    prazo: "13/jun",
    status: "concluido",
    risco: "BAIXO",
  },
];

// ─── PERÍODOS E FILTROS ───────────────────────────────────────────────────────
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
  const [periodo, setPeriodo] = useState<Periodo>("7 dias");
  const [statusFiltro, setStatusFiltro] = useState<StatusAcao | "todos">("todos");
  const [prioridadeFiltro, setPrioridadeFiltro] = useState<PrioridadeAcao | "todos">("todos");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [gerando, setGerando] = useState(false);

  const acoesFiltradas = ACOES_MOCK.filter((a) => {
    if (statusFiltro !== "todos" && a.status !== statusFiltro) return false;
    if (prioridadeFiltro !== "todos" && a.prioridade !== prioridadeFiltro) return false;
    return true;
  });

  // Métricas
  const total = ACOES_MOCK.length;
  const pendentes = ACOES_MOCK.filter((a) => a.status === "pendente").length;
  const emExecucao = ACOES_MOCK.filter(
    (a) => a.status === "em_producao" || a.status === "em_compliance" || a.status === "aprovado"
  ).length;
  const concluidas = ACOES_MOCK.filter(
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
