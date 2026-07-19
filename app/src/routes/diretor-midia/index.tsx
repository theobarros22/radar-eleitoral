import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect, useMemo, useRef } from "react";
import {
  Megaphone,
  DollarSign,
  AlertTriangle,
  CheckCircle,
  FileText,
  Send,
  Loader2,
  TrendingUp,
  Award,
  Layers,
  MapPin,
  Clock,
  ShieldCheck
} from "lucide-react";
import { COMPLIANCE_VERSION } from "~/lib/complianceBase";
import { useCampanha } from "~/hooks/useCampanha";
import { useCandidatoPerfil } from "~/hooks/useCandidatoPerfil";
import { fetchGemini } from "~/lib/aiConfig";
import { parseAiJson } from "~/lib/parseAiJson";

interface CanaisOrcamento {
  meta_ads: number;
  google_ads: number;
  youtube: number;
  tiktok: number;
  rua_fisico: number;
}

interface TerritorioPrioritario {
  local: string;
  motivo: string;
}

interface PublicoPrioritario {
  publico: string;
  motivo: string;
}

interface CriativoRecomendado {
  tema: string;
  formato: string;
  descricao: string;
}

interface ComplianceCheck {
  risco: "BAIXO" | "MEDIO" | "ALTO";
  alertas: string[];
  justificativa: string;
  compliance_score: number;
}

interface ProjectedKpis {
  cpc: number;
  cpm: number;
  cpl: number;
  cpv: number;
  custo_por_voto: number;
}

interface PlanoMidiaIA {
  distribuicao_orcamento: CanaisOrcamento;
  territorios_prioritarios: TerritorioPrioritario[];
  publicos_prioritarios: PublicoPrioritario[];
  narrativas_prioritarias: string[];
  criativos_recomendados: CriativoRecomendado[];
  plano_semanal: string;
  plano_mensal: string;
  cronograma: string;
  compliance_check: ComplianceCheck;
  proximas_acoes: string[];
  justificativa_estrategica: string;
  kpis_projetados: ProjectedKpis;
}

function LiveClock() {
  const spanRef = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const tick = () => {
      if (!spanRef.current) return;
      const now = new Date();
      spanRef.current.innerText = now.toLocaleTimeString("pt-BR");
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);
  return <span ref={spanRef} className="font-mono text-primary"></span>;
}

function DiretorMidiaPage() {
  // Inputs
  const [cargo, setCargo] = useState("Deputado Federal");
  const [estado, setEstado] = useState("SP");
  const [cidade, setCidade] = useState("Campinas");
  const [orcamento, setOrcamento] = useState<number>(120000);
  const [prazo, setPrazo] = useState("45 dias");
  const [objetivo, setObjetivo] = useState("Campanhas de Reputação");
  const [metaVotos, setMetaVotos] = useState<number>(85000);
  const [metaAlcance, setMetaAlcance] = useState<number>(500000);
  const [metaReconhecimento, setMetaReconhecimento] = useState<number>(75);
  const [metaConversao, setMetaConversao] = useState<number>(10);

  // States
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [plano, setPlano] = useState<PlanoMidiaIA | null>(null);
  const [enviadoSinalVerde, setEnviadoSinalVerde] = useState(false);
  const [showToast, setShowToast] = useState(false);

  // Hooks de contexto do Supabase
  const { campanha } = useCampanha();
  const { perfil: perfilDb } = useCandidatoPerfil(campanha?.id ?? null);

  // Carrega candidato do localStorage para contextualizar IA
  const [candidatoData, setCandidatoData] = useState<any>(null);
  const [candidatoDnaLocal, setCandidatoDnaLocal] = useState<any>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const savedMestre = localStorage.getItem("radar_cadastro_mestre");
      if (savedMestre) setCandidatoData(JSON.parse(savedMestre));

      const savedDna = localStorage.getItem("radar_candidato_dna");
      if (savedDna) setCandidatoDnaLocal(JSON.parse(savedDna));
    }
  }, []);

  const finalDna = useMemo(() => {
    if (perfilDb) {
      let dna_politico = {};
      let dna_profissional = {};
      let dna_eleitoral = {};
      let temasSecundarios = [];

      if (perfilDb.temas_secundarios) {
        if (typeof perfilDb.temas_secundarios === 'object' && !Array.isArray(perfilDb.temas_secundarios)) {
          const ts = perfilDb.temas_secundarios as any;
          dna_politico = ts.dna_politico || {};
          dna_profissional = ts.dna_profissional || {};
          dna_eleitoral = ts.dna_eleitoral || {};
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
        dna_profissional,
        dna_eleitoral
      };
    }
    return candidatoDnaLocal;
  }, [perfilDb, candidatoDnaLocal]);

  const handleGerarPlano = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setPlano(null);
    setEnviadoSinalVerde(false);

    // Contexto do candidato
    const candName = candidatoData?.nome_urna || campanha?.nome_candidato || "Candidato Ativo";
    const candBio = candidatoData?.biografia || "Biografia não informada.";
    const candParty = candidatoData?.partido || campanha?.sg_partido || "PL";
    const candArchetype = finalDna?.arquetipo || "Arquétipo não varrido.";
    const candTone = finalDna?.tom_comunicacao || "Diretriz de comunicação padrão.";
    
    const getDnaString = (val: any) => {
      if (!val) return "Nenhum";
      if (typeof val === "object" && !Array.isArray(val)) {
        return Object.entries(val).map(([k, v]) => `${k}: ${v}%`).join(", ");
      }
      if (Array.isArray(val)) return val.join(", ");
      return String(val);
    };

    const candDnaPolitico = getDnaString(finalDna?.dna_politico);
    const candDnaProfissional = getDnaString(finalDna?.dna_profissional);
    const candDnaEleitoral = getDnaString(finalDna?.dna_eleitoral);
    const instagramCampanha = candidatoData?.redes_sociais?.instagram_campanha?.join(", ") || "@benybalabram";

    try {
      const prompt = `Você é o Diretor de Mídia IA do Radar Eleitoral v6.0.
      Gere um plano estratégico de mídia paga e compliance eleitoral para a campanha de:
      Candidato: "${candName}" (${candParty})
      Arquétipo IA: "${candArchetype}"
      Biografia: "${candBio}"
      Diretriz de Tom: "${candTone}"
      
      MATRIZ DE DNA PONDERADA DO CANDIDATO:
      1. DNA ELEITORAL (PESO GERAL: 70% - Direciona o foco principal de conexão e atração de votos):
         ${candDnaEleitoral}
      2. DNA POLÍTICO (PESO GERAL: 20% - Define a ideologia e posicionamento ideológico):
         ${candDnaPolitico}
      3. DNA PROFISSIONAL (PESO GERAL: 10% - Serve de apoio para dar credibilidade de biografia):
         ${candDnaProfissional}
         
      Instagram Oficial de Campanha: "${instagramCampanha}"

      Parâmetros da Campanha de Mídia:
      - Cargo Alvo: ${cargo}
      - Estado: ${estado}
      - Cidade: ${cidade}
      - Orçamento Total: R$ ${orcamento.toLocaleString("pt-BR")}
      - Prazo de Execução: ${prazo}
      - Objetivo Principal: ${objetivo}
      - Meta de Votos: ${metaVotos.toLocaleString("pt-BR")}
      - Meta de Alcance Geográfico: ${metaAlcance.toLocaleString("pt-BR")} eleitores
      - Meta de Reconhecimento: ${metaReconhecimento}% de recall
      - Meta de Conversão de Jovens: ${metaConversao}%

      DIRETRIZES TÁTICAS DE GERAÇÃO:
      1. A alocação de canais e orçamentos, públicos-alvo e criativos deve cruzar a Dor do Território (ex: saúde mental em Icaraí, pavimentação/iluminação em Fonseca) com a ponderação da Matriz de DNA (DNA Eleitoral 70%, DNA Político 20%, DNA Profissional 10%).
      2. O DNA Eleitoral deve comandar 70% de todo o foco criativo e direcionamento de canais de mídia paga. O DNA Político deve conduzir 20% do tom e o DNA Profissional 10% da sustentação biográfica.
      3. Proponha criativos e táticas que conectem a pauta eleitoral dominante do DNA com os bairros da cidade.

      Use a Base Jurídica e regras vigentes do TSE de 2026 e políticas do Meta Ads:
      - Rótulo 'Pago por' obrigatório em anúncios.
      - Proibição de ataques ou desinformação no tráfego pago.
      - Proibição de segmentação de interesses sensíveis (ideologia, religião) na Meta.
      - Rotulagem de qualquer imagem/vídeo gerado por IA Generativa.

      Retorne um objeto JSON contendo exatamente os seguintes saídas estratégicas (sem introduções, direto e militar):
      {
        "distribuicao_orcamento": {
          "meta_ads": 40, (porcentagem de 0 a 100)
          "google_ads": 20, (porcentagem de 0 a 100)
          "youtube": 15, (porcentagem de 0 a 100)
          "tiktok": 15, (porcentagem de 0 a 100)
          "rua_fisico": 10 (porcentagem de 0 a 100)
        },
        "territorios_prioritarios": [
          { "local": "Nome do local/bairro", "motivo": "Justificativa demográfica/estratégica..." },
          { "local": "Nome do local/bairro 2", "motivo": "Justificativa..." }
        ],
        "publicos_prioritarios": [
          { "publico": "Faixa etária / perfil", "motivo": "Por que focar neste público de acordo com o objetivo..." },
          { "publico": "Perfil 2", "motivo": "Justificativa..." }
        ],
        "narrativas_prioritarias": [
          "Narrativa central 1...",
          "Narrativa central 2..."
        ],
        "criativos_recomendados": [
          { "tema": "Título do criativo", "formato": "Reels / Carrossel / Imagem / Vídeo", "descricao": "Guias para a equipe de design e roteiro.", "script_sugerido": "Script/Roteiro detalhado de 15-30s para o criativo." }
        ],
        "plano_semanal": "Táticas detalhadas para a semana de publicação.",
        "plano_mensal": "Macro táticas para o mês.",
        "cronograma": "Fases (Fase 1: Reconhecimento, Fase 2: Engajamento, Fase 3: Conversão).",
        "compliance_check": {
          "risco": "BAIXO", (BAIXO, MEDIO ou ALTO com base nas regras)
          "alertas": [
            "Alerta de compliance 1...",
            "Alerta de compliance 2..."
          ],
          "justificativa": "Por que esse risco foi atribuído.",
          "compliance_score": 95 (inteiro de 0 a 100 indicando o grau de conformidade jurídica)
        },
        "proximas_acoes": [
          "Ação operacional imediata 1...",
          "Ação 2..."
        ],
        "justificativa_estrategica": "Detalhamento técnico da alocação de recursos.",
        "kpis_projetados": {
          "cpc": 0.85, (float representando custo por clique estimado)
          "cpm": 8.50, (float representando custo por mil impressões estimado)
          "cpl": 4.50, (float representando custo por lead estimado)
          "cpv": 0.15, (float representando custo por visualização estimado)
          "custo_por_voto": 12.50 (float representando o custo estimado por voto: orçamento dividido por meta de votos ou similar)
        }
      }
      Garanta que a soma das porcentagens em distribuicao_orcamento seja exatamente 100.`;

      const aiResponseText = await fetchGemini(prompt, undefined, "application/json", campanha?.id);
      const parsed = parseAiJson<PlanoMidiaIA>(aiResponseText);
      setPlano(parsed);
    } catch (err: any) {
      console.error(err);
      setError(`Falha ao projetar recomendação de mídia: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleEnviarSinalVerde = () => {
    if (!plano) return;

    const savedSinal = localStorage.getItem("radar_sinal_verde");
    const currentSinal = savedSinal ? JSON.parse(savedSinal) : [];

    const now = new Date();
    const timestamp = `${now.toLocaleDateString("pt-BR")} às ${now.toLocaleTimeString("pt-BR")}`;
    const idNum = Math.floor(100000 + Math.random() * 900000);

    const novoItem = {
      id: `#SV-${idNum}`,
      timestamp,
      cargo,
      cidade,
      estado,
      orcamento,
      objetivo,
      planoCanais: plano.distribuicao_orcamento,
      compliance: plano.compliance_check,
      status: "PENDENTE" as const,
      planoResumo: `Públicos: ${plano.publicos_prioritarios.map(p => p.publico).join(", ")}. Narrativas: ${plano.narrativas_prioritarias.join(" | ")}`
    };

    const atualizados = [novoItem, ...currentSinal];
    localStorage.setItem("radar_sinal_verde", JSON.stringify(atualizados));

    // Também registra a ação no log de decisões
    const savedDecisoes = localStorage.getItem("radar_decisoes");
    const currentDecisoes = savedDecisoes ? JSON.parse(savedDecisoes) : [];
    const novaDecisao = {
      id: `#REG-${Math.floor(1000 + Math.random() * 9000)}`,
      titulo: `Plano de Mídia enviado para Sinal Verde`,
      desc: `Aguardando parecer jurídico sobre alocação de R$ ${orcamento.toLocaleString("pt-BR")} para ${cidade}/${estado}.`,
      autor: "DIRETOR IA",
      hora: now.toLocaleTimeString("pt-BR").substring(0, 5)
    };
    localStorage.setItem("radar_decisoes", JSON.stringify([novaDecisao, ...currentDecisoes]));

    setEnviadoSinalVerde(true);
    setShowToast(true);
    setTimeout(() => setShowToast(false), 3000);
  };

  return (
    <div className="flex gap-4 h-[calc(100vh-6rem)] overflow-hidden font-mono text-xs text-on-surface relative">
      {/* Toast HUD */}
      {showToast && (
        <div className="fixed top-16 right-6 z-50 bg-[#0E0E0E] border-2 border-primary text-primary px-4 py-3 shadow-[0_0_20px_rgba(88,255,58,0.25)] flex items-center gap-2">
          <span className="w-2 h-2 bg-primary rounded-full animate-ping" />
          <span>ESTRATÉGIA ENVIADA PARA O SINAL VERDE!</span>
        </div>
      )}

      {/* COLUNA ESQUERDA: Formulário de Entradas (320px) */}
      <aside className="w-80 bg-[#0E0E0E] border border-surface-border flex flex-col shrink-0">
        <div className="p-3 border-b border-surface-border bg-primary/5 flex justify-between items-center">
          <span className="text-label-caps text-[10px] text-primary font-bold">PARÂMETROS E METAS</span>
          <Megaphone className="w-4 h-4 text-primary" />
        </div>
        
        <form onSubmit={handleGerarPlano} className="p-4 flex-grow overflow-y-auto space-y-4">
          <div className="space-y-1">
            <label className="text-outline uppercase text-[9px] block">Cargo</label>
            <select
              className="w-full bg-[#050505] border border-surface-border focus:border-primary p-2 text-on-surface focus:outline-none"
              value={cargo}
              onChange={e => setCargo(e.target.value)}
            >
              <option value="Deputado Federal">Deputado Federal</option>
              <option value="Deputado Estadual">Deputado Estadual</option>
              <option value="Prefeito">Prefeito</option>
              <option value="Vereador">Vereador</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="text-outline uppercase text-[9px] block">UF</label>
              <input
                type="text"
                maxLength={2}
                required
                className="w-full bg-[#050505] border border-surface-border focus:border-primary p-2 text-on-surface focus:outline-none uppercase"
                value={estado}
                onChange={e => setEstado(e.target.value.toUpperCase())}
              />
            </div>
            <div className="space-y-1">
              <label className="text-outline uppercase text-[9px] block">Cidade</label>
              <input
                type="text"
                required
                className="w-full bg-[#050505] border border-surface-border focus:border-primary p-2 text-on-surface focus:outline-none"
                value={cidade}
                onChange={e => setCidade(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-outline uppercase text-[9px] block">Orçamento (R$)</label>
            <input
              type="number"
              required
              min={1000}
              className="w-full bg-[#050505] border border-surface-border focus:border-primary p-2 text-on-surface focus:outline-none"
              value={orcamento}
              onChange={e => setOrcamento(Number(e.target.value))}
            />
          </div>

          <div className="space-y-1">
            <label className="text-outline uppercase text-[9px] block">Prazo de Campanha</label>
            <input
              type="text"
              required
              className="w-full bg-[#050505] border border-surface-border focus:border-primary p-2 text-on-surface focus:outline-none"
              placeholder="Ex: 45 dias, 3 meses"
              value={prazo}
              onChange={e => setPrazo(e.target.value)}
            />
          </div>

          <div className="space-y-1">
            <label className="text-outline uppercase text-[9px] block">Objetivo Principal</label>
            <select
              className="w-full bg-[#050505] border border-surface-border focus:border-primary p-2 text-on-surface focus:outline-none"
              value={objetivo}
              onChange={e => setObjetivo(e.target.value)}
            >
              <option value="Reconhecimento">Reconhecimento</option>
              <option value="Engajamento">Engajamento</option>
              <option value="Visualização de Vídeo">Visualização de Vídeo</option>
              <option value="Geração de Audiência">Geração de Audiência</option>
              <option value="Remarketing">Remarketing</option>
              <option value="Amplificação de Conteúdo">Amplificação de Conteúdo</option>
              <option value="Presença Territorial">Presença Territorial</option>
              <option value="Ações de Mobilização">Ações de Mobilização</option>
              <option value="Campanhas de Reputação">Campanhas de Reputação</option>
              <option value="Campanhas de Narrativa">Campanhas de Narrativa</option>
              <option value="Campanhas de Resposta Rápida">Campanhas de Resposta Rápida</option>
            </select>
          </div>

          {/* Metas adicionais */}
          <div className="border-t border-surface-border/50 pt-3 space-y-2">
            <span className="text-[9px] text-outline font-bold uppercase block">Metas da Ação</span>
            
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="text-outline text-[8px]">Meta de Votos</label>
                <input
                  type="number"
                  className="w-full bg-[#050505] border border-surface-border focus:border-primary p-1 text-on-surface focus:outline-none font-mono"
                  value={metaVotos}
                  onChange={e => setMetaVotos(Number(e.target.value))}
                />
              </div>
              <div className="space-y-1">
                <label className="text-outline text-[8px]">Meta Alcance</label>
                <input
                  type="number"
                  className="w-full bg-[#050505] border border-surface-border focus:border-primary p-1 text-on-surface focus:outline-none font-mono"
                  value={metaAlcance}
                  onChange={e => setMetaAlcance(Number(e.target.value))}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="text-outline text-[8px]">Recall (%)</label>
                <input
                  type="number"
                  className="w-full bg-[#050505] border border-surface-border focus:border-primary p-1 text-on-surface focus:outline-none font-mono"
                  value={metaReconhecimento}
                  onChange={e => setMetaReconhecimento(Number(e.target.value))}
                />
              </div>
              <div className="space-y-1">
                <label className="text-outline text-[8px]">Conversão Jovens (%)</label>
                <input
                  type="number"
                  className="w-full bg-[#050505] border border-surface-border focus:border-primary p-1 text-on-surface focus:outline-none font-mono"
                  value={metaConversao}
                  onChange={e => setMetaConversao(Number(e.target.value))}
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full border border-primary text-primary py-2 hover:bg-primary hover:text-background transition-all uppercase font-bold text-xs tracking-wider flex items-center justify-center gap-2"
            style={{ boxShadow: "0 0 10px rgba(88,255,58,0.1)" }}
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            <span>Gerar Plano Mídia IA</span>
          </button>
        </form>
      </aside>

      {/* COLUNA DIREITA: Recomendações e Plano (Flex) */}
      <main className="flex-1 bg-[#0E0E0E] border border-surface-border flex flex-col min-w-0">
        
        {/* Subheader */}
        <div className="p-3 border-b border-surface-border bg-primary/5 flex justify-between items-center shrink-0">
          <div className="flex items-center gap-2">
            <Award className="w-4 h-4 text-primary" />
            <span className="text-label-caps text-[10px] text-primary font-bold">RECOMENDAÇÃO OPERACIONAL E COMPLIANCE</span>
          </div>
          <div className="text-[10px] text-outline font-mono">
            ESTIMATIVA: ATUALIZADA
          </div>
        </div>

        {/* Central Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {!plano && !loading && !error && (
            <div className="h-full flex flex-col items-center justify-center text-center space-y-3 py-16">
              <Megaphone className="w-16 h-16 text-surface-border animate-pulse" />
              <div className="max-w-md space-y-1">
                <p className="text-on-surface font-bold text-sm">DIRETOR ESTRATÉGICO DE MÍDIA IA PRONTO</p>
                <p className="text-on-surface-variant text-[11px] leading-relaxed">
                  Defina os parâmetros do orçamento, cargo e metas ao lado para que a IA processe a biografia do candidato, as dores territoriais mapeadas, IDH local e as regras do TSE e desenhe o planejamento de mídia perfeito.
                </p>
              </div>
            </div>
          )}

          {loading && (
            <div className="h-full flex flex-col items-center justify-center text-center space-y-4 py-24">
              <Loader2 className="w-10 h-10 border-primary text-primary animate-spin" />
              <div className="max-w-md space-y-1">
                <p className="text-label-caps text-primary tracking-widest text-sm animate-pulse">PROJETANDO ALOCAÇÃO DE RECURSOS...</p>
                <p className="text-outline text-[10px]">VERIFICANDO DIRETRIZES DO TSE E RESTRIÇÕES DA META ADS...</p>
              </div>
            </div>
          )}

          {error && (
            <div className="p-4 border border-critical bg-critical/10 text-critical text-center font-bold">
              {error}
            </div>
          )}

          {plano && (
            <div className="space-y-6 animate-fadeIn">
              
              {/* Resumo/Orçamento Grid */}
              <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
                
                {/* Distribuição Orçamento Visual */}
                <div className="md:col-span-3 border border-surface-border bg-surface p-4 space-y-4">
                  <h4 className="text-label-caps text-primary font-bold text-[10px]">ALOCAÇÃO DE CANAIS</h4>
                  <div className="space-y-3">
                    {[
                      { name: "Meta Ads (Insta/Face)", key: "meta_ads", color: "#3A9BFF" },
                      { name: "Google Search Ads", key: "google_ads", color: "#FFB800" },
                      { name: "YouTube Video Ads", key: "youtube", color: "#FF5C5C" },
                      { name: "TikTok Video Ads", key: "tiktok", color: "#BD40FA" },
                      { name: "Campanha Física / Rua", key: "rua_fisico", color: "#58FF3A" }
                    ].map((c) => {
                      const val = (plano.distribuicao_orcamento as any)[c.key] || 0;
                      const cash = (orcamento * val) / 100;
                      return (
                        <div key={c.key} className="space-y-1">
                          <div className="flex justify-between font-mono text-[10px]">
                            <span className="text-on-surface-variant font-bold">{c.name}</span>
                            <span className="text-on-surface font-bold">
                              {val}% <span className="text-outline ml-1">(R$ {cash.toLocaleString("pt-BR")})</span>
                            </span>
                          </div>
                          <div className="w-full h-2 bg-[#050505] border border-surface-border">
                            <div className="h-full transition-all duration-1000" style={{ width: `${val}%`, background: c.color, boxShadow: `0 0 6px ${c.color}60` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Justificativa Estratégica */}
                <div className="md:col-span-2 border border-surface-border bg-surface p-4 flex flex-col justify-between">
                  <div className="space-y-2">
                    <h4 className="text-label-caps text-primary font-bold text-[10px]">JUSTIFICATIVA DA ALOCAÇÃO</h4>
                    <p className="text-[11px] leading-relaxed text-outline">
                      {plano.justificativa_estrategica}
                    </p>
                  </div>
                  <div className="pt-4 border-t border-surface-border/30 text-[10px] font-mono text-primary flex items-center gap-1.5 font-bold">
                    <TrendingUp className="w-3.5 h-3.5" />
                    EFICIÊNCIA DE ALCANCE GEOGRÁFICO MAIOR
                  </div>
                </div>
              </div>

              {/* Telemetria de KPIs Projetados */}
              <div className="border border-surface-border bg-surface p-4 space-y-3">
                <h4 className="text-label-caps text-primary font-bold text-[10px] flex items-center gap-1.5">
                  <TrendingUp className="w-3.5 h-3.5 text-primary" />
                  PROJEÇÕES DE EFICIÊNCIA E TELEMETRIA DE KPIS (ESTIMADO)
                </h4>
                <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                  {[
                    { label: "CPC (CUSTO POR CLIQUE)", value: plano.kpis_projetados?.cpc, unit: "R$", desc: "Eficiência de cliques no feed/busca" },
                    { label: "CPM (CUSTO POR MIL)", value: plano.kpis_projetados?.cpm, unit: "R$", desc: "Custo por 1.000 impressões de mídia" },
                    { label: "CPL (CUSTO POR LEAD)", value: plano.kpis_projetados?.cpl, unit: "R$", desc: "Conversão de contatos qualificados" },
                    { label: "CPV (CUSTO POR VIEW)", value: plano.kpis_projetados?.cpv, unit: "R$", desc: "Engajamento mínimo de vídeos de 15s" },
                    { label: "CUSTO POR VOTO PROJETADO", value: plano.kpis_projetados?.custo_por_voto, unit: "R$", desc: "Projeção com base nas metas e verba", highlight: true }
                  ].map((kpi, idx) => (
                    <div 
                      key={idx} 
                      className={`bg-[#050505] p-3 border font-mono space-y-1.5 relative overflow-hidden ${
                        kpi.highlight 
                          ? "border-primary/60 shadow-[0_0_10px_rgba(88,255,58,0.1)]" 
                          : "border-surface-border/60"
                      }`}
                    >
                      <span className={`text-[8px] uppercase tracking-wider block ${kpi.highlight ? "text-primary font-bold" : "text-outline"}`}>
                        {kpi.label}
                      </span>
                      <div className="flex items-baseline gap-1">
                        <span className="text-[10px] text-outline">{kpi.unit}</span>
                        <span className={`text-lg font-bold tracking-tight ${kpi.highlight ? "text-primary font-extrabold" : "text-on-surface"}`}>
                          {typeof kpi.value === "number" ? kpi.value.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "N/A"}
                        </span>
                      </div>
                      <p className="text-[8px] text-outline leading-tight">{kpi.desc}</p>
                      {kpi.highlight && (
                        <div className="absolute top-0 right-0 w-12 h-12 bg-primary/5 rotate-45 translate-x-6 -translate-y-6 border-b border-primary/20" />
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Territórios e Públicos Prioritários */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="border border-surface-border bg-surface p-4 space-y-3">
                  <h4 className="text-label-caps text-primary font-bold text-[10px] flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5" />
                    BAIRROS & TERRITÓRIOS PRIORITÁRIOS
                  </h4>
                  <div className="space-y-2">
                    {plano.territorios_prioritarios.map((t, idx) => (
                      <div key={idx} className="border-l border-primary pl-2.5 py-0.5 space-y-0.5">
                        <p className="font-bold text-on-surface font-mono">{t.local}</p>
                        <p className="text-[10px] text-outline leading-snug">{t.motivo}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="border border-surface-border bg-surface p-4 space-y-3">
                  <h4 className="text-label-caps text-primary font-bold text-[10px] flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5" />
                    PÚBLICOS-ALVO DA CAMPANHA
                  </h4>
                  <div className="space-y-2">
                    {plano.publicos_prioritarios.map((p, idx) => (
                      <div key={idx} className="border-l border-primary pl-2.5 py-0.5 space-y-0.5">
                        <p className="font-bold text-on-surface font-mono">{p.publico}</p>
                        <p className="text-[10px] text-outline leading-snug">{p.motivo}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Narrativas e Criativos */}
              <div className="border border-surface-border bg-surface p-4 space-y-4">
                <h4 className="text-label-caps text-primary font-bold text-[10px]">NARRATIVAS E CRIATIVOS DE CONVERSÃO</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <span className="text-[9px] text-outline font-bold uppercase tracking-wider font-mono">Linhas de Mensagem:</span>
                    <ul className="list-disc pl-4 space-y-1.5 text-on-surface-variant text-[11px] leading-relaxed">
                      {plano.narrativas_prioritarias.map((narr, i) => (
                        <li key={i}>{narr}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="space-y-2">
                    <span className="text-[9px] text-outline font-bold uppercase tracking-wider font-mono">Sugestão de Criativos:</span>
                    <div className="space-y-2">
                      {plano.criativos_recomendados.map((cr, idx) => (
                        <div key={idx} className="bg-[#050505] p-2 border border-surface-border/50 text-[10px] space-y-1 font-mono">
                          <div className="flex justify-between font-bold text-primary">
                            <span>{cr.tema}</span>
                            <span className="border border-primary/30 px-1 py-0.5 text-[8px] bg-primary/5">{cr.formato}</span>
                          </div>
                          <p className="text-outline leading-normal">{cr.descricao}</p>
                          {(cr as any).script_sugerido && (
                            <div className="mt-1.5 p-1.5 bg-[#0E0E0E] border-l border-primary/40 text-[9px] text-on-surface-variant italic leading-normal">
                              <span className="text-[8px] text-primary font-bold uppercase block font-sans not-italic mb-0.5">ROTEIRO/SCRIPT SUGERIDO:</span>
                              "{(cr as any).script_sugerido}"
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Cronograma / Planejamento Mensal/Semanal */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="border border-surface-border bg-surface p-3 space-y-2">
                  <span className="text-[9px] text-primary font-bold uppercase font-mono tracking-wider block">PLANEJAMENTO SEMANAL</span>
                  <p className="text-[11px] leading-relaxed text-outline">{plano.plano_semanal}</p>
                </div>
                <div className="border border-surface-border bg-surface p-3 space-y-2">
                  <span className="text-[9px] text-primary font-bold uppercase font-mono tracking-wider block">PLANEJAMENTO MENSAL</span>
                  <p className="text-[11px] leading-relaxed text-outline">{plano.plano_mensal}</p>
                </div>
                <div className="border border-surface-border bg-surface p-3 space-y-2">
                  <span className="text-[9px] text-primary font-bold uppercase font-mono tracking-wider block">CRONOGRAMA / FASES</span>
                  <p className="text-[11px] leading-relaxed text-outline font-mono">{plano.cronograma}</p>
                </div>
              </div>

              {/* Compliance & Risk Validation */}
              <div className={`border p-4 bg-surface space-y-3 ${
                plano.compliance_check.risco === "ALTO" 
                  ? "border-critical/60 shadow-[0_0_15px_rgba(255,92,92,0.1)]" 
                  : plano.compliance_check.risco === "MEDIO"
                  ? "border-warning/60"
                  : "border-[#58FF3A]/60"
              }`}>
                <div className="flex items-center justify-between border-b border-surface-border/50 pb-2">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4.5 h-4.5 text-primary" />
                    <span className="text-label-caps text-primary font-bold text-[10px]">PARECER DE COMPLIANCE ELEITORAL IA</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-1.5">
                      <span className="text-outline uppercase text-[9px] font-bold">GRAU DE RISCO:</span>
                      <span className={`font-bold text-xs ${
                        plano.compliance_check.risco === "ALTO" 
                          ? "text-critical" 
                          : plano.compliance_check.risco === "MEDIO"
                          ? "text-warning"
                          : "text-primary"
                      }`}>
                        {plano.compliance_check.risco}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 border-l border-surface-border pl-3">
                      <span className="text-outline uppercase text-[9px] font-bold">SCORE:</span>
                      <span className="font-bold text-xs text-primary">{plano.compliance_check.compliance_score || 95}%</span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <span className="text-[9px] text-outline font-bold uppercase tracking-wider block font-mono">Restrições / Alertas Detetados:</span>
                    {plano.compliance_check.alertas.map((alerta, idx) => (
                      <div key={idx} className="flex gap-2 text-[10px] text-warning items-start">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-warning mt-0.5" />
                        <span className="leading-snug">{alerta}</span>
                      </div>
                    ))}
                  </div>

                  <div className="space-y-2 font-mono">
                    <span className="text-[9px] text-outline font-bold uppercase tracking-wider block">Análise Legal:</span>
                    <p className="text-[10px] text-outline leading-relaxed bg-[#050505] p-2 border border-surface-border/50">
                      {plano.compliance_check.justificativa}
                    </p>
                  </div>
                </div>

                {/* Sinal Verde Action */}
                <div className="border-t border-surface-border/40 pt-3 flex items-center justify-between gap-4">
                  <p className="text-[10px] text-outline leading-snug">
                    <span className="font-bold text-primary">Sinal Verde Workflow:</span> Esta estratégia será direcionada para a Central de Compliance, aguardando validação final de liberação do advogado da campanha.
                  </p>
                  <button
                    onClick={handleEnviarSinalVerde}
                    disabled={enviadoSinalVerde}
                    className={`px-4 py-2 border font-bold text-xs uppercase shrink-0 transition-all ${
                      enviadoSinalVerde 
                        ? "border-primary/30 text-primary/40 bg-primary/5 cursor-not-allowed" 
                        : "border-primary text-primary hover:bg-primary hover:text-background"
                    }`}
                  >
                    {enviadoSinalVerde ? "Enviado a Sinal Verde ✓" : "Enviar para Sinal Verde"}
                  </button>
                </div>
              </div>

              {/* Próximas Ações Operacionais */}
              <div className="border border-surface-border bg-surface p-4 space-y-2">
                <span className="text-label-caps text-primary font-bold text-[10px]">PRÓXIMAS AÇÕES IMEDIATAS</span>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[10px] font-mono">
                  {plano.proximas_acoes.map((acao, idx) => (
                    <div key={idx} className="flex gap-2 items-center bg-[#050505] p-2 border border-surface-border/40">
                      <Clock className="w-3.5 h-3.5 text-primary shrink-0" />
                      <span className="leading-tight">{acao}</span>
                    </div>
                  ))}
                </div>
              </div>

            </div>
          )}
        </div>
      </main>

      {/* Footer Telemetria */}
      <footer className="fixed bottom-0 left-64 right-0 h-8 border-t border-surface-border bg-[#0E0E0E] flex items-center px-4 justify-between font-mono text-[9px] text-outline z-[10]">
        <div className="flex gap-6 items-center">
          <div className="flex gap-1.5 items-center">
            <span className="w-2 h-2 bg-primary rounded-full animate-pulse" />
            <span className="uppercase">UPLINK: DIRETOR DE MÍDIA IA</span>
          </div>
          <div className="uppercase">COMPLIANCE VERSION: {COMPLIANCE_VERSION}</div>
        </div>
        <div className="text-primary tracking-widest uppercase font-bold">
          LIVE TELEMETRIA
        </div>
      </footer>
    </div>
  );
}

export const Route = createFileRoute("/diretor-midia/")({
  component: DiretorMidiaPage,
});
