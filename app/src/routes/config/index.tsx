import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import {
  Settings,
  User,
  ShieldAlert,
  CheckSquare,
  Save,
  AlertCircle,
  FileText,
  BookOpen,
  ArrowRight,
  TrendingUp,
  Plus,
  Trash,
  Copy,
  Archive,
  Check,
  Sparkles,
  BrainCircuit,
  Zap,
  Activity,
  Users,
  Package,
  Play,
  RefreshCw,
  Clock,
  Database,
  Eye,
  Shield,
  UserCheck,
  UserX,
  Globe,
  Server,
  Hash,
  ToggleLeft,
  ToggleRight,
} from "lucide-react";
import { ALL_COMPLIANCE_RULES, LawRule } from "~/lib/complianceBase";
import { supabase } from "~/lib/supabase";
import { fetchGemini } from "~/lib/aiConfig";

import { useCampanha } from "~/hooks/useCampanha";
import { useCampaignContext } from "~/campaign/CampaignProvider";

interface RedesSociais {
  instagram_campanha: string[];
  instagram_profissional: string[];
  instagram_pessoal: string[];
  tiktok: string[];
  youtube: string[];
  twitter: string[];
  facebook: string[];
  linkedin: string[];
  website: string[];
  whatsapp: string[];
  telegram: string[];
}

export interface CadastroMestre {
  nome_urna: string;
  nome_completo: string;
  partido: string;
  numero: string;
  cargo: string;
  cidade: string;
  estado: string;
  biografia: string;
  redes_sociais: RedesSociais;
  temas_principais: string;
  meta_votos: number;
  url_foto?: string;
}

interface SinalVerdeItem {
  id: string;
  timestamp: string;
  cargo: string;
  cidade: string;
  estado: string;
  orcamento: number;
  objetivo: string;
  planoCanais: Record<string, number>;
  compliance: {
    risco: "BAIXO" | "MEDIO" | "ALTO";
    alertas: string[];
    justificativa: string;
  };
  status: "PENDENTE" | "APROVADO" | "REJEITADO";
  planoResumo: string;
}

const CADASTRO_FALLBACK: CadastroMestre = {
  nome_urna: "Beny Balabram",
  nome_completo: "Beny Balabram",
  partido: "PL",
  numero: "2200",
  cargo: "Deputado Federal",
  cidade: "Maricá",
  estado: "RJ",
  biografia: "Psicanalista, mentor, educador, autor e advogado. Candidato a Deputado Federal no Rio de Janeiro defendendo pautas como saúde mental, fortalecimento da família, educação emocional e o futuro do trabalho com inteligência artificial.",
  redes_sociais: {
    instagram_campanha: ["@benybalabram"],
    instagram_profissional: ["@benybalabram.profissional"],
    instagram_pessoal: ["@benybalabram.pessoal"],
    tiktok: ["benybalabram"],
    youtube: ["benybalabramtv"],
    twitter: ["benybalabram"],
    facebook: ["benybalabram"],
    linkedin: ["benybalabram"],
    website: ["www.benybalabram.com.br"],
    whatsapp: ["5521999999999"],
    telegram: ["t.me/benybalabram"]
  },
  temas_principais: "Saúde Mental, Educação Emocional, Defesa da Família, Tecnologia e IA",
  meta_votos: 60000,
  url_foto: ""
};

const ensureArray = (val: any): string[] => {
  if (Array.isArray(val)) return val;
  if (typeof val === "string") {
    if (!val) return [];
    return val.split(",").map((s) => s.trim()).filter(Boolean);
  }
  return [];
};

function LiveClock() {
  const [time, setTime] = useState("");
  useEffect(() => {
    const tick = () => {
      const now = new Date();
      setTime(now.toLocaleTimeString("pt-BR") + ":" + String(Math.floor(Math.random() * 99)).padStart(2, "0"));
    };
    tick();
    const id = setInterval(tick, 100);
    return () => clearInterval(id);
  }, []);
  return <span className="font-mono text-primary">{time}</span>;
}

function CadastroMestrePage() {
  const { campanha } = useCampanha();
  const { selectCampanha } = useCampaignContext();
  const [activeTab, setActiveTab] = useState<"cadastro" | "compliance" | "sinal_verde" | "edge_functions" | "sistema" | "usuarios" | "produtos">("cadastro");
  const [sinalVerdeItems, setSinalVerdeItems] = useState<SinalVerdeItem[]>([]);

  // Edge Functions state
  const [edgeFunctions] = useState([
    { name: "varrer-noticias", desc: "Google News → Gemini → Supabase", status: "deployed" },
    { name: "calcular-scores", desc: "IOC, IAT, CVP territorial", status: "deployed" },
    { name: "gerar-briefing", desc: "Briefing executivo IA", status: "deployed" },
    { name: "gerar-estrategia-midia", desc: "Estratégia tráfego pago", status: "deployed" },
    { name: "generate-narrative", desc: "Narrativas por tipo/tom/tema", status: "deployed" },
    { name: "classify-risk", desc: "Classificar risco de conteúdo", status: "deployed" },
    { name: "explain-recommendation", desc: "Explicar recomendação IA", status: "deployed" },
  ]);
  const [invokeResult, setInvokeResult] = useState<Record<string, any>>({});
  const [invokingFn, setInvokingFn] = useState<string | null>(null);
  const [syncingRadar, setSyncingRadar] = useState(false);

  // Sistema state
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [loadingAudit, setLoadingAudit] = useState(false);
  const [systemStats, setSystemStats] = useState({ campanhas: 0, usuarios: 0, narrativas: 0, audits: 0 });

  // Usuários state
  const [usersList, setUsersList] = useState<any[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [memberships, setMemberships] = useState<any[]>([]);

  // Produtos state
  const [productStats, setProductStats] = useState({ radar: 0, sinal_verde: 0, total: 0 });
  const [showToast, setShowToast] = useState(false);
  const [toastMessage, setToastMessage] = useState("");

  // Multiple candidates management states
  const [candidates, setCandidates] = useState<any[]>([]);
  const [selectedCandidate, setSelectedCandidate] = useState<any | null>(null);
  const [loadingCandidates, setLoadingCandidates] = useState(true);
  const [cadastro, setCadastro] = useState<CadastroMestre>(CADASTRO_FALLBACK);
  const [isScanning, setIsScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);

  // Load all candidates (campaigns) from Supabase
  const fetchCandidates = async (selectId?: string) => {
    setLoadingCandidates(true);
    try {
      const { data: campaigns, error: errCamp } = await (supabase
        .from("campanhas" as any) as any)
        .select("*")
        .order("created_at", { ascending: false });

      if (errCamp) throw errCamp;

      const enriched: any[] = await Promise.all(
        (campaigns || []).map(async (c: any) => {
          const { data: perfilData } = await supabase
            .from("candidato_perfil" as any)
            .select("*")
            .eq("campanha_id", c.id)
            .maybeSingle() as any;

          const plano = typeof c.plano === "string" ? (() => { try { return JSON.parse(c.plano); } catch { return {}; } })() : (c.plano || {});
          const redes = c.links_redes || plano?.redes_sociais || {};
          return {
            id: c.id,
            user_id: c.user_id,
            nome_urna: c.nome_candidato,
            nome_completo: c.nome_candidato,
            partido: c.sg_partido || "",
            numero: c.nr_candidato || "",
            cargo: c.cargo || "Deputado Federal",
            cidade: c.nm_municipio || "",
            estado: c.sg_uf || "",
            biografia: perfilData?.resumo_executivo || "",
            temas_principais: perfilData?.temas_principais
              ? (Array.isArray(perfilData.temas_principais)
                  ? perfilData.temas_principais.map((t: any) => t.titulo || t).join(", ")
                  : typeof perfilData.temas_principais === "string"
                  ? perfilData.temas_principais
                  : "")
              : "",
            meta_votos: c.orcamento || 100000,
            url_foto: c.url_foto || "",
            redes_sociais: {
              instagram_campanha: ensureArray(redes.instagram_campanha),
              instagram_profissional: ensureArray(redes.instagram_profissional),
              instagram_pessoal: ensureArray(redes.instagram_pessoal),
              tiktok: ensureArray(redes.tiktok),
              youtube: ensureArray(redes.youtube),
              twitter: ensureArray(redes.twitter),
              facebook: ensureArray(redes.facebook),
              linkedin: ensureArray(redes.linkedin),
              website: ensureArray(redes.website),
              whatsapp: ensureArray(redes.whatsapp),
              telegram: ensureArray(redes.telegram),
            },
            status: c.status || "inativa",
            perfilRaw: perfilData,
          };
        })
      );

      setCandidates(enriched);

      // Select newly created or previously selected candidate
      if (enriched.length > 0) {
        if (selectId) {
          const target = enriched.find((x) => x.id === selectId);
          if (target) {
            setSelectedCandidate(target);
            setCadastro(target);
            return;
          }
        }
        
        // Default to active campaign or first one
        const active = enriched.find((x) => x.status === "ativa");
        const defaultSel = active || enriched[0];
        setSelectedCandidate(defaultSel);
        setCadastro(defaultSel);
      } else {
        setSelectedCandidate(null);
      }
    } catch (err: any) {
      console.error("Erro ao carregar candidatos:", err);
      triggerToast("ERRO AO CARREGAR LISTA DE CANDIDATOS");
    } finally {
      setLoadingCandidates(false);
    }
  };

  // Fetch system stats
  const fetchSystemStats = async () => {
    try {
      const [campRes, narrRes, auditRes] = await Promise.all([
        (supabase.from("campanhas" as any) as any).select("id, product", { count: "exact", head: true }),
        (supabase.from("narratives" as any) as any).select("id", { count: "exact", head: true }),
        (supabase.from("audit_logs" as any) as any).select("id", { count: "exact", head: true }),
      ]);
      setSystemStats({
        campanhas: campRes.count ?? 0,
        usuarios: 0,
        narrativas: narrRes.count ?? 0,
        audits: auditRes.count ?? 0,
      });
    } catch (err) {
      console.error("Erro stats:", err);
    }
  };

  // Fetch audit logs
  const fetchAuditLogs = async () => {
    setLoadingAudit(true);
    try {
      const { data, error } = await (supabase.from("audit_logs" as any) as any)
        .select("*")
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      setAuditLogs(data || []);
    } catch (err) {
      console.error("Erro audit logs:", err);
    } finally {
      setLoadingAudit(false);
    }
  };

  // Fetch memberships
  const fetchMemberships = async () => {
    setLoadingUsers(true);
    try {
      const { data, error } = await (supabase.from("campanha_membros" as any) as any)
        .select("*, campanhas:campanha_id(nome_candidato)")
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      setMemberships(data || []);
    } catch (err) {
      console.error("Erro memberships:", err);
    } finally {
      setLoadingUsers(false);
    }
  };

  // Fetch product stats
  const fetchProductStats = async () => {
    try {
      const { data } = await (supabase.from("campanhas" as any) as any).select("product");
      const radar = (data || []).filter((d: any) => d.product === "radar_eleitoral" || !d.product).length;
      const sv = (data || []).filter((d: any) => d.product === "sinal_verde").length;
      setProductStats({ radar, sinal_verde: sv, total: (data || []).length });
    } catch (err) {
      console.error("Erro product stats:", err);
    }
  };

  // Invoke Edge Function (health check)
  const handleInvokeEdgeFunction = async (fnName: string) => {
    setInvokingFn(fnName);
    try {
      const { data, error } = await supabase.functions.invoke(fnName, {
        body: { ping: true },
      });
      setInvokeResult((prev) => ({
        ...prev,
        [fnName]: error ? { error: error.message } : { ok: true, timestamp: new Date().toISOString(), data },
      }));
    } catch (err: any) {
      setInvokeResult((prev) => ({
        ...prev,
        [fnName]: { error: err.message, timestamp: new Date().toISOString() },
      }));
    } finally {
      setInvokingFn(null);
    }
  };

  const handleSyncRadar = async () => {
    if (!campanha?.id) {
      triggerToast("NENHUMA CAMPANHA ATIVA ENCONTRADA");
      return;
    }

    setSyncingRadar(true);
    const nextResults: Record<string, any> = {};

    try {
      const { data: scoreData, error: scoreError } = await supabase.functions.invoke("calcular-scores", {
        body: {
          campanha_id: campanha.id,
          sg_uf: campanha.sg_uf,
          cargo: campanha.cargo?.toUpperCase(),
        },
      });
      nextResults["calcular-scores"] = scoreError
        ? { error: scoreError.message, timestamp: new Date().toISOString() }
        : { ok: true, data: scoreData, timestamp: new Date().toISOString() };

      const { data: newsData, error: newsError } = await supabase.functions.invoke("varrer-noticias", {
        body: {
          campanha_id: campanha.id,
          municipio: campanha.nm_municipio,
          uf: campanha.sg_uf,
        },
      });
      nextResults["varrer-noticias"] = newsError
        ? { error: newsError.message, timestamp: new Date().toISOString() }
        : { ok: true, data: newsData, timestamp: new Date().toISOString() };

      setInvokeResult((previous) => ({ ...previous, ...nextResults }));
      triggerToast(
        scoreError || newsError
          ? "SINCRONIZAÇÃO CONCLUÍDA COM PENDÊNCIAS"
          : "RADAR SINCRONIZADO COM SUCESSO"
      );
    } catch (err: any) {
      setInvokeResult((previous) => ({
        ...previous,
        sincronizacao: { error: err.message, timestamp: new Date().toISOString() },
      }));
      triggerToast("ERRO AO SINCRONIZAR RADAR");
    } finally {
      setSyncingRadar(false);
    }
  };

  useEffect(() => {
    fetchCandidates();
    fetchSystemStats();
    fetchProductStats();

    if (typeof window !== "undefined") {
      const savedSinal = localStorage.getItem("radar_sinal_verde");
      if (savedSinal) {
        try {
          setSinalVerdeItems(JSON.parse(savedSinal));
        } catch (e) {
          console.error("Erro ao carregar itens Sinal Verde:", e);
        }
      }
    }
  }, []);

  // Load tab-specific data on tab change
  useEffect(() => {
    if (activeTab === "sistema") fetchAuditLogs();
    if (activeTab === "usuarios") fetchMemberships();
    if (activeTab === "produtos") fetchProductStats();
  }, [activeTab]);

  const handleSelectCandidate = (cand: any) => {
    setSelectedCandidate(cand);
    setCadastro(cand);
    setScanError(null);
  };

  const triggerToast = (msg: string) => {
    setToastMessage(msg);
    setShowToast(true);
    setTimeout(() => setShowToast(false), 3000);
  };

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setCadastro((prev) => ({ ...prev, url_foto: reader.result as string }));
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSaveCadastro = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCandidate) return;

    try {
      // 1. Atualiza na tabela campanhas
      const { error: errCamp } = await (supabase
        .from("campanhas" as any) as any)
        .update({
          nome_candidato: cadastro.nome_urna,
          cargo: cadastro.cargo,
          sg_uf: cadastro.estado,
          sg_partido: cadastro.partido,
          nr_candidato: cadastro.numero,
          nm_municipio: cadastro.cidade,
          orcamento: cadastro.meta_votos,
          url_foto: cadastro.url_foto,
          links_redes: cadastro.redes_sociais,
        } as any)
        .eq("id", selectedCandidate.id);

      if (errCamp) throw errCamp;

      // 2. Atualiza biografia na tabela candidato_perfil
      const { error: errPerfil } = await supabase
        .from("candidato_perfil" as any)
        .upsert(
          {
            campanha_id: selectedCandidate.id,
            resumo_executivo: cadastro.biografia,
            temas_principais: cadastro.temas_principais.split(",").map((t) => t.trim()).filter(Boolean),
          } as any,
          { onConflict: "campanha_id" }
        );

      if (errPerfil) throw errPerfil;

      triggerToast("CADASTRO ATUALIZADO COM SUCESSO!");
      fetchCandidates(selectedCandidate.id);
    } catch (err: any) {
      console.error(err);
      triggerToast("ERRO AO SALVAR DADOS NO SUPABASE");
    }
  };

  const handleCreateCandidate = async () => {
    const defaultUserId = campanha?.user_id;
    const nomeBase = `Novo Candidato ${candidates.length + 1}`;
    if (!defaultUserId) {
      triggerToast("SESSAO SEM USUARIO ATIVO PARA CRIAR CANDIDATO");
      return;
    }
    
    try {
      // 1. Cria campanha
      const { data: newCamp, error: errCamp } = await (supabase
        .from("campanhas" as any) as any)
        .insert({
          user_id: defaultUserId,
          nome_candidato: nomeBase,
          cargo: "Deputado Federal",
          sg_uf: "RJ",
          sg_partido: "SOLIDARIEDADE",
          nr_candidato: "7700",
          nm_municipio: "Niterói",
          orcamento: 150000,
          status: "ativa",
          links_redes: {
            instagram_campanha: [],
            instagram_profissional: [],
            instagram_pessoal: [],
            tiktok: [],
            youtube: [],
            twitter: [],
            facebook: [],
            linkedin: [],
            website: [],
            whatsapp: [],
            telegram: [],
          },
        } as any)
        .select()
        .single();

      if (errCamp) throw errCamp;

      // 2. Cria candidato_perfil associado
      const { error: errPerfil } = await supabase
        .from("candidato_perfil" as any)
        .insert({
          campanha_id: newCamp.id,
          arquetipo: "O TÉCNICO",
          resumo_executivo: "Candidato defendendo melhorias estruturais no município.",
          espectro_ideologico: "Centro",
          temas_principais: [],
        } as any);

      if (errPerfil) throw errPerfil;

      triggerToast("NOVO CANDIDATO CRIADO!");
      fetchCandidates(newCamp.id);
    } catch (err: any) {
      console.error(err);
      triggerToast("ERRO AO CRIAR NOVO CANDIDATO");
    }
  };

  const handleDuplicateCandidate = async (cand: any) => {
    const defaultUserId = campanha?.user_id ?? cand.user_id;
    if (!defaultUserId) {
      triggerToast("SESSAO SEM USUARIO ATIVO PARA DUPLICAR CANDIDATO");
      return;
    }
    try {
      const { data: dupCamp, error: errCamp } = await (supabase
        .from("campanhas" as any) as any)
        .insert({
          user_id: defaultUserId,
          nome_candidato: `${cand.nome_urna} (Cópia)`,
          cargo: cand.cargo,
          sg_uf: cand.estado,
          sg_partido: cand.partido,
          nr_candidato: cand.numero,
          nm_municipio: cand.cidade,
          orcamento: cand.meta_votos,
          url_foto: cand.url_foto,
          links_redes: cand.redes_sociais,
          status: "ativa",
        } as any)
        .select()
        .single();

      if (errCamp) throw errCamp;

      // Duplica candidato_perfil
      if (cand.perfilRaw) {
        const { error: errPerfil } = await supabase
          .from("candidato_perfil" as any)
          .insert({
            campanha_id: dupCamp.id,
            arquetipo: cand.perfilRaw.arquetipo,
            temas_principais: cand.perfilRaw.temas_principais,
            temas_secundarios: cand.perfilRaw.temas_secundarios,
            tom_comunicacao: cand.perfilRaw.tom_comunicacao,
            forca_narrativa: cand.perfilRaw.forca_narrativa,
            riscos_imagem: cand.perfilRaw.riscos_imagem,
            oportunidades_tematicas: cand.perfilRaw.oportunidades_tematicas,
            publico_ideal: cand.perfilRaw.publico_ideal,
            resumo_executivo: cand.perfilRaw.resumo_executivo,
            espectro_ideologico: cand.perfilRaw.espectro_ideologico,
            dna_politico: cand.perfilRaw.dna_politico,
            dna_profissional: cand.perfilRaw.dna_profissional,
            modelo_ia: cand.perfilRaw.modelo_ia,
          } as any);

        if (errPerfil) throw errPerfil;
      }

      triggerToast("CANDIDATO DUPLICADO COM SUCESSO!");
      fetchCandidates(dupCamp.id);
    } catch (err: any) {
      console.error(err);
      triggerToast("ERRO AO DUPLICAR CANDIDATO");
    }
  };

  const handleArchiveCandidate = async (cand: any) => {
    const willArchive = cand.status !== "arquivada";
    const newStatus = willArchive ? "arquivada" : "inativa";
    try {
      const { error } = await (supabase
        .from("campanhas" as any) as any)
        .update({ status: newStatus } as any)
        .eq("id", cand.id);

      if (error) throw error;

      triggerToast(willArchive ? "CANDIDATO ARQUIVADO!" : "CANDIDATO DESARQUIVADO!");
      fetchCandidates(cand.id);
    } catch (err: any) {
      console.error(err);
      triggerToast("ERRO AO ALTERAR STATUS DO CANDIDATO");
    }
  };

  const handleDefineActive = async (cand: any) => {
    try {
      // A definição da campanha ativa agora é gerenciada pelo CampaignProvider e salva no localStorage, 
      // então não inativamos as outras campanhas no banco.

      // 2. Marca a selecionada como ativa
      const { error: err2 } = await (supabase
        .from("campanhas" as any) as any)
        .update({ status: "ativa" } as any)
        .eq("id", cand.id);

      if (err2) throw err2;

      // Limpa caches de DNA
      localStorage.removeItem("radar_candidato_dna");
      localStorage.removeItem("radar_cadastro_mestre");

      selectCampanha(cand.id);

      triggerToast("CAMPANHA DEFINIDA COMO ATIVA! RECARREGANDO...");
      setTimeout(() => {
        window.location.reload();
      }, 1000);
    } catch (err: any) {
      console.error(err);
      triggerToast("ERRO AO ATIVAR CAMPANHA");
    }
  };

  // IA Varredura Completa
  const handleVarreduraCompleta = async (cand: any) => {
    if (!cand) return;
    setIsScanning(true);
    setScanError(null);

    try {
      const prompt = `Você é o Diretor de Estratégia e Análise de Linguagem do Radar Eleitoral v6.0.
      Analise a biografia, as redes sociais e o perfil geral do candidato para construir seu DNA Digital completo de 3 camadas:
      Nome de Urna: "${cadastro.nome_urna}"
      Nome Completo: "${cadastro.nome_completo}"
      Partido: "${cadastro.partido}"
      Número: "${cadastro.numero}"
      Cargo: "${cadastro.cargo}"
      Base Territorial: "${cadastro.cidade}/${cadastro.estado}"
      Biografia & Histórico: "${cadastro.biografia}"
      Instagram Oficial: "${cadastro.redes_sociais.instagram_campanha?.join(", ") || ""}"
      Instagram Profissional: "${cadastro.redes_sociais.instagram_profissional?.join(", ") || ""}"
      Website: "${cadastro.redes_sociais.website?.join(", ") || ""}"
      TikTok: "${cadastro.redes_sociais.tiktok?.join(", ") || ""}"
      YouTube: "${cadastro.redes_sociais.youtube?.join(", ") || ""}"
      Twitter/X: "${cadastro.redes_sociais.twitter?.join(", ") || ""}"
      Facebook: "${cadastro.redes_sociais.facebook?.join(", ") || ""}"
      LinkedIn: "${cadastro.redes_sociais.linkedin?.join(", ") || ""}"
      WhatsApp: "${cadastro.redes_sociais.whatsapp?.join(", ") || ""}"
      Telegram: "${cadastro.redes_sociais.telegram?.join(", ") || ""}"
      Temas Informados: "${cadastro.temas_principais}"
      
      INSTRUÇÕES CRÍTICAS DE ANÁLISE E PONDERAÇÃO DE FONTES:
      1. Use a seguinte ponderação para análise das fontes:
         - Instagram (Campanha + Profissional): Peso 40% (Foco em posicionamento de campanha e imagem pública)
         - Website Oficial: Peso 20% (Pautas estruturadas, propostas formais)
         - YouTube: Peso 15% (Vídeos, tom de voz, discursos gravados)
         - Entrevistas e Artigos (mencionados na biografia ou links): Peso 20% (10% entrevistas, 10% artigos)
         - LinkedIn: Peso 5% (Trajetória corporativa/profissional)
      2. Divida e estruture o DNA do Candidato em 3 camadas de DNA distintas, cada uma contendo temas/atributos associados a um valor ou pontuação de 0 a 100 de aderência/força:
         - dna_eleitoral (PESO GERAL DE IMPACTO: 70%): O que gera voto, conecta emocionalmente com o eleitor e diferencia o candidato da concorrência (ex: "saude_mental": 95, "familia": 90, "educacao_emocional": 88, "ia": 85, etc.).
         - dna_politico (PESO GERAL DE IMPACTO: 20%): Posicionamento ideológico e bandeiras políticas (ex: "liberdade_individual": 92, "responsabilidade_familiar": 88, etc.).
         - dna_profissional (PESO GERAL DE IMPACTO: 10%): Trajetória profissional, credibilidade técnica e de carreira (ex: "psicanalise": 98, "mentoria": 92, "advocacia": 65, etc.).
      
      Gere a varredura completa. Retorne um objeto JSON contendo exatamente os seguintes campos estruturados em português (sem rodeios, de forma direta e militar):
      {
        "arquetipo": "ARQUÉTIPO EM CAIXA ALTA (Ex: O MENTOR VISIONÁRIO, O COMBATENTE, A REFORMADORA, O PACIFICADOR, O LÍDER POPULAR, O TÉCNICO)",
        "dna_eleitoral": { "tema_eleitoral_1": 95, "tema_eleitoral_2": 90 },
        "dna_politico": { "tema_politico_1": 92, "tema_politico_2": 88 },
        "dna_profissional": { "tema_profissional_1": 98, "tema_profissional_2": 92 },
        "temas_principais": [
          { "sigla": "SIGLA DE 3-4 LETRAS (Ex: TECH, EDU, SEG, ECO)", "titulo": "TÍTULO CURTO EM CAIXA ALTA (Ex: SEGURANÇA INTEGRADA)", "prioridade": "PRIORIDADE 01" },
          { "sigla": "SIGLA DE 3-4 LETRAS", "titulo": "TÍTULO CURTO EM CAIXA ALTA", "prioridade": "PRIORIDADE 02" },
          { "sigla": "SIGLA DE 3-4 LETRAS", "titulo": "TÍTULO CURTO EM CAIXA ALTA", "prioridade": "PRIORIDADE 03" }
        ],
        "temas_secundarios": ["TEMA 1", "TEMA 2", "TEMA 3", "TEMA 4"],
        "tom_comunicacao": "Descrição do tom de comunicação recomendado.",
        "forca_narrativa": 0.85,
        "resumo_executivo": "Uma frase de impacto resumindo a missão do candidato.",
        "espectro_ideologico": "Espectro ideológico (Ex: Centro-Esquerda, Centro, Centro-Direita, Progressista-Pragmático)",
        "valores": ["Valor 1", "Valor 2", "Valor 3", "Valor 4"],
        "narrativas": ["Narrativa principal 1", "Narrativa principal 2", "Narrativa principal 3"],
        "vetores_linguisticos": ["Vetor 1", "Vetor 2", "Vetor 3"],
        "temas_rejeicao": ["Tema a evitar 1", "Tema a evitar 2"],
        "posicionamento_estrategico": "Descrição do posicionamento estratégico em relação aos adversários.",
        "eixo_x_prog": -1.8,
        "eixo_y_ideo": 3.2
      }`;

      const aiResponseText = await fetchGemini(prompt, undefined, "application/json");
      const parsed = JSON.parse(aiResponseText.trim());
      parsed.modelo_ia = "Gemini 2.5 Flash / 1.5 Flash (Centralizado)";

      // 3. Salva os dados gerados de volta no Supabase
      const { error: dbErr } = await supabase
        .from("candidato_perfil" as any)
        .upsert(
          {
            campanha_id: cand.id,
            arquetipo: parsed.arquetipo,
            temas_principais: parsed.temas_principais,
            temas_secundarios: {
              list: parsed.temas_secundarios,
              valores: parsed.valores,
              narrativas: parsed.narrativas,
              vetores_linguisticos: parsed.vetores_linguisticos,
              temas_rejeicao: parsed.temas_rejeicao,
              posicionamento_estrategico: parsed.posicionamento_estrategico,
              dna_eleitoral: parsed.dna_eleitoral,
              dna_politico: parsed.dna_politico,
              dna_profissional: parsed.dna_profissional,
            },
            tom_comunicacao: parsed.tom_comunicacao,
            forca_narrativa: parsed.forca_narrativa,
            resumo_executivo: cadastro.biografia || parsed.resumo_executivo,
            espectro_ideologico: parsed.espectro_ideologico,
            modelo_ia: parsed.modelo_ia,
          } as any,
          { onConflict: "campanha_id" }
        );

      if (dbErr) throw dbErr;

      // Atualiza decisões do log local
      const savedDecisoes = localStorage.getItem("radar_decisoes");
      const currentDecisoes = savedDecisoes ? JSON.parse(savedDecisoes) : [];
      const now = new Date();
      const hora = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
      const novaDecisao = {
        id: `#DNA-${Math.floor(1000 + Math.random() * 9000)}`,
        titulo: `Varredura Completa do Candidato (${cand.nome_urna})`,
        desc: `DNA atualizado via IA. Arquétipo: "${parsed.arquetipo}". Temas gerados.`,
        autor: "DIRETOR IA",
        hora,
      };
      localStorage.setItem("radar_decisoes", JSON.stringify([novaDecisao, ...currentDecisoes]));

      triggerToast("VARREDURA COMPLETA CONCLUÍDA COM SUCESSO!");
      fetchCandidates(cand.id);
    } catch (err: any) {
      console.error(err);
      setScanError(`Falha na varredura semântica: ${err.message}`);
      triggerToast("FALHA NA VARREDURA DO CANDIDATO");
    } finally {
      setIsScanning(false);
    }
  };

  const handleSinalVerdeStatus = (itemId: string, newStatus: "APROVADO" | "REJEITADO") => {
    const updated = sinalVerdeItems.map((item) => {
      if (item.id === itemId) {
        return { ...item, status: newStatus };
      }
      return item;
    });
    setSinalVerdeItems(updated);
    localStorage.setItem("radar_sinal_verde", JSON.stringify(updated));

    if (newStatus === "APROVADO") {
      const item = sinalVerdeItems.find((i) => i.id === itemId);
      if (item) {
        const savedDecisoes = localStorage.getItem("radar_decisoes");
        const currentDecisoes = savedDecisoes ? JSON.parse(savedDecisoes) : [];
        const now = new Date();
        const hora = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
        const novaDecisao = {
          id: `#SV-${item.id.substring(1, 5)}`,
          titulo: `Liberação Sinal Verde: Plano de Mídia (${item.objetivo})`,
          desc: `Estratégia para ${item.cidade}/${item.estado} validada juridicamente. Orçamento: R$ ${item.orcamento.toLocaleString("pt-BR")}.`,
          autor: "JURÍDICO CAMPANHA",
          hora,
        };
        localStorage.setItem("radar_decisoes", JSON.stringify([novaDecisao, ...currentDecisoes]));
      }
    }

    triggerToast(`PLANO ${newStatus === "APROVADO" ? "APROVADO E ENVIADO PARA EXECUÇÃO" : "VETADO JURIDICAMENTE"}.`);
  };

  return (
    <div className="flex flex-col gap-4 h-[calc(100vh-6rem)] overflow-hidden font-mono relative text-xs text-on-surface">
      {/* Toast HUD */}
      {showToast && (
        <div className="fixed top-16 right-6 z-50 bg-[#0E0E0E] border-2 border-primary text-primary px-4 py-3 shadow-[0_0_20px_rgba(88,255,58,0.25)] flex items-center gap-2">
          <span className="w-2 h-2 bg-primary rounded-full animate-ping" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header */}
      <header className="flex justify-between items-center bg-[#0E0E0E] border border-surface-border px-4 py-3 shrink-0">
        <div className="flex items-center gap-3">
          <Settings className="w-5 h-5 text-primary animate-pulse" />
          <h2 className="text-label-caps text-primary tracking-widest text-sm font-bold">
            CENTRAL DE ADMINISTRAÇÃO // MULTI-PRODUTO
          </h2>
        </div>
        <div className="flex items-center gap-4 text-outline">
          <span>UPLINK JURÍDICO: ATIVO</span>
          <span className="text-primary uppercase tracking-widest text-[10px]">
            TELEMETRIA: <LiveClock />
          </span>
        </div>
      </header>

      {/* Tabs Selector */}
      <div className="flex gap-1 shrink-0 flex-wrap">
        {([
          { id: "cadastro" as const, icon: User, label: "CANDIDATOS" },
          { id: "compliance" as const, icon: BookOpen, label: "JURÍDICO" },
          { id: "sinal_verde" as const, icon: CheckSquare, label: "SINAL VERDE", badge: sinalVerdeItems.filter((i) => i.status === "PENDENTE").length },
          { id: "edge_functions" as const, icon: Zap, label: "EDGE FUNCTIONS" },
          { id: "sistema" as const, icon: Activity, label: "SISTEMA" },
          { id: "usuarios" as const, icon: Users, label: "USUÁRIOS" },
          { id: "produtos" as const, icon: Package, label: "PRODUTOS" },
        ]).map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-1.5 px-3 py-2 border transition-all text-[10px] relative ${
              activeTab === tab.id
                ? "bg-primary text-[#050505] border-primary font-bold"
                : "bg-[#0E0E0E] border-surface-border text-on-surface-variant hover:text-primary"
            }`}
          >
            <tab.icon className="w-3.5 h-3.5" />
            <span>{tab.label}</span>
            {tab.badge && tab.badge > 0 ? (
              <span className="absolute -top-1.5 -right-1.5 bg-critical text-on-error w-4 h-4 rounded-full flex items-center justify-center text-[9px] font-bold animate-bounce">
                {tab.badge}
              </span>
            ) : null}
          </button>
        ))}
      </div>

      {/* Content Area */}
      <div className="flex-grow bg-[#0E0E0E] border border-surface-border p-4 overflow-y-auto min-h-0">
        
        {/* Tab 1: Cadastro Mestre */}
        {activeTab === "cadastro" && (
          <div className="grid grid-cols-12 gap-6 h-full min-h-[500px]">
            {/* Left Column: Candidates list */}
            <div className="col-span-12 lg:col-span-4 border-r border-surface-border pr-6 flex flex-col gap-4">
              <div className="flex justify-between items-center pb-2 border-b border-surface-border">
                <span className="text-label-caps text-primary text-[10px] font-bold">Candidatos Registrados</span>
                <button
                  onClick={handleCreateCandidate}
                  className="flex items-center gap-1 border border-primary text-primary px-2.5 py-1 hover:bg-primary hover:text-background transition-all font-bold text-[10px] uppercase"
                >
                  <Plus className="w-3.5 h-3.5" /> Novo
                </button>
              </div>

              {loadingCandidates ? (
                <div className="flex flex-col items-center justify-center py-12 gap-3 text-outline">
                  <div className="w-6 h-6 border-2 border-primary border-t-transparent animate-spin" />
                  <span>CARREGANDO LISTA...</span>
                </div>
              ) : (
                <div className="flex-grow overflow-y-auto space-y-2 pr-1">
                  {candidates.map((c) => {
                    const isSelected = selectedCandidate?.id === c.id;
                    const isActive = c.status === "ativa";
                    const isArchived = c.status === "arquivada";
                    
                    return (
                      <div
                        key={c.id}
                        onClick={() => handleSelectCandidate(c)}
                        className={`p-3 border cursor-pointer transition-all flex flex-col gap-2 ${
                          isSelected
                            ? "border-primary bg-primary/5 shadow-[0_0_10px_rgba(88,255,58,0.1)]"
                            : "border-surface-border bg-surface-low hover:border-primary/40"
                        }`}
                      >
                        <div className="flex justify-between items-start">
                          <div>
                            <h4 className="font-bold text-on-surface text-sm truncate max-w-[150px]">
                              {c.nome_urna}
                            </h4>
                            <p className="text-[10px] text-outline mt-0.5 font-mono">
                              {c.cargo} · {c.partido} ({c.estado})
                            </p>
                          </div>
                          <div>
                            {isActive ? (
                              <span className="text-[8px] bg-primary/20 text-primary border border-primary/40 px-1 py-0.5 font-bold uppercase tracking-wider animate-pulse">
                                ATIVA
                              </span>
                            ) : isArchived ? (
                              <span className="text-[8px] bg-critical/20 text-critical border border-critical/40 px-1 py-0.5 font-bold uppercase tracking-wider">
                                ARQUIVADA
                              </span>
                            ) : (
                              <span className="text-[8px] bg-surface-subtle text-outline border border-surface-border px-1 py-0.5 font-bold uppercase tracking-wider">
                                INATIVA
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Action buttons list */}
                        <div className="flex gap-2 mt-2 pt-2 border-t border-surface-border/50 font-mono text-[9px] justify-between">
                          {!isActive && !isArchived && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDefineActive(c);
                              }}
                              className="text-primary hover:underline font-bold uppercase"
                            >
                              ATIVAR
                            </button>
                          )}
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDuplicateCandidate(c);
                            }}
                            className="text-outline hover:text-on-surface flex items-center gap-0.5 uppercase"
                          >
                            <Copy className="w-2.5 h-2.5" /> Duplicar
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleArchiveCandidate(c);
                            }}
                            className={`${isArchived ? "text-primary" : "text-critical"} hover:underline uppercase`}
                          >
                            {isArchived ? "DESARQUIVAR" : "ARQUIVAR"}
                          </button>
                        </div>
                      </div>
                    );
                  })}

                  {candidates.length === 0 && (
                    <div className="text-center py-12 text-outline">
                      Nenhum candidato localizado.
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Right Column: Selected candidate editor */}
            <div className="col-span-12 lg:col-span-8 flex flex-col gap-6 overflow-y-auto">
              {!selectedCandidate ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center text-outline">
                  <User className="w-12 h-12 text-surface-border mb-3" />
                  <p className="font-bold text-sm">SELECIONE OU CRIE UM CANDIDATO</p>
                  <p className="text-[11px] max-w-sm mt-1">Utilize o painel esquerdo para selecionar um candidato existente ou adicionar um novo perfil de campanha.</p>
                </div>
              ) : (
                <form onSubmit={handleSaveCadastro} className="space-y-6">
                  {/* Warning active status */}
                  <div className="flex justify-between items-center border border-surface-border p-4 bg-surface-low">
                    <div>
                      <span className="text-[10px] text-outline block">EDITANDO CADASTRO</span>
                      <h3 className="text-on-surface font-bold text-base">{cadastro.nome_urna}</h3>
                    </div>
                    
                    {/* Run AI Sweep */}
                    <div className="flex gap-3">
                      <button
                        type="button"
                        disabled={isScanning}
                        onClick={() => handleVarreduraCompleta(selectedCandidate)}
                        className="flex items-center gap-1.5 border border-primary text-primary px-3 py-1.5 hover:bg-primary hover:text-background transition-all font-bold text-xs uppercase disabled:opacity-50"
                        style={{ boxShadow: "0 0 10px rgba(88, 255, 58, 0.15)" }}
                      >
                        <BrainCircuit className="w-4 h-4" />
                        {isScanning ? "VARRENDO..." : "Executar Varredura Completa do Candidato"}
                      </button>
                    </div>
                  </div>

                  {isScanning && (
                    <div className="p-4 border border-primary bg-primary/5 flex flex-col items-center justify-center gap-2">
                      <div className="w-8 h-8 border-2 border-primary border-t-transparent animate-spin mb-1" />
                      <span className="text-[11px] text-primary font-bold tracking-widest uppercase animate-pulse">Varredura IA em Execução</span>
                      <span className="text-[9px] text-outline leading-relaxed text-center max-w-md">
                        O Gemini está analisando a biografia, históricos e canais do candidato para gerar traços de arquétipo, DNA político e profissional, valores, tom de voz, vetores linguísticos e temas prioritários diretamente no Supabase.
                      </span>
                    </div>
                  )}

                  {scanError && (
                    <div className="p-4 border border-critical bg-critical/5 text-critical text-[11px] font-mono leading-relaxed">
                      ❌ {scanError}
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="space-y-1">
                      <label className="text-outline uppercase text-[10px] block">Nome de Urna</label>
                      <input
                        type="text"
                        required
                        className="w-full bg-[#050505] border border-surface-border focus:border-primary p-2 text-on-surface focus:outline-none"
                        value={cadastro.nome_urna}
                        onChange={(e) => setCadastro({ ...cadastro, nome_urna: e.target.value })}
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-outline uppercase text-[10px] block">Nome Completo</label>
                      <input
                        type="text"
                        required
                        className="w-full bg-[#050505] border border-surface-border focus:border-primary p-2 text-on-surface focus:outline-none"
                        value={cadastro.nome_completo}
                        onChange={(e) => setCadastro({ ...cadastro, nome_completo: e.target.value })}
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-outline uppercase text-[10px] block">Partido Político</label>
                      <input
                        type="text"
                        required
                        className="w-full bg-[#050505] border border-surface-border focus:border-primary p-2 text-on-surface focus:outline-none"
                        value={cadastro.partido}
                        onChange={(e) => setCadastro({ ...cadastro, partido: e.target.value })}
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-outline uppercase text-[10px] block">Número Eleitoral</label>
                      <input
                        type="text"
                        required
                        className="w-full bg-[#050505] border border-surface-border focus:border-primary p-2 text-on-surface focus:outline-none"
                        value={cadastro.numero}
                        onChange={(e) => setCadastro({ ...cadastro, numero: e.target.value })}
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-outline uppercase text-[10px] block">Cargo Alvo</label>
                      <select
                        className="w-full bg-[#050505] border border-surface-border focus:border-primary p-2 text-on-surface focus:outline-none"
                        value={cadastro.cargo}
                        onChange={(e) => setCadastro({ ...cadastro, cargo: e.target.value })}
                      >
                        <option value="Deputado Federal">Deputado Federal</option>
                        <option value="Deputado Estadual">Deputado Estadual</option>
                        <option value="Prefeito">Prefeito</option>
                        <option value="Vereador">Vereador</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-outline uppercase text-[10px] block">Meta de Votos / Orçamento (R$)</label>
                      <input
                        type="number"
                        required
                        className="w-full bg-[#050505] border border-surface-border focus:border-primary p-2 text-on-surface focus:outline-none font-mono"
                        value={cadastro.meta_votos}
                        onChange={(e) => setCadastro({ ...cadastro, meta_votos: Number(e.target.value) })}
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-outline uppercase text-[10px] block">Cidade Base</label>
                      <input
                        type="text"
                        required
                        className="w-full bg-[#050505] border border-surface-border focus:border-primary p-2 text-on-surface focus:outline-none"
                        value={cadastro.cidade}
                        onChange={(e) => setCadastro({ ...cadastro, cidade: e.target.value })}
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-outline uppercase text-[10px] block">Estado (UF)</label>
                      <input
                        type="text"
                        maxLength={2}
                        required
                        className="w-full bg-[#050505] border border-surface-border focus:border-primary p-2 text-on-surface focus:outline-none uppercase"
                        value={cadastro.estado}
                        onChange={(e) => setCadastro({ ...cadastro, estado: e.target.value.toUpperCase() })}
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-outline uppercase text-[10px] block">Biografia Definitiva e Histórico Político</label>
                    <textarea
                      rows={5}
                      required
                      className="w-full bg-[#050505] border border-surface-border focus:border-primary p-2 text-on-surface focus:outline-none leading-relaxed"
                      placeholder="Insira as principais passagens da biografia do candidato, valores fundamentais, etc."
                      value={cadastro.biografia}
                      onChange={(e) => setCadastro({ ...cadastro, biografia: e.target.value })}
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-outline uppercase text-[10px] block">Temas e Pautas de Maior Aderência (Separados por vírgula)</label>
                    <input
                      type="text"
                      className="w-full bg-[#050505] border border-surface-border focus:border-primary p-2 text-on-surface focus:outline-none"
                      placeholder="Ex: Saúde Mental, Família, Educação Emocional"
                      value={cadastro.temas_principais}
                      onChange={(e) => setCadastro({ ...cadastro, temas_principais: e.target.value })}
                    />
                  </div>

                  {/* Foto Oficial de Campanha */}
                  <div className="border border-surface-border p-4 bg-surface-low space-y-3">
                    <h4 className="text-outline uppercase text-[9px] font-bold">Foto Oficial de Campanha</h4>
                    <div className="flex items-center gap-4">
                      {cadastro.url_foto ? (
                        <img src={cadastro.url_foto} alt="Foto de Campanha" className="w-16 h-16 border border-primary object-cover" />
                      ) : (
                        <div className="w-16 h-16 border border-dashed border-surface-border flex items-center justify-center text-outline text-[10px]">SEM FOTO</div>
                      )}
                      <div className="flex flex-col gap-1.5">
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handlePhotoChange}
                          className="text-xs file:cursor-pointer file:font-mono file:text-[10px] file:font-bold file:uppercase file:tracking-wider file:px-3.5 file:py-2 file:min-h-[36px] file:rounded-lg file:border file:transition-colors"
                          style={{
                            color: "rgba(255, 255, 255, 0.82)",
                          }}
                        />
                        <span className="text-[9px]" style={{ color: "rgba(134, 239, 172, 0.85)" }}>
                          Carregue imagem oficial do candidato
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="border border-surface-border p-4 bg-surface-low space-y-3">
                    <h4 className="text-outline uppercase text-[9px] font-bold">Identificadores de Redes Sociais (Handles & Canais)</h4>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      <div className="space-y-1">
                        <label className="text-outline text-[9px]">Instagram Oficial de Campanha</label>
                        <input
                          type="text"
                          className="w-full bg-[#050505] border border-surface-border focus:border-primary p-1.5 text-on-surface focus:outline-none font-mono"
                          value={Array.isArray(cadastro.redes_sociais.instagram_campanha) ? cadastro.redes_sociais.instagram_campanha.join(", ") : cadastro.redes_sociais.instagram_campanha || ""}
                          onChange={(e) => setCadastro({
                            ...cadastro,
                            redes_sociais: { 
                              ...cadastro.redes_sociais, 
                              instagram_campanha: e.target.value.split(",").map((s) => s.trim()).filter(Boolean),
                            },
                          })}
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-outline text-[9px]">Instagram Profissional</label>
                        <input
                          type="text"
                          className="w-full bg-[#050505] border border-surface-border focus:border-primary p-1.5 text-on-surface focus:outline-none font-mono"
                          value={Array.isArray(cadastro.redes_sociais.instagram_profissional) ? cadastro.redes_sociais.instagram_profissional.join(", ") : cadastro.redes_sociais.instagram_profissional || ""}
                          onChange={(e) => setCadastro({
                            ...cadastro,
                            redes_sociais: { 
                              ...cadastro.redes_sociais, 
                              instagram_profissional: e.target.value.split(",").map((s) => s.trim()).filter(Boolean),
                            },
                          })}
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-outline text-[9px]">Instagram Pessoal</label>
                        <input
                          type="text"
                          className="w-full bg-[#050505] border border-surface-border focus:border-primary p-1.5 text-on-surface focus:outline-none font-mono"
                          value={Array.isArray(cadastro.redes_sociais.instagram_pessoal) ? cadastro.redes_sociais.instagram_pessoal.join(", ") : cadastro.redes_sociais.instagram_pessoal || ""}
                          onChange={(e) => setCadastro({
                            ...cadastro,
                            redes_sociais: { 
                              ...cadastro.redes_sociais, 
                              instagram_pessoal: e.target.value.split(",").map((s) => s.trim()).filter(Boolean),
                            },
                          })}
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-outline text-[9px]">TikTok (@)</label>
                        <input
                          type="text"
                          className="w-full bg-[#050505] border border-surface-border focus:border-primary p-1.5 text-on-surface focus:outline-none font-mono"
                          value={Array.isArray(cadastro.redes_sociais.tiktok) ? cadastro.redes_sociais.tiktok.join(", ") : cadastro.redes_sociais.tiktok || ""}
                          onChange={(e) => setCadastro({
                            ...cadastro,
                            redes_sociais: { 
                              ...cadastro.redes_sociais, 
                              tiktok: e.target.value.split(",").map((s) => s.trim()).filter(Boolean),
                            },
                          })}
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-outline text-[9px]">YouTube (canal)</label>
                        <input
                          type="text"
                          className="w-full bg-[#050505] border border-surface-border focus:border-primary p-1.5 text-on-surface focus:outline-none font-mono"
                          value={Array.isArray(cadastro.redes_sociais.youtube) ? cadastro.redes_sociais.youtube.join(", ") : cadastro.redes_sociais.youtube || ""}
                          onChange={(e) => setCadastro({
                            ...cadastro,
                            redes_sociais: { 
                              ...cadastro.redes_sociais, 
                              youtube: e.target.value.split(",").map((s) => s.trim()).filter(Boolean),
                            },
                          })}
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-outline text-[9px]">Twitter / X (@)</label>
                        <input
                          type="text"
                          className="w-full bg-[#050505] border border-surface-border focus:border-primary p-1.5 text-on-surface focus:outline-none font-mono"
                          value={Array.isArray(cadastro.redes_sociais.twitter) ? cadastro.redes_sociais.twitter.join(", ") : cadastro.redes_sociais.twitter || ""}
                          onChange={(e) => setCadastro({
                            ...cadastro,
                            redes_sociais: { 
                              ...cadastro.redes_sociais, 
                              twitter: e.target.value.split(",").map((s) => s.trim()).filter(Boolean),
                            },
                          })}
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-outline text-[9px]">Facebook (página)</label>
                        <input
                          type="text"
                          className="w-full bg-[#050505] border border-surface-border focus:border-primary p-1.5 text-on-surface focus:outline-none font-mono"
                          value={Array.isArray(cadastro.redes_sociais.facebook) ? cadastro.redes_sociais.facebook.join(", ") : cadastro.redes_sociais.facebook || ""}
                          onChange={(e) => setCadastro({
                            ...cadastro,
                            redes_sociais: { 
                              ...cadastro.redes_sociais, 
                              facebook: e.target.value.split(",").map((s) => s.trim()).filter(Boolean),
                            },
                          })}
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-outline text-[9px]">LinkedIn (perfil)</label>
                        <input
                          type="text"
                          className="w-full bg-[#050505] border border-surface-border focus:border-primary p-1.5 text-on-surface focus:outline-none font-mono"
                          value={Array.isArray(cadastro.redes_sociais.linkedin) ? cadastro.redes_sociais.linkedin.join(", ") : cadastro.redes_sociais.linkedin || ""}
                          onChange={(e) => setCadastro({
                            ...cadastro,
                            redes_sociais: { 
                              ...cadastro.redes_sociais, 
                              linkedin: e.target.value.split(",").map((s) => s.trim()).filter(Boolean),
                            },
                          })}
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-outline text-[9px]">WhatsApp (Canais/Números)</label>
                        <input
                          type="text"
                          className="w-full bg-[#050505] border border-surface-border focus:border-primary p-1.5 text-on-surface focus:outline-none font-mono"
                          placeholder="Ex: 5521999999999"
                          value={Array.isArray(cadastro.redes_sociais.whatsapp) ? cadastro.redes_sociais.whatsapp.join(", ") : cadastro.redes_sociais.whatsapp || ""}
                          onChange={(e) => setCadastro({
                            ...cadastro,
                            redes_sociais: { 
                              ...cadastro.redes_sociais, 
                              whatsapp: e.target.value.split(",").map((s) => s.trim()).filter(Boolean),
                            },
                          })}
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-outline text-[9px]">Telegram (Grupos/Canais)</label>
                        <input
                          type="text"
                          className="w-full bg-[#050505] border border-surface-border focus:border-primary p-1.5 text-on-surface focus:outline-none font-mono"
                          placeholder="Ex: t.me/canal"
                          value={Array.isArray(cadastro.redes_sociais.telegram) ? cadastro.redes_sociais.telegram.join(", ") : cadastro.redes_sociais.telegram || ""}
                          onChange={(e) => setCadastro({
                            ...cadastro,
                            redes_sociais: { 
                              ...cadastro.redes_sociais, 
                              telegram: e.target.value.split(",").map((s) => s.trim()).filter(Boolean),
                            },
                          })}
                        />
                      </div>
                      <div className="space-y-1 md:col-span-2">
                        <label className="text-outline text-[9px]">Website (URL completa)</label>
                        <input
                          type="text"
                          className="w-full bg-[#050505] border border-surface-border focus:border-primary p-1.5 text-on-surface focus:outline-none font-mono"
                          placeholder="https://..."
                          value={Array.isArray(cadastro.redes_sociais.website) ? cadastro.redes_sociais.website.join(", ") : cadastro.redes_sociais.website || ""}
                          onChange={(e) => setCadastro({
                            ...cadastro,
                            redes_sociais: { 
                              ...cadastro.redes_sociais, 
                              website: e.target.value.split(",").map((s) => s.trim()).filter(Boolean),
                            },
                          })}
                        />
                      </div>
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="flex items-center gap-2 border border-primary text-primary px-6 py-2 hover:bg-primary hover:text-background transition-all uppercase font-bold text-xs"
                    style={{ boxShadow: "0 0 10px rgba(88, 255, 58, 0.15)" }}
                  >
                    <Save className="w-4 h-4" />
                    <span>Salvar Alterações</span>
                  </button>
                </form>
              )}
            </div>
          </div>
        )}

        {/* Tab 2: Base Jurídica */}
        {activeTab === "compliance" && (
          <div className="space-y-6 max-w-5xl">
            <div className="border border-primary/20 bg-primary/5 p-4 flex gap-3 items-center">
              <FileText className="w-6 h-6 text-primary" />
              <div>
                <h3 className="text-primary font-bold text-xs uppercase tracking-wider">Base Jurídica Eleitoral Versionada</h3>
                <p className="text-[11px] text-outline leading-relaxed">
                  Repositório unificado das diretrizes do Tribunal Superior Eleitoral (TSE) e Políticas da Meta Ads para Temas Sociais, Eleições e Política. Estas regras servem como filtro tático e camada de conformidade para o Radar Eleitoral.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* TSE */}
              <div className="space-y-4">
                <div className="border-b border-primary/30 pb-2 flex items-center justify-between">
                  <h4 className="text-primary font-bold text-xs uppercase tracking-wider">Resoluções e Normas do TSE</h4>
                  <span className="bg-primary/10 text-primary text-[9px] px-2 py-0.5 border border-primary/20">NORMAS VIGENTES</span>
                </div>
                
                <div className="space-y-4">
                  {ALL_COMPLIANCE_RULES.filter(r => r.categoria === "tse").map((rule) => (
                    <div key={rule.id} className="border border-surface-border bg-surface p-3 space-y-2">
                      <p className="text-on-surface font-bold text-xs uppercase font-mono">{rule.titulo}</p>
                      <p className="text-[11px] text-on-surface-variant leading-relaxed">{rule.descricao}</p>
                      <div className="p-2.5 bg-[#050505] border border-surface-border/50 text-[10px]">
                        <span className="text-[9px] text-primary font-bold block mb-1">IMPACTO NA CAMPANHA</span>
                        <p className="text-outline leading-normal">{rule.impacto}</p>
                      </div>
                      <div className="space-y-1">
                        <span className="text-[9px] text-outline font-bold uppercase tracking-wider block font-mono">Restrições e Condicionantes:</span>
                        <ul className="list-disc pl-4 text-[10px] text-on-surface-variant/80 space-y-0.5">
                          {rule.restricoes.map((rest, i) => (
                            <li key={i}>{rest}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* META */}
              <div className="space-y-4">
                <div className="border-b border-primary/30 pb-2 flex items-center justify-between">
                  <h4 className="text-primary font-bold text-xs uppercase tracking-wider">Políticas e Regras do Meta Ads</h4>
                  <span className="bg-primary/10 text-primary text-[9px] px-2 py-0.5 border border-primary/20">META POLICIES</span>
                </div>

                <div className="space-y-4">
                  {ALL_COMPLIANCE_RULES.filter(r => r.categoria === "meta").map((rule) => (
                    <div key={rule.id} className="border border-surface-border bg-surface p-3 space-y-2">
                      <p className="text-on-surface font-bold text-xs uppercase font-mono">{rule.titulo}</p>
                      <p className="text-[11px] text-on-surface-variant leading-relaxed">{rule.descricao}</p>
                      <div className="p-2.5 bg-[#050505] border border-surface-border/50 text-[10px]">
                        <span className="text-[9px] text-primary font-bold block mb-1">IMPACTO NA CAMPANHA</span>
                        <p className="text-outline leading-normal">{rule.impacto}</p>
                      </div>
                      <div className="space-y-1">
                        <span className="text-[9px] text-outline font-bold uppercase tracking-wider block font-mono">Restrições e Condicionantes:</span>
                        <ul className="list-disc pl-4 text-[10px] text-on-surface-variant/80 space-y-0.5">
                          {rule.restricoes.map((rest, i) => (
                            <li key={i}>{rest}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tab 3: Sinal Verde */}
        {activeTab === "sinal_verde" && (
          <div className="space-y-6 max-w-5xl">
            <div className="border border-primary/20 bg-primary/5 p-4 flex gap-3 items-center">
              <ShieldAlert className="w-6 h-6 text-primary animate-pulse" />
              <div>
                <h3 className="text-primary font-bold text-xs uppercase tracking-wider">Painel Sinal Verde — Validação de Estratégias</h3>
                <p className="text-[11px] text-outline leading-relaxed">
                  Fila de liberação jurídica de estratégias geradas pelo motor IA de Mídia. Toda recomendação de impulsionamento e marketing digital deve ser auditada e aprovada pelo conselho jurídico de campanha antes de ser enviada para os operadores de tráfego.
                </p>
              </div>
            </div>

            {sinalVerdeItems.length === 0 ? (
              <div className="border border-surface-border p-12 text-center bg-surface-low font-mono space-y-2">
                <AlertCircle className="w-8 h-8 text-outline mx-auto" />
                <p className="text-on-surface-variant text-sm font-bold">FILA DE VALIDAÇÃO VAZIA</p>
                <p className="text-[11px] text-outline">Gere novos planos de mídia no módulo "Diretor de Mídia IA" para alimentar esta fila.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {sinalVerdeItems.map((item) => (
                  <div key={item.id} className={`border p-4 bg-surface space-y-4 transition-all ${
                    item.status === "PENDENTE" 
                      ? "border-primary/50 shadow-[0_0_10px_rgba(88,255,58,0.05)]" 
                      : item.status === "APROVADO"
                      ? "border-surface-border opacity-70"
                      : "border-critical/30 opacity-70 bg-critical/5"
                  }`}>
                    
                    {/* Item Header */}
                    <div className="flex justify-between items-start border-b border-surface-border/50 pb-2.5">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-data-sm text-primary font-mono font-bold">LOTE {item.id}</span>
                          <span className="text-outline text-[10px]">{item.timestamp}</span>
                        </div>
                        <h4 className="text-base font-bold text-on-surface uppercase mt-1">
                          Plano de Mídia para {item.cidade}/{item.estado} — {item.cargo}
                        </h4>
                      </div>
                      <div className="text-right">
                        <span className={`text-[10px] font-bold px-2 py-0.5 border ${
                          item.status === "PENDENTE" 
                            ? "text-primary border-primary bg-primary/5 animate-pulse" 
                            : item.status === "APROVADO"
                            ? "text-[#58FF3A] border-[#58FF3A] bg-[#58FF3A]/5"
                            : "text-critical border-critical bg-critical/5"
                        }`}>
                          {item.status === "PENDENTE" ? "⏳ AGUARDANDO REVISÃO" : item.status === "APROVADO" ? "✔ APROVADO & LIBERADO" : "✖ VETADO JURIDICAMENTE"}
                        </span>
                      </div>
                    </div>

                    {/* Meta/Budget & Summary */}
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4 bg-[#050505] p-3 border border-surface-border/50">
                      <div>
                        <span className="text-[9px] text-outline block">INVESTIMENTO PLANEJADO</span>
                        <span className="text-sm font-bold text-primary font-mono">R$ {item.orcamento.toLocaleString("pt-BR")}</span>
                      </div>
                      <div>
                        <span className="text-[9px] text-outline block">OBJETIVO TÁTICO</span>
                        <span className="text-sm font-bold text-on-surface uppercase">{item.objetivo}</span>
                      </div>
                      <div className="col-span-2">
                        <span className="text-[9px] text-outline block">CANAL / ORÇAMENTO</span>
                        <div className="flex gap-2 text-[10px] font-mono mt-0.5">
                          {Object.entries(item.planoCanais).map(([canal, pct]) => (
                            <span key={canal} className="bg-surface-high border border-surface-border px-1.5 py-0.5">
                              {canal.toUpperCase()}: {pct}%
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Resumo da Recomendação */}
                    <div className="space-y-1">
                      <span className="text-[9px] text-outline uppercase font-mono font-bold block">Resumo do Plano IA:</span>
                      <p className="text-[11px] text-on-surface leading-relaxed whitespace-pre-line bg-surface-low p-2 border border-surface-border/30">
                        {item.planoResumo}
                      </p>
                    </div>

                    {/* Compliance Layer */}
                    <div className="border border-surface-border bg-[#0E0E0E] p-3 space-y-2">
                      <div className="flex items-center justify-between border-b border-surface-border/30 pb-1.5">
                        <span className="text-[9px] text-primary font-bold tracking-widest uppercase">
                          Relatório de Conformidade IA
                        </span>
                        <div className="flex items-center gap-1.5 text-[10px]">
                          <span className="text-outline">RISCO ELEITORAL:</span>
                          <span className={`font-bold ${
                            item.compliance.risco === "ALTO" 
                              ? "text-critical" 
                              : item.compliance.risco === "MEDIO"
                              ? "text-warning"
                              : "text-primary"
                          }`}>
                            {item.compliance.risco}
                          </span>
                        </div>
                      </div>

                      {item.compliance.alertas.length > 0 ? (
                        <div className="space-y-1.5">
                          {item.compliance.alertas.map((alerta, i) => (
                            <div key={i} className="flex gap-2 text-[10px] text-warning items-start">
                              <span className="w-1.5 h-1.5 bg-warning mt-1 shrink-0" />
                              <span className="leading-relaxed">{alerta}</span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-[10px] text-primary">Nenhum alerta de desconformidade impeditiva localizado.</p>
                      )}

                      <p className="text-[10px] text-outline leading-relaxed border-t border-surface-border/20 pt-1.5">
                        <span className="font-bold">JUSTIFICATIVA:</span> {item.compliance.justificativa}
                      </p>
                    </div>

                    {/* Action buttons */}
                    {item.status === "PENDENTE" && (
                      <div className="flex gap-3 justify-end pt-2">
                        <button
                          onClick={() => handleSinalVerdeStatus(item.id, "REJEITADO")}
                          className="border border-critical text-critical px-4 py-2 hover:bg-critical hover:text-background font-bold text-xs uppercase transition-all"
                        >
                          Vetar Ação Jurídica
                        </button>
                        <button
                          onClick={() => handleSinalVerdeStatus(item.id, "APROVADO")}
                          className="border border-primary text-primary px-4 py-2 hover:bg-primary hover:text-background font-bold text-xs uppercase transition-all"
                        >
                          Liberar Sinal Verde (Aprovar)
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab 4: Edge Functions */}
        {activeTab === "edge_functions" && (
          <div className="space-y-6 max-w-5xl">
            <div className="border border-primary/20 bg-primary/5 p-4 flex gap-3 items-center">
              <Zap className="w-6 h-6 text-primary" />
              <div>
                <h3 className="text-primary font-bold text-xs uppercase tracking-wider">Edge Functions — Painel de Controle</h3>
                <p className="text-[11px] text-outline leading-relaxed">
                  Gerenciar e monitorar as {edgeFunctions.length} Edge Functions do Radar Eleitoral. Todas rodam em Deno no Supabase Edge Runtime.
                </p>
              </div>
            </div>

            <div className="border border-primary bg-primary/5 p-5 flex items-center justify-between gap-4">
              <div>
                <h4 className="text-primary font-bold text-sm uppercase tracking-wider">SINCRONIZAÇÃO OPERACIONAL</h4>
                <p className="text-[10px] text-outline mt-1">
                  Calcula scores territoriais e executa a varredura de notícias da campanha ativa.
                </p>
              </div>
              <button
                onClick={handleSyncRadar}
                disabled={syncingRadar || !campanha?.id}
                className="flex items-center gap-2 border border-primary bg-primary text-background px-5 py-2.5 hover:bg-primary-bright transition-all font-bold text-[10px] uppercase disabled:opacity-50"
              >
                {syncingRadar ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Activity className="w-4 h-4" />}
                {syncingRadar ? "SINCRONIZANDO..." : "SINCRONIZAR RADAR"}
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3">
              {edgeFunctions.map((fn) => (
                <div key={fn.name} className="border border-surface-border bg-surface p-4 flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 border border-primary/30 bg-primary/5 flex items-center justify-center">
                      <Server className="w-5 h-5 text-primary" />
                    </div>
                    <div>
                      <h4 className="text-on-surface font-bold text-sm font-mono">{fn.name}</h4>
                      <p className="text-[10px] text-outline mt-0.5">{fn.desc}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-[9px] bg-primary/10 text-primary border border-primary/20 px-2 py-0.5 font-bold uppercase">
                      {fn.status}
                    </span>
                    <button
                      onClick={() => handleInvokeEdgeFunction(fn.name)}
                      disabled={invokingFn === fn.name}
                      className="flex items-center gap-1.5 border border-primary text-primary px-3 py-1.5 hover:bg-primary hover:text-background transition-all font-bold text-[10px] uppercase disabled:opacity-50"
                    >
                      {invokingFn === fn.name ? (
                        <RefreshCw className="w-3 h-3 animate-spin" />
                      ) : (
                        <Play className="w-3 h-3" />
                      )}
                      PING
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Invoke Results */}
            {Object.keys(invokeResult).length > 0 && (
              <div className="border border-surface-border p-4 bg-[#050505] space-y-2">
                <h4 className="text-[9px] text-primary font-bold tracking-widest uppercase">LOG DE RESPOSTAS</h4>
                {Object.entries(invokeResult).map(([fn, result]) => (
                  <div key={fn} className={`text-[10px] font-mono p-2 border ${result.error ? "border-critical/30 text-critical" : "border-primary/20 text-primary"}`}>
                    <span className="font-bold">{fn}</span>: {result.error ? `ERRO: ${result.error}` : "OK"} — {result.timestamp}
                  </div>
                ))}
              </div>
            )}

            <div className="border border-surface-border p-4 bg-surface-low space-y-2">
              <h4 className="text-[9px] text-outline font-bold uppercase">PADRÃO DE EXECUÇÃO</h4>
              <p className="text-[10px] text-on-surface-variant leading-relaxed font-mono">
                Frontend (anon key) → Edge Function → Auth check → RLS → UF_LOCK → Gemini → Audit log → Response
              </p>
              <p className="text-[10px] text-outline leading-relaxed">
                Deploy: <span className="text-primary font-mono">npx supabase functions deploy [nome]</span> · Secrets: <span className="text-primary font-mono">npx supabase secrets set GEMINI_API_KEY=&lt;key&gt;</span>
              </p>
            </div>
          </div>
        )}

        {/* Tab 5: Sistema */}
        {activeTab === "sistema" && (
          <div className="space-y-6 max-w-5xl">
            <div className="border border-primary/20 bg-primary/5 p-4 flex gap-3 items-center">
              <Activity className="w-6 h-6 text-primary" />
              <div>
                <h3 className="text-primary font-bold text-xs uppercase tracking-wider">Monitoramento do Sistema</h3>
                <p className="text-[11px] text-outline leading-relaxed">
                  Telemetria, audit logs e métricas operacionais do backend.
                </p>
              </div>
            </div>

            {/* Stats Grid */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {[
                { label: "CAMPANHAS", value: systemStats.campanhas, icon: Hash },
                { label: "NARRATIVAS", value: systemStats.narrativas, icon: FileText },
                { label: "AUDIT LOGS", value: systemStats.audits, icon: Eye },
                { label: "EDGE FNS", value: edgeFunctions.length, icon: Zap },
              ].map((stat) => (
                <div key={stat.label} className="border border-surface-border bg-surface p-4 flex flex-col gap-1">
                  <div className="flex items-center gap-2">
                    <stat.icon className="w-4 h-4 text-primary" />
                    <span className="text-[9px] text-outline font-bold uppercase">{stat.label}</span>
                  </div>
                  <span className="text-2xl font-bold text-on-surface font-mono">{stat.value}</span>
                </div>
              ))}
            </div>

            {/* Audit Logs */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-primary font-bold text-xs uppercase tracking-wider">Audit Logs (Últimas 50 Ações)</h4>
                <button
                  onClick={fetchAuditLogs}
                  className="flex items-center gap-1 border border-surface-border text-outline px-2 py-1 hover:text-primary text-[10px] uppercase"
                >
                  <RefreshCw className="w-3 h-3" /> Atualizar
                </button>
              </div>

              {loadingAudit ? (
                <div className="flex items-center justify-center py-8 text-outline">
                  <RefreshCw className="w-5 h-5 animate-spin mr-2" /> Carregando logs...
                </div>
              ) : auditLogs.length === 0 ? (
                <div className="border border-surface-border p-8 text-center text-outline text-[11px]">
                  Nenhum log de auditoria encontrado.
                </div>
              ) : (
                <div className="border border-surface-border bg-[#050505] max-h-[400px] overflow-y-auto">
                  <table className="w-full text-[10px] font-mono">
                    <thead className="sticky top-0 bg-[#0E0E0E]">
                      <tr className="text-left text-outline uppercase">
                        <th className="p-2 border-b border-surface-border">Ação</th>
                        <th className="p-2 border-b border-surface-border">Tabela</th>
                        <th className="p-2 border-b border-surface-border">User ID</th>
                        <th className="p-2 border-b border-surface-border">Data</th>
                      </tr>
                    </thead>
                    <tbody>
                      {auditLogs.map((log: any, i: number) => (
                        <tr key={log.id ?? i} className="border-b border-surface-border/30 hover:bg-surface-high/30">
                          <td className="p-2 text-primary font-bold">{log.acao}</td>
                          <td className="p-2 text-on-surface-variant">{log.tabela ?? "-"}</td>
                          <td className="p-2 text-on-surface-variant truncate max-w-[120px]">{log.user_id?.substring(0, 8) ?? "-"}...</td>
                          <td className="p-2 text-outline">{log.created_at ? new Date(log.created_at).toLocaleString("pt-BR") : "-"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Supabase Info */}
            <div className="border border-surface-border p-4 bg-surface-low space-y-2">
              <h4 className="text-[9px] text-outline font-bold uppercase">INFRAESTRUTURA</h4>
              <div className="grid grid-cols-2 gap-4 text-[10px] font-mono">
                <div>
                  <span className="text-outline block">PROJETO SUPABASE</span>
                  <span className="text-on-surface">oshiovjmopuyrxzborli</span>
                </div>
                <div>
                  <span className="text-outline block">REGIÃO</span>
                  <span className="text-on-surface">sa-east-1 (São Paulo)</span>
                </div>
                <div>
                  <span className="text-outline block">DOMÍNIO</span>
                  <span className="text-primary">radareleitoral.ia.br</span>
                </div>
                <div>
                  <span className="text-outline block">HOSTING</span>
                  <span className="text-on-surface">Vercel (TanStack Start)</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tab 6: Usuários & Roles */}
        {activeTab === "usuarios" && (
          <div className="space-y-6 max-w-5xl">
            <div className="border border-primary/20 bg-primary/5 p-4 flex gap-3 items-center">
              <Users className="w-6 h-6 text-primary" />
              <div>
                <h3 className="text-primary font-bold text-xs uppercase tracking-wider">Gestão de Usuários & Permissões</h3>
                <p className="text-[11px] text-outline leading-relaxed">
                  Membros das campanhas, roles atribuídos e controle de acesso via RLS.
                </p>
              </div>
            </div>

            {/* Roles Reference */}
            <div className="border border-surface-border p-4 bg-surface-low space-y-3">
              <h4 className="text-[9px] text-primary font-bold uppercase tracking-widest">ROLES DO SISTEMA (8 NÍVEIS)</h4>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                {[
                  { role: "admin", desc: "Acesso total", color: "text-critical" },
                  { role: "estrategista", desc: "Leitura + IA + edição", color: "text-primary" },
                  { role: "analista", desc: "Leitura + relatórios", color: "text-primary" },
                  { role: "juridico", desc: "Compliance + aprovação", color: "text-warning" },
                  { role: "coordenador", desc: "Gestão territorial", color: "text-primary" },
                  { role: "social_media", desc: "Conteúdo + narrativas", color: "text-primary" },
                  { role: "candidato", desc: "Visualização própria", color: "text-outline" },
                  { role: "viewer", desc: "Apenas leitura", color: "text-outline" },
                ].map((r) => (
                  <div key={r.role} className="border border-surface-border bg-[#050505] p-2.5">
                    <span className={`font-bold text-[11px] font-mono uppercase ${r.color}`}>{r.role}</span>
                    <p className="text-[9px] text-outline mt-0.5">{r.desc}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Memberships List */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-primary font-bold text-xs uppercase tracking-wider">Membros Registrados</h4>
                <button
                  onClick={fetchMemberships}
                  className="flex items-center gap-1 border border-surface-border text-outline px-2 py-1 hover:text-primary text-[10px] uppercase"
                >
                  <RefreshCw className="w-3 h-3" /> Atualizar
                </button>
              </div>

              {loadingUsers ? (
                <div className="flex items-center justify-center py-8 text-outline">
                  <RefreshCw className="w-5 h-5 animate-spin mr-2" /> Carregando membros...
                </div>
              ) : memberships.length === 0 ? (
                <div className="border border-surface-border p-8 text-center space-y-2">
                  <UserX className="w-8 h-8 text-outline mx-auto" />
                  <p className="text-on-surface-variant text-sm font-bold">NENHUM MEMBRO ENCONTRADO</p>
                  <p className="text-[11px] text-outline">A tabela <span className="font-mono text-primary">campanha_membros</span> ainda não possui registros. Membros são criados via onboarding ou convite.</p>
                </div>
              ) : (
                <div className="border border-surface-border bg-[#050505] max-h-[400px] overflow-y-auto">
                  <table className="w-full text-[10px] font-mono">
                    <thead className="sticky top-0 bg-[#0E0E0E]">
                      <tr className="text-left text-outline uppercase">
                        <th className="p-2 border-b border-surface-border">User ID</th>
                        <th className="p-2 border-b border-surface-border">Campanha</th>
                        <th className="p-2 border-b border-surface-border">Role</th>
                        <th className="p-2 border-b border-surface-border">Desde</th>
                      </tr>
                    </thead>
                    <tbody>
                      {memberships.map((m: any, i: number) => (
                        <tr key={m.id ?? i} className="border-b border-surface-border/30 hover:bg-surface-high/30">
                          <td className="p-2 text-on-surface-variant truncate max-w-[100px]">{m.user_id?.substring(0, 8)}...</td>
                          <td className="p-2 text-on-surface">{m.campanhas?.nome_candidato ?? m.campanha_id?.substring(0, 8)}</td>
                          <td className="p-2">
                            <span className="text-primary font-bold uppercase">{m.role}</span>
                          </td>
                          <td className="p-2 text-outline">{m.created_at ? new Date(m.created_at).toLocaleDateString("pt-BR") : "-"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* RLS Info */}
            <div className="border border-surface-border p-4 bg-surface-low space-y-2">
              <h4 className="text-[9px] text-outline font-bold uppercase">MECANISMO DE CONTROLE DE ACESSO</h4>
              <p className="text-[10px] text-on-surface-variant leading-relaxed font-mono">
                3 camadas: Frontend filter → RLS (user_has_campaign_access) → Edge Function product check
              </p>
              <p className="text-[10px] text-outline">
                Funções: <span className="text-primary font-mono">user_has_campaign_access()</span>, <span className="text-primary font-mono">user_campaign_role()</span>, <span className="text-primary font-mono">user_has_radar_access()</span>
              </p>
            </div>
          </div>
        )}

        {/* Tab 7: Produtos */}
        {activeTab === "produtos" && (
          <div className="space-y-6 max-w-5xl">
            <div className="border border-primary/20 bg-primary/5 p-4 flex gap-3 items-center">
              <Package className="w-6 h-6 text-primary" />
              <div>
                <h3 className="text-primary font-bold text-xs uppercase tracking-wider">Gestão Multi-Produto</h3>
                <p className="text-[11px] text-outline leading-relaxed">
                  Isolamento e separação entre Radar Eleitoral e Sinal Verde no mesmo backend Supabase.
                </p>
              </div>
            </div>

            {/* Product Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Radar Eleitoral */}
              <div className="border border-primary bg-primary/5 p-5 space-y-4" style={{ boxShadow: "0 0 15px rgba(88, 255, 58, 0.08)" }}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Globe className="w-6 h-6 text-primary" />
                    <div>
                      <h4 className="text-primary font-bold text-sm uppercase">Radar Eleitoral</h4>
                      <p className="text-[9px] text-outline">Geointeligência Eleitoral</p>
                    </div>
                  </div>
                  <span className="text-[10px] bg-primary/20 text-primary border border-primary/40 px-2 py-0.5 font-bold uppercase animate-pulse">
                    ATIVO
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-[#050505] border border-surface-border p-3">
                    <span className="text-[9px] text-outline block">CAMPANHAS</span>
                    <span className="text-xl font-bold text-primary font-mono">{productStats.radar}</span>
                  </div>
                  <div className="bg-[#050505] border border-surface-border p-3">
                    <span className="text-[9px] text-outline block">EDGE FUNCTIONS</span>
                    <span className="text-xl font-bold text-on-surface font-mono">7</span>
                  </div>
                </div>
                <div className="text-[10px] text-outline space-y-1">
                  <p><span className="text-primary font-bold">Domínio:</span> radareleitoral.ia.br</p>
                  <p><span className="text-primary font-bold">Filtro:</span> campanhas.product = 'radar_eleitoral'</p>
                  <p><span className="text-primary font-bold">Stack:</span> TanStack Start + Leaflet + Gemini</p>
                </div>
              </div>

              {/* Sinal Verde */}
              <div className="border border-surface-border bg-surface p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Shield className="w-6 h-6 text-outline" />
                    <div>
                      <h4 className="text-on-surface font-bold text-sm uppercase">Sinal Verde</h4>
                      <p className="text-[9px] text-outline">Compliance Eleitoral por IA</p>
                    </div>
                  </div>
                  <span className="text-[10px] bg-surface-subtle text-outline border border-surface-border px-2 py-0.5 font-bold uppercase">
                    INTEGRADO
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-[#050505] border border-surface-border p-3">
                    <span className="text-[9px] text-outline block">CAMPANHAS</span>
                    <span className="text-xl font-bold text-on-surface font-mono">{productStats.sinal_verde}</span>
                  </div>
                  <div className="bg-[#050505] border border-surface-border p-3">
                    <span className="text-[9px] text-outline block">CANAL</span>
                    <span className="text-xs font-bold text-on-surface font-mono">compliance_reviews</span>
                  </div>
                </div>
                <div className="text-[10px] text-outline space-y-1">
                  <p><span className="text-on-surface font-bold">Filtro:</span> campanhas.product = 'sinal_verde'</p>
                  <p><span className="text-on-surface font-bold">Integração:</span> Radar → compliance_reviews → Sinal Verde</p>
                  <p><span className="text-on-surface font-bold">Status:</span> Módulo operacional, não é foco deste projeto</p>
                </div>
              </div>
            </div>

            {/* Separation Architecture */}
            <div className="border border-surface-border p-4 bg-[#050505] space-y-3">
              <h4 className="text-[9px] text-primary font-bold tracking-widest uppercase">ARQUITETURA DE SEPARAÇÃO</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[10px] font-mono">
                {[
                  { camada: "TABELA", mecanismo: "campanhas.product = 'radar_eleitoral' | 'sinal_verde'" },
                  { camada: "FRONTEND", mecanismo: "Toda query inclui .eq('product', 'radar_eleitoral')" },
                  { camada: "RLS", mecanismo: "user_has_campaign_access() valida membership" },
                  { camada: "EDGE FN", mecanismo: "Validam campo product antes de processar" },
                  { camada: "VIEWS", mecanismo: "v_campanhas_radar / v_campanhas_sinal_verde" },
                  { camada: "CROSS-PRODUCT", mecanismo: "Apenas via compliance_reviews (único canal)" },
                ].map((row) => (
                  <div key={row.camada} className="border border-surface-border/30 p-2.5">
                    <span className="text-primary font-bold block">{row.camada}</span>
                    <span className="text-outline">{row.mecanismo}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Total */}
            <div className="border border-surface-border p-4 bg-surface-low flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Database className="w-5 h-5 text-primary" />
                <span className="text-on-surface font-bold text-sm">TOTAL DE CAMPANHAS NO SUPABASE</span>
              </div>
              <span className="text-2xl font-bold text-primary font-mono">{productStats.total}</span>
            </div>
          </div>
        )}
      </div>

      {/* Footer telemetria */}
      <footer className="h-8 border-t border-surface-border bg-[#0E0E0E] flex items-center px-4 justify-between font-mono text-[9px] text-outline shrink-0">
        <div className="flex gap-6 items-center">
          <div className="flex gap-1.5 items-center">
            <span className="w-2 h-2 bg-primary rounded-full animate-pulse" />
            <span className="uppercase">ADMIN MULTI-PRODUTO</span>
          </div>
          <div className="uppercase">RADAR + SINAL VERDE // SUPABASE sa-east-1</div>
        </div>
        <div className="text-primary tracking-widest uppercase font-bold">
          COMANDO TÁTICO
        </div>
      </footer>
    </div>
  );
}

export const Route = createFileRoute("/config/")({
  component: CadastroMestrePage,
});
