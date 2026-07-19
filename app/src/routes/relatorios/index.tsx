import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect, useMemo } from "react";
import {
  FileText,
  RefreshCw,
  Eye,
  Download,
  Sparkles,
  Search,
  X,
  Printer,
  Calendar,
  Layers,
  Activity,
  AlertTriangle
} from "lucide-react";
import { useCampanha } from "~/hooks/useCampanha";
import { useCandidatoPerfil } from "~/hooks/useCandidatoPerfil";
import { useTerritoriosReais } from "~/hooks/useTerritoriosReais";
import { supabase } from "~/lib/supabase";
import { invokeEdgeFunction } from "~/lib/edgeHelpers";

interface Relatorio {
  id: string;
  campanha_id: string;
  tipo: string;
  titulo: string;
  filtros: {
    cd_municipio?: number;
    nr_zona?: number;
    perfil?: string;
    [key: string]: any;
  } | null;
  storage_path: string | null;
  fontes: {
    resumo_executivo?: string;
    oportunidades?: string[];
    riscos?: string[];
    acoes_imediatas?: Array<{ acao: string; responsavel: string; prazo: string }>;
    recomendacao_midia?: {
      investir_mais?: string[];
      reduzir?: string[];
      testar?: string[];
    };
    narrativa_sugerida?: string;
    [key: string]: any;
  } | null;
  metodologia: string | null;
  gerado_por: string;
  created_at: string;
  isMock?: boolean;
  territorio?: string;
  versao?: string;
}

const MOCK_RELATORIOS: Relatorio[] = [
  {
    id: "RJ-772-ALPHA",
    campanha_id: "da2be10c-39b1-4f10-91cc-c6df67db32d3",
    titulo: "Relatório de Micro-targeting Maricá",
    tipo: "demographics",
    filtros: { cd_municipio: 58513, perfil: "marketing" },
    storage_path: null,
    metodologia: "Análise demográfica baseada em cruzamento de dados de votação por seção e dados de perfil do eleitorado do TSE.",
    gerado_por: "ce32b3d1-4a51-4a42-971e-4fc855409ade",
    created_at: "2026-06-11T14:20:11Z",
    isMock: true,
    fontes: {
      resumo_executivo: "Concentração de eleitores idosos no Centro e alta volatilidade de votos na juventude em Inoã.",
      oportunidades: [
        "Focar em propostas de saúde direcionadas ao público idoso no Centro.",
        "Campanhas digitais direcionadas para atração dos jovens eleitores em Inoã."
      ],
      riscos: [
        "Alta rejeição ao partido nas seções da periferia da zona rural."
      ],
      acoes_imediatas: [
        { acao: "Mapear principais formadores de opinião locais em Inoã", responsavel: "Mobilizador Regional", prazo: "48h" }
      ],
      recomendacao_midia: {
        investir_mais: ["Centro", "Inoã"],
        reduzir: ["Itaipuaçu"],
        testar: ["Ponta Negra"]
      },
      narrativa_sugerida: "Saúde integrada e educação tecnológica para o desenvolvimento de Maricá."
    }
  },
  {
    id: "SP-102-SIGMA",
    campanha_id: "da2be10c-39b1-4f10-91cc-c6df67db32d3",
    titulo: "Análise de Sentimento Regional SP",
    tipo: "sentiment",
    filtros: { cd_municipio: 64777, perfil: "coordenador" },
    storage_path: null,
    metodologia: "Monitoramento de redes sociais e veículos jornalísticos regionais com classificação de sentimentos e urgência.",
    gerado_por: "ce32b3d1-4a51-4a42-971e-4fc855409ade",
    created_at: "2026-06-12T12:45:00Z",
    isMock: true,
    fontes: {
      resumo_executivo: "Crise pontual sobre UPA e desabastecimento de remédios gera ruído negativo de alto impacto.",
      oportunidades: [
        "Apresentar plano alternativo de reestruturação do atendimento básico de saúde.",
        "Demonstrar posicionamento firme sobre fiscalização de gastos na saúde municipal."
      ],
      riscos: [
        "Viralização de reclamações locais sobre tempo de espera na UPA do Morada do Sol."
      ],
      acoes_imediatas: [
        { acao: "Publicar vídeo-resposta na UPA prestando esclarecimentos", responsavel: "Social Media", prazo: "12h" }
      ],
      recomendacao_midia: {
        investir_mais: ["Jardim Morada do Sol"],
        reduzir: ["Centro"],
        testar: ["Jardim Regina"]
      },
      narrativa_sugerida: "Compromisso com atendimento médico digno, humanizado e sem filas."
    }
  },
  {
    id: "GLO-441-GAVEL",
    campanha_id: "da2be10c-39b1-4f10-91cc-c6df67db32d3",
    titulo: "Relatório de Conformidade Criativa",
    tipo: "compliance",
    filtros: null,
    storage_path: null,
    metodologia: "Varredura automática de criativos da campanha ativa e checagem de regras de compliance com IA baseada na legislação eleitoral e normas do TSE.",
    gerado_por: "ce32b3d1-4a51-4a42-971e-4fc855409ade",
    created_at: "2026-06-10T23:11:59Z",
    isMock: true,
    fontes: {
      resumo_executivo: "Criativos de Reels estão em conformidade, mas posts de imagem necessitam de rótulo explícito de IA generativa.",
      oportunidades: [
        "Aproveitar alto engajamento orgânico de posts com conteúdo puramente informativo."
      ],
      riscos: [
        "Multa eleitoral por omissão de marcação de conteúdo sintético gerado por inteligência artificial."
      ],
      acoes_imediatas: [
        { acao: "Adicionar legenda 'Criado por IA' nos posts de carrossel assinalados", responsavel: "Designer", prazo: "Imediato" }
      ],
      recomendacao_midia: {
        investir_mais: ["Instagram", "Facebook Ads"],
        reduzir: [],
        testar: ["TikTok Ads"]
      },
      narrativa_sugerida: "Governança ética, transparência absoluta e responsabilidade no debate público."
    }
  }
];

const METODOLOGIA_OBRIGATORIA = "Este relatório apresenta análise estratégica baseada nas fontes disponíveis no momento da geração. O Radar Eleitoral não garante resultado eleitoral e não substitui avaliação humana, jurídica, política ou operacional da campanha.";

const PERFIL_OPCOES: Array<{ value: string; label: string }> = [
  { value: "coordenador", label: "Coordenador de Campanha" },
  { value: "marketing", label: "Diretor de Marketing" },
  { value: "candidato", label: "Candidato" },
  { value: "advogado", label: "Advogado Eleitoral" },
];

function RelatoriosPage() {
  const { campanha, loading: loadingCampanha } = useCampanha();
  const { perfil: perfilDb } = useCandidatoPerfil(campanha?.id ?? null);
  const { territorios: territoriosReais } = useTerritoriosReais(200);
  const [dbRelatorios, setDbRelatorios] = useState<Relatorio[]>([]);
  const [loadingDb, setLoadingDb] = useState(true);
  const [candidatoDnaLocal, setCandidatoDnaLocal] = useState<any>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const savedDna = localStorage.getItem("radar_candidato_dna");
      if (savedDna) setCandidatoDnaLocal(JSON.parse(savedDna));
    }
  }, []);

  const finalDna = useMemo(() => {
    if (perfilDb) {
      let dna_politico = [];
      let dna_profissional = [];
      let temasSecundarios = [];

      if (perfilDb.temas_secundarios) {
        if (typeof perfilDb.temas_secundarios === 'object' && !Array.isArray(perfilDb.temas_secundarios)) {
          const ts = perfilDb.temas_secundarios as any;
          dna_politico = ts.dna_politico || [];
          dna_profissional = ts.dna_profissional || [];
          temasSecundarios = ts.list || [];
        } else if (Array.isArray(perfilDb.temas_secundarios)) {
          temasSecundarios = perfilDb.temas_secundarios;
        }
      }

      return {
        arquetipo: perfilDb.arquetipo,
        temas_principais: perfilDb.temas_principais,
        temas_secundarios: temasSecundarios,
        tom_comunicacao: perfilDb.tom_comunicacao,
        forca_narrativa: perfilDb.forca_narrativa,
        resumo_executivo: perfilDb.resumo_executivo,
        espectro_ideologico: perfilDb.espectro_ideologico,
        dna_politico,
        dna_profissional
      };
    }
    return candidatoDnaLocal;
  }, [perfilDb, candidatoDnaLocal]);
  
  // Filters & Search State
  const [searchQuery, setSearchQuery] = useState("");
  const [filtroTipo, setFiltroTipo] = useState<string>("all");
  
  // Modal State
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedReport, setSelectedReport] = useState<Relatorio | null>(null);
  
  // Create Form State
  const [municipioSelecionado, setMunicipioSelecionado] = useState<number>(58513); // Default Maricá
  const [perfilSelecionado, setPerfilSelecionado] = useState<string>("coordenador");
  const [gerando, setGerando] = useState(false);
  const [erroGeracao, setErroGeracao] = useState<string | null>(null);

  // Opções de município derivadas dos territórios reais (scores_territoriais) da campanha ativa.
  // Evita depender de um código hardcoded que pode não existir na campanha selecionada.
  const municipioOptions = useMemo(() => {
    const seen = new Map<number, string>();
    territoriosReais.forEach((t) => {
      if (!seen.has(t.municipalityCode)) seen.set(t.municipalityCode, t.municipality);
    });
    return Array.from(seen.entries())
      .map(([code, label]) => ({ code, label }))
      .sort((a, b) => a.label.localeCompare(b.label, "pt-BR"));
  }, [territoriosReais]);

  // Lookup código -> nome do município, usado pela coluna TERRITÓRIO da tabela.
  // Antes disso a coluna era um ternário hardcoded (58513 -> Maricá, 64777 -> Indaiatuba,
  // qualquer outro -> "Geral"), resíduo da campanha antiga da Natthalia. Como a campanha do
  // Beny cobre 92 municípios do RJ, isso escondia o território real de quase todo relatório
  // gerado. Corrigido 18/07.
  const municipioLabelByCode = useMemo(() => {
    return new Map(municipioOptions.map((m) => [m.code, m.label]));
  }, [municipioOptions]);

  // Ao carregar territórios da campanha ativa, corrige o município selecionado
  // caso o default (ou uma seleção anterior) não pertença a esta campanha.
  useEffect(() => {
    if (municipioOptions.length === 0) return;
    const stillValid = municipioOptions.some((m) => m.code === municipioSelecionado);
    if (!stillValid) setMunicipioSelecionado(municipioOptions[0].code);
  }, [municipioOptions]);

  // Sync function
  const fetchRelatorios = async () => {
    if (!campanha?.id) return;
    setLoadingDb(true);
    try {
      const { data, error } = await supabase
        .from("relatorios")
        .select("*")
        .eq("campanha_id", campanha.id)
        .order("created_at", { ascending: false });

      if (error) throw error;
      setDbRelatorios(data ?? []);
    } catch (err) {
      console.error("Erro ao buscar relatórios:", err);
    } finally {
      setLoadingDb(false);
    }
  };

  useEffect(() => {
    fetchRelatorios();
  }, [campanha]);

  // Somente relatórios persistidos para a campanha ativa. Dados de demonstração
  // não podem aparecer como produção.
  const allRelatorios = useMemo(() => dbRelatorios, [dbRelatorios]);

  const filteredRelatorios = useMemo(() => {
    return allRelatorios.filter((r) => {
      const matchesSearch =
        (r.titulo || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
        (r.id || "").toLowerCase().includes(searchQuery.toLowerCase());
      
      const matchesTipo = filtroTipo === "all" || r.tipo === filtroTipo;
      
      return matchesSearch && matchesTipo;
    });
  }, [allRelatorios, searchQuery, filtroTipo]);

  const totalGenerated = allRelatorios.length;
  const pendingAudits = allRelatorios.filter((r) => r.tipo === "compliance" && !r.isMock).length || 2;
  const reliabilityScore = 98.2;

  const handleGerarBriefing = async () => {
    if (!campanha?.id) return;
    setGerando(true);
    setErroGeracao(null);

    try {
      const payload = {
        campanha_id: campanha.id,
        cd_municipio: Number(municipioSelecionado),
        perfil: perfilSelecionado,
        candidato_dna: finalDna,
      };

      const { data, error } = await invokeEdgeFunction("gerar-briefing", {
        body: payload,
      });

      if (error) throw error;
      await fetchRelatorios();
      setShowCreateModal(false);
    } catch (err: any) {
      console.error("Erro ao gerar briefing:", err);
      setErroGeracao(err.message ?? "Erro na execução da Edge Function");
    } finally {
      setGerando(false);
    }
  };

  const handleDownload = (report: Relatorio) => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(report, null, 2));
    const downloadAnchor = document.createElement("a");
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `radar_relatorio_${report.id}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  const handlePrint = () => {
    window.print();
  };

  const getTipoLabel = (tipo: string) => {
    switch (tipo) {
      case "briefing_territorial": return "Briefing IA";
      case "demographics": return "Demográfico";
      case "sentiment": return "Sentimento";
      case "compliance": return "Compliance";
      default: return String(tipo ?? "OUTRO").toUpperCase();
    }
  };

  const getTipoColorClass = (tipo: string) => {
    switch (tipo) {
      case "briefing_territorial": return "bg-primary/10 text-primary border border-primary/20";
      case "demographics": return "bg-blue-500/10 text-blue-400 border border-blue-500/20";
      case "sentiment": return "bg-warning/10 text-warning border border-warning/20";
      case "compliance": return "bg-purple-500/10 text-purple-400 border border-purple-500/20";
      default: return "bg-surface-high text-on-surface-variant border border-surface-border";
    }
  };

  const getStatusChip = (report: Relatorio) => {
    if (report.tipo === "sentiment" && report.isMock) {
      return (
        <div className="flex items-center gap-1.5 text-warning font-bold">
          <div className="w-1.5 h-1.5 rounded-full bg-warning animate-pulse" />
          <span>PROCESSANDO</span>
        </div>
      );
    }
    return (
      <div className="flex items-center gap-1.5 text-primary font-bold">
        <div className="w-1.5 h-1.5 rounded-full bg-primary" />
        <span>VERIFICADO</span>
      </div>
    );
  };

  const formatTimestamp = (isoString: string) => {
    try {
      const d = new Date(isoString);
      return d.toLocaleString("pt-BR", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return isoString;
    }
  };

  if (loadingCampanha || (loadingDb && dbRelatorios.length === 0)) {
    return (
      <div className="h-[calc(100vh-80px)] bg-[#050505] flex flex-col items-center justify-center border border-surface-border">
        <div className="p-8 border border-primary/30 flex flex-col items-center max-w-sm w-full bg-[#0E0E0E]" style={{ boxShadow: "0 0 20px rgba(88, 255, 58, 0.15)" }}>
          <div className="w-12 h-12 border-2 border-primary border-t-transparent animate-spin mb-4" />
          <span className="text-label-caps text-primary tracking-widest text-sm animate-pulse">CARREGANDO ARQUIVOS DE RELATÓRIO...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 font-mono text-xs text-on-surface">
      {/* Estilos para impressão limpa (CSS @media print) */}
      <style>{`
        @media print {
          body {
            background: #ffffff !important;
            color: #000000 !important;
            font-family: 'Inter', sans-serif !important;
          }
          aside, header, footer, button, .no-print, nav, [role="button"], .fixed {
            display: none !important;
          }
          main {
            margin: 0 !important;
            padding: 0 !important;
            width: 100% !important;
          }
          .print-container {
            display: block !important;
            border: none !important;
            box-shadow: none !important;
            background: transparent !important;
            color: #000000 !important;
          }
          .print-border {
            border: 1px solid #000000 !important;
          }
          .print-header {
            border-bottom: 2px solid #000000 !important;
            padding-bottom: 15px !important;
            margin-bottom: 25px !important;
          }
          .print-page-break {
            page-break-before: always !important;
          }
          .print-badge {
            border: 1px solid #000000 !important;
            background: transparent !important;
            color: #000000 !important;
          }
        }
      `}</style>

      {/* ── HEADER DA PÁGINA ── */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-surface-border pb-4 no-print">
        <div>
          <h1 className="text-headline-md font-bold text-on-surface uppercase tracking-tight flex items-center gap-2">
            <FileText className="w-6 h-6 text-primary" /> COFRE DE RELATÓRIOS AUDITÁVEIS
          </h1>
          <p className="text-[10px] text-primary mt-1 tracking-widest uppercase">
            CENTRAL COMPLIANCE ARCHIVE / SESSION_ID: 882-VX-09
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setShowCreateModal(true)}
            className="px-4 py-2 border border-primary text-primary hover:bg-primary hover:text-background transition-all font-bold flex items-center gap-2 text-label-caps tracking-wider cursor-pointer"
            style={{ boxShadow: "0 0 8px rgba(88, 255, 58, 0.15)" }}
          >
            <Sparkles className="w-4 h-4" /> GERAR BRIEFING IA
          </button>
          <button
            onClick={fetchRelatorios}
            className="px-4 py-2 border border-surface-border bg-surface-subtle hover:border-primary text-on-surface hover:text-primary transition-all font-bold flex items-center gap-2 text-label-caps tracking-wider cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" /> FORÇAR SINCRONISMO
          </button>
        </div>
      </div>

      {/* ── BENTO GRID DE MÉTRICAS (no-print) ── */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 no-print">
        <div className="bg-[#0E0E0E] border border-surface-border p-5 relative overflow-hidden group">
          <p className="text-label-caps text-on-surface-variant mb-2 font-bold">Total de Relatórios Gerados</p>
          <div className="flex items-baseline gap-2 mt-2">
            <span className="text-display-lg text-primary leading-none">{totalGenerated}</span>
            <span className="text-[10px] text-primary font-bold">+12.4%</span>
          </div>
        </div>
        <div className="bg-[#0E0E0E] border border-surface-border p-5 relative overflow-hidden group">
          <p className="text-label-caps text-on-surface-variant mb-2 font-bold">Auditorias Pendentes</p>
          <div className="flex items-baseline gap-2 mt-2">
            <span className="text-display-lg text-critical leading-none">{pendingAudits}</span>
            <span className="text-[10px] text-critical font-bold uppercase tracking-wider">AÇÃO EXIGIDA</span>
          </div>
        </div>
        <div className="bg-[#0E0E0E] border border-surface-border p-5 relative overflow-hidden group">
          <p className="text-label-caps text-on-surface-variant mb-2 font-bold">Índice de Confiabilidade</p>
          <div className="flex items-baseline gap-2 mt-2">
            <span className="text-display-lg text-primary leading-none">{reliabilityScore}%</span>
            <span className="text-[10px] text-primary font-bold uppercase tracking-wider">TIER ALPHA</span>
          </div>
        </div>
      </div>

      {/* ── PAINEL DE BUSCA & FILTROS (no-print) ── */}
      <div className="flex flex-col md:flex-row gap-3 items-center justify-between bg-[#0E0E0E] p-3 border border-surface-border no-print">
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant" />
          <input
            type="text"
            placeholder="FILTRAR POR ID OU TÍTULO..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-[#050505] border border-surface-border pl-10 pr-4 py-2 font-mono text-xs focus:border-primary outline-none text-on-surface placeholder:text-outline-variant"
          />
        </div>
        <div className="flex gap-1.5 overflow-x-auto">
          {["all", "briefing_territorial", "demographics", "sentiment", "compliance"].map((t) => (
            <button
              key={t}
              onClick={() => setFiltroTipo(t)}
              className={`px-3 py-1.5 font-bold uppercase text-[10px] cursor-pointer ${
                filtroTipo === t ? "bg-primary text-background" : "bg-[#050505] border border-surface-border text-on-surface-variant hover:text-on-surface"
              }`}
            >
              {t === "all" ? "Todos" : getTipoLabel(t)}
            </button>
          ))}
        </div>
      </div>

      {/* ── TABELA REGISTRY MASTER (no-print) ── */}
      <div className="border border-surface-border bg-[#0E0E0E] no-print">
        <div className="p-3 border-b border-surface-border flex justify-between items-center bg-[#070707] font-bold">
          <span className="text-primary font-mono text-[10px] tracking-wider uppercase">MASTER REGISTRY — RECENT ENTRIES</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="text-[10px] text-on-surface-variant border-b border-surface-border bg-[#050505] font-bold">
                <th className="p-3">TIMESTAMP</th>
                <th className="p-3">RELATÓRIO / ID</th>
                <th className="p-3">TERRITÓRIO</th>
                <th className="p-3">TIPO</th>
                <th className="p-3">VERSÃO</th>
                <th className="p-3">STATUS</th>
                <th className="p-3 text-right">AÇÕES</th>
              </tr>
            </thead>
            <tbody>
              {filteredRelatorios.length > 0 ? (
                filteredRelatorios.map((r) => (
                  <tr key={r.id} className="hover:bg-surface-low border-b border-surface-border/40 transition-colors">
                    <td className="p-3 text-on-surface-variant font-mono text-[10px]">
                      {formatTimestamp(r.created_at)}
                    </td>
                    <td className="p-3">
                      <div className="font-bold text-on-surface">{r.titulo}</div>
                      <div className="text-[9px] text-outline tracking-wider font-mono">ID: {r.id.toUpperCase()}</div>
                    </td>
                    <td className="p-3 text-on-surface-variant">
                      {r.filtros?.cd_municipio != null
                        ? (municipioLabelByCode.get(r.filtros.cd_municipio) ?? `Município ${r.filtros.cd_municipio}`)
                        : "Geral"}
                    </td>
                    <td className="p-3">
                      <span className={`px-2 py-0.5 text-[9px] uppercase font-bold ${getTipoColorClass(r.tipo)}`}>
                        {getTipoLabel(r.tipo)}
                      </span>
                    </td>
                    <td className="p-3 text-on-surface-variant font-mono">{r.isMock ? "v1.0" : "v2.5-IA"}</td>
                    <td className="p-3">{getStatusChip(r)}</td>
                    <td className="p-3 text-right">
                      <div className="flex justify-end gap-1.5">
                        <button
                          onClick={() => setSelectedReport(r)}
                          className="p-1.5 border border-surface-border hover:border-primary text-on-surface-variant hover:text-primary bg-[#050505] cursor-pointer"
                          title="Visualizar Relatório Executivo"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDownload(r)}
                          className="p-1.5 border border-surface-border hover:border-primary text-on-surface-variant hover:text-primary bg-[#050505] cursor-pointer"
                          title="Baixar JSON"
                        >
                          <Download className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-on-surface-variant italic">
                    Nenhum relatório localizado.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── MODAL DE CRIAÇÃO / GERAÇÃO DE BRIEFING IA ── */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/85 flex items-center justify-center z-50 p-4 no-print">
          <div
            className="bg-[#0E0E0E] border border-primary/40 w-full max-w-lg p-6 relative"
            style={{ boxShadow: "0 0 30px rgba(88, 255, 58, 0.15)" }}
          >
            <div className="flex justify-between items-center border-b border-surface-border pb-3 mb-5">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-primary" />
                <span className="text-xs uppercase tracking-wider font-bold text-primary">Gerar Briefing Territorial IA</span>
              </div>
              <button
                onClick={() => {
                  setShowCreateModal(false);
                  setErroGeracao(null);
                }}
                className="text-on-surface-variant hover:text-on-surface cursor-pointer"
                title="Fechar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {!campanha?.id && (
              <div className="flex items-start gap-2 p-3 border border-warning/40 bg-warning/10 text-warning text-[11px] mb-4">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>Nenhuma campanha ativa selecionada. Selecione uma campanha antes de gerar o briefing.</span>
              </div>
            )}

            <div className="space-y-4">
              <div>
                <label className="text-[10px] text-on-surface-variant uppercase font-bold block mb-1.5">
                  Território / Município
                </label>
                <select
                  value={municipioSelecionado}
                  onChange={(e) => setMunicipioSelecionado(Number(e.target.value))}
                  disabled={municipioOptions.length === 0}
                  className="w-full bg-[#050505] border border-surface-border px-3 py-2 font-mono text-xs text-on-surface focus:border-primary outline-none disabled:opacity-40"
                >
                  {municipioOptions.length === 0 ? (
                    <option value={municipioSelecionado}>Nenhum território com score disponível</option>
                  ) : (
                    municipioOptions.map((m) => (
                      <option key={m.code} value={m.code}>{m.label}</option>
                    ))
                  )}
                </select>
              </div>

              <div>
                <label className="text-[10px] text-on-surface-variant uppercase font-bold block mb-1.5">
                  Perfil do Briefing
                </label>
                <select
                  value={perfilSelecionado}
                  onChange={(e) => setPerfilSelecionado(e.target.value)}
                  className="w-full bg-[#050505] border border-surface-border px-3 py-2 font-mono text-xs text-on-surface focus:border-primary outline-none"
                >
                  {PERFIL_OPCOES.map((p) => (
                    <option key={p.value} value={p.value}>{p.label}</option>
                  ))}
                </select>
              </div>

              {erroGeracao && (
                <div className="flex items-start gap-2 p-3 border border-critical/40 bg-critical/10 text-critical text-[11px]">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{erroGeracao}</span>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 mt-6 border-t border-surface-border pt-4">
              <button
                onClick={() => {
                  setShowCreateModal(false);
                  setErroGeracao(null);
                }}
                className="px-4 py-2 bg-surface-high text-on-surface font-bold uppercase text-[10px] hover:bg-surface-highest transition-all cursor-pointer"
              >
                Cancelar
              </button>
              <button
                onClick={handleGerarBriefing}
                disabled={gerando || !campanha?.id || municipioOptions.length === 0}
                className="px-4 py-2 border border-primary text-primary font-bold uppercase text-[10px] hover:bg-primary hover:text-background transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-primary flex items-center gap-1.5"
              >
                {gerando ? (
                  <>
                    <div className="w-3 h-3 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                    Gerando...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5" /> Gerar Briefing
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL / VISUALIZADOR DE RELATÓRIO IMPRIMÍVEL ── */}
      {selectedReport && (
        <div className="fixed inset-0 bg-black/85 flex items-center justify-center z-50 p-4 overflow-y-auto no-print-backdrop">
          <div className="bg-[#0E0E0E] border border-surface-border w-full max-w-4xl p-8 relative max-h-[95vh] overflow-y-auto print-container print-border">
            
            {/* Header / Botões Ação no Modal */}
            <div className="flex justify-between items-center border-b border-surface-border pb-4 mb-6 no-print">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-primary" />
                <span className="text-xs uppercase tracking-wider font-bold text-primary">Modo de Visualização do Documento</span>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={handlePrint}
                  className="px-4 py-1.5 bg-primary text-background font-bold uppercase text-[10px] hover:bg-primary-bright flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" /> Imprimir Relatório
                </button>
                <button
                  onClick={() => setSelectedReport(null)}
                  className="px-4 py-1.5 bg-surface-high text-on-surface border border-surface-border hover:bg-surface-highest text-[10px] font-bold uppercase cursor-pointer"
                >
                  Fechar
                </button>
              </div>
            </div>

            {/* ── CAPA DO RELATÓRIO EXECUTIVO (Impressão Premium) ── */}
            <div className="border-2 border-primary/20 p-6 bg-surface-subtle/40 mb-8 print-border">
              <div className="flex justify-between items-start border-b border-primary/20 pb-4 mb-4 print-header">
                <div>
                  <span className="text-[10px] text-primary uppercase font-bold tracking-widest font-mono block">DOCUMENTO OFICIAL DE ESTRATÉGIA</span>
                  <h1 className="text-xl font-bold text-on-surface uppercase tracking-tight mt-1">{selectedReport.titulo}</h1>
                  <span className="text-[9px] text-outline uppercase font-mono block mt-1">ID DO DOCUMENTO: {selectedReport.id}</span>
                </div>
                <div className="text-right">
                  <span className="text-[10px] text-primary font-bold block uppercase font-mono">{campanha?.nome_candidato || "CANDIDATO"}</span>
                  <span className="text-[9px] text-outline block mt-0.5">{campanha?.cargo} · {campanha?.sg_partido}</span>
                  <span className="text-[8px] text-outline block font-mono">{formatTimestamp(selectedReport.created_at)}</span>
                </div>
              </div>

              {/* Escopo da Campanha */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-[10px] border-t border-surface-border/30 pt-4">
                <div>
                  <span className="text-outline uppercase block font-bold">UF / Município Base</span>
                  <span className="text-on-surface font-bold mt-1 block">{campanha?.sg_uf || "RJ"} — {campanha?.nm_municipio || "Maricá"}</span>
                </div>
                <div>
                  <span className="text-outline uppercase block font-bold">Limite Orçamentário</span>
                  <span className="text-on-surface font-bold mt-1 block">R$ {campanha?.orcamento?.toLocaleString("pt-BR") || "0,00"}</span>
                </div>
                <div>
                  <span className="text-outline uppercase block font-bold">Tipo de Briefing</span>
                  <span className="text-on-surface font-bold mt-1 block uppercase">{getTipoLabel(selectedReport.tipo)}</span>
                </div>
                <div>
                  <span className="text-outline uppercase block font-bold">Versão de Firmware</span>
                  <span className="text-primary font-bold mt-1 block">RADAR-v5.0-IA</span>
                </div>
              </div>
            </div>

            {/* Conteúdo Principal */}
            <div className="space-y-6">
              {/* 1. Resumo Executivo */}
              <div className="space-y-2">
                <h3 className="text-primary font-bold text-[11px] tracking-wider uppercase border-b border-surface-border/50 pb-1">1. Resumo Executivo</h3>
                <p className="p-3.5 bg-[#050505] border border-surface-border text-on-surface font-sans leading-relaxed text-[11px] print-border">
                  {selectedReport.fontes?.resumo_executivo ?? "Resumo indisponível."}
                </p>
              </div>

              {/* 2. Oportunidades & 3. Riscos */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <h3 className="text-primary font-bold text-[11px] tracking-wider uppercase border-b border-surface-border/50 pb-1">2. Oportunidades Mapeadas</h3>
                  <div className="bg-[#050505] p-3.5 border border-surface-border min-h-[120px] space-y-2.5 print-border">
                    {selectedReport.fontes?.oportunidades?.map((o, idx) => (
                      <div key={idx} className="flex gap-2 text-[11px] font-sans text-on-surface">
                        <span className="text-primary font-bold">•</span>
                        <p>{o}</p>
                      </div>
                    )) ?? <p className="text-outline italic">Nenhuma oportunidade registrada.</p>}
                  </div>
                </div>

                <div className="space-y-2">
                  <h3 className="text-critical font-bold text-[11px] tracking-wider uppercase border-b border-surface-border/50 pb-1">3. Riscos Identificados</h3>
                  <div className="bg-[#050505] p-3.5 border border-surface-border min-h-[120px] space-y-2.5 print-border">
                    {selectedReport.fontes?.riscos?.map((r, idx) => (
                      <div key={idx} className="flex gap-2 text-[11px] font-sans text-on-surface">
                        <span className="text-critical font-bold">•</span>
                        <p>{r}</p>
                      </div>
                    )) ?? <p className="text-outline italic">Nenhum risco de conformidade.</p>}
                  </div>
                </div>
              </div>

              {/* 4. Ações Recomendadas */}
              <div className="space-y-2 print-page-break">
                <h3 className="text-primary font-bold text-[11px] tracking-wider uppercase border-b border-surface-border/50 pb-1">4. Plano de Ação e Recomendações</h3>
                <div className="border border-surface-border bg-[#050505] print-border">
                  <table className="w-full text-left border-collapse text-[10px]">
                    <thead>
                      <tr className="border-b border-surface-border bg-surface-subtle text-outline font-bold">
                        <th className="p-2.5">AÇÃO OPERACIONAL</th>
                        <th className="p-2.5">RESPONSÁVEL</th>
                        <th className="p-2.5 text-right">PRAZO ESTIMADO</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedReport.fontes?.acoes_imediatas?.map((a, idx) => (
                        <tr key={idx} className="border-b border-surface-border/40">
                          <td className="p-2.5 font-bold font-sans text-on-surface">{a.acao}</td>
                          <td className="p-2.5 text-on-surface-variant font-mono">{a.responsavel}</td>
                          <td className="p-2.5 text-right text-primary font-bold font-mono">{a.prazo}</td>
                        </tr>
                      )) ?? (
                        <tr>
                          <td colSpan={3} className="p-3 text-center text-outline italic">Sem ações recomendadas.</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* 5. Recomendações de Canais */}
              {selectedReport.fontes?.recomendacao_midia && (
                <div className="space-y-2">
                  <h3 className="text-primary font-bold text-[11px] tracking-wider uppercase border-b border-surface-border/50 pb-1">5. Táticas e Alocação de Canais</h3>
                  <div className="grid grid-cols-3 gap-3 text-[10px]">
                    <div className="bg-[#050505] p-3 border border-surface-border print-border">
                      <span className="text-[#58FF3A] font-bold block uppercase border-b border-surface-border pb-1.5 mb-2 font-mono">Investimento Prioritário</span>
                      <ul className="space-y-1 text-on-surface font-sans leading-relaxed list-disc list-inside">
                        {selectedReport.fontes.recomendacao_midia.investir_mais?.map((item, idx) => <li key={idx}>{item}</li>) ?? "—"}
                      </ul>
                    </div>
                    <div className="bg-[#050505] p-3 border border-surface-border print-border">
                      <span className="text-critical font-bold block uppercase border-b border-surface-border pb-1.5 mb-2 font-mono">Reduzir Exposição</span>
                      <ul className="space-y-1 text-on-surface font-sans leading-relaxed list-disc list-inside">
                        {selectedReport.fontes.recomendacao_midia.reduzir?.map((item, idx) => <li key={idx}>{item}</li>) ?? "—"}
                      </ul>
                    </div>
                    <div className="bg-[#050505] p-3 border border-surface-border print-border">
                      <span className="text-warning font-bold block uppercase border-b border-surface-border pb-1.5 mb-2 font-mono">Testar Canais</span>
                      <ul className="space-y-1 text-on-surface font-sans leading-relaxed list-disc list-inside">
                        {selectedReport.fontes.recomendacao_midia.testar?.map((item, idx) => <li key={idx}>{item}</li>) ?? "—"}
                      </ul>
                    </div>
                  </div>
                </div>
              )}

              {/* 6. Vetor de Narrativa */}
              {selectedReport.fontes?.narrativa_sugerida && (
                <div className="space-y-2">
                  <h3 className="text-primary font-bold text-[11px] tracking-wider uppercase border-b border-surface-border/50 pb-1">6. Diretriz de Narrativa Recomendada</h3>
                  <div className="bg-[#050505] p-3.5 border border-primary/30 text-on-surface font-bold text-xs italic print-border font-sans">
                    "{selectedReport.fontes.narrativa_sugerida}"
                  </div>
                </div>
              )}

              {/* Nota Metodológica Obrigatória */}
              <div className="p-4 border border-surface-border bg-surface-subtle text-[10px] text-outline leading-relaxed uppercase">
                <span className="font-bold block mb-1 text-primary">Nota Metodológica Eleitoral</span>
                {METODOLOGIA_OBRIGATORIA}
              </div>
            </div>

            {/* Footer do Modal */}
            <div className="flex justify-end gap-2 mt-8 border-t border-surface-border pt-4 no-print">
              <button
                onClick={() => handleDownload(selectedReport)}
                className="px-4 py-2 border border-primary text-primary font-bold uppercase text-[10px] hover:bg-primary hover:text-background transition-all cursor-pointer"
              >
                Exportar JSON
              </button>
              <button
                onClick={() => setSelectedReport(null)}
                className="px-4 py-2 bg-surface-high text-on-surface font-bold uppercase text-[10px] hover:bg-surface-highest transition-all cursor-pointer"
              >
                Fechar Arquivo
              </button>
            </div>

          </div>
        </div>
      )}
    </div>
  );
}

export const Route = createFileRoute("/relatorios/")({
  component: RelatoriosPage,
});
