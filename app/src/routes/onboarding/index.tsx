import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import {
  UserPlus,
  ArrowRight,
  ArrowLeft,
  Check,
  User,
  MapPin,
  Target,
  Megaphone,
  Shield,
  Sparkles,
  Upload,
  Globe,
  Instagram,
} from "lucide-react";
import { supabase } from "~/lib/supabase";
import { invokeEdgeFunction } from "~/lib/edgeHelpers";

interface SocialProfile {
  url: string;
  tipo: string;
  principal: boolean;
}

interface OnboardingData {
  // Step 1 — Dados do Candidato
  nome: string;
  cargo: string;
  partido: string;
  numero: string;
  estado: string;
  cidadeBase: string;
  regiaoAtuacao: string;
  cnpj: string;
  instagram: SocialProfile[];
  facebook: SocialProfile[];
  tiktok: SocialProfile[];
  youtube: SocialProfile[];
  twitter: SocialProfile[];
  site: SocialProfile[];
  // Step 2 — Dados Estratégicos
  bandeiras: string;
  temasDefender: string;
  temasEvitar: string;
  publicoPrioritario: string;
  territoriosPrioritarios: string;
  adversarios: string;
  objetivoCampanha: string;
  tomComunicacao: string;
}

const INITIAL_DATA: OnboardingData = {
  nome: "",
  cargo: "Deputado Federal",
  partido: "",
  numero: "",
  estado: "",
  cidadeBase: "",
  regiaoAtuacao: "",
  cnpj: "",
  instagram: [{ url: "", tipo: "Pessoal", principal: true }],
  facebook: [{ url: "", tipo: "Pessoal", principal: true }],
  tiktok: [{ url: "", tipo: "Pessoal", principal: true }],
  youtube: [{ url: "", tipo: "Pessoal", principal: true }],
  twitter: [{ url: "", tipo: "Pessoal", principal: true }],
  site: [{ url: "", tipo: "Pessoal", principal: true }],
  bandeiras: "",
  temasDefender: "",
  temasEvitar: "",
  publicoPrioritario: "",
  territoriosPrioritarios: "",
  adversarios: "",
  objetivoCampanha: "",
  tomComunicacao: "Empático e propositivo",
};

const CARGOS = [
  "Deputado Federal",
  "Deputado Estadual",
  "Senador",
  "Governador",
  "Prefeito",
  "Vereador",
];

const ESTADOS = [
  "AC","AL","AP","AM","BA","CE","DF","ES","GO","MA","MT","MS","MG","PA",
  "PB","PR","PE","PI","RJ","RN","RS","RO","RR","SC","SP","SE","TO"
];

const TONS = [
  "Empático e propositivo",
  "Firme e direto",
  "Técnico e analítico",
  "Popular e acessível",
  "Inspirador e visionário",
  "Combativo e enfrentador",
];

function OnboardingPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [data, setData] = useState<OnboardingData>(() => {
    const draft = localStorage.getItem("onboardingDraft");
    if (draft) {
      try {
        return JSON.parse(draft);
      } catch (e) {
        console.error("Erro ao ler rascunho do onboarding", e);
      }
    }
    return INITIAL_DATA;
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    localStorage.setItem("onboardingDraft", JSON.stringify(data));
  }, [data]);

  const update = (field: keyof OnboardingData, value: any) => {
    setData((prev) => ({ ...prev, [field]: value }));
  };

  const canAdvanceStep1 = data.nome.trim() && data.partido.trim() && data.estado.trim();
  const canAdvanceStep2 = data.bandeiras.trim() || data.temasDefender.trim();

  // Tenta obter um access_token válido: usa a sessão em cache; se ausente/expirada,
  // força um refresh explícito antes de desistir. O rascunho (localStorage) nunca é
  // tocado aqui, então mesmo se isso falhar o usuário não perde o que digitou.
  const getFreshAccessToken = async (): Promise<string> => {
    const { data: { session } } = await supabase.auth.getSession();
    if (session?.access_token) return session.access_token;

    const { data: refreshed, error: refreshError } = await supabase.auth.refreshSession();
    if (refreshError || !refreshed.session) {
      throw new Error(
        "Sessão expirada. Faça login novamente — seu rascunho está salvo, nada foi perdido."
      );
    }
    return refreshed.session.access_token;
  };

  const invokeCriarCampanha = (token: string) =>
    invokeEdgeFunction("criar-campanha", {
      body: {
        profile: {
          nome: data.nome,
          cargo: data.cargo,
          estado: data.estado,
          partido: data.partido,
          numero: data.numero,
          cidadeBase: data.cidadeBase,
          url_foto: "",
          redes_sociais: {
            instagram: data.instagram.filter((p) => p.url.trim()),
            facebook: data.facebook.filter((p) => p.url.trim()),
            tiktok: data.tiktok.filter((p) => p.url.trim()),
            youtube: data.youtube.filter((p) => p.url.trim()),
            twitter: data.twitter.filter((p) => p.url.trim()),
            site: data.site.filter((p) => p.url.trim()),
          },
        },
        strategy: {
          bandeiras: data.bandeiras,
          temasDefender: data.temasDefender,
          temasEvitar: data.temasEvitar,
          publicoPrioritario: data.publicoPrioritario,
          territoriosPrioritarios: data.territoriosPrioritarios,
          adversarios: data.adversarios,
          objetivoCampanha: data.objetivoCampanha,
          tomComunicacao: data.tomComunicacao,
        },
      },
      headers: { Authorization: `Bearer ${token}` },
    });

  const isAuthError = (createError: any, createData: any) => {
    const status = createError?.context?.status;
    const msg = String(createData?.error ?? createError?.message ?? "").toLowerCase();
    return status === 401 || msg.includes("sess") || msg.includes("jwt") || msg.includes("token");
  };

  const handleFinish = async () => {
    setSaving(true);
    setError(null);

    try {
      let accessToken = await getFreshAccessToken();
      let { data: createData, error: createError } = await invokeCriarCampanha(accessToken);

      // Race condition rara: o token estava válido na checagem acima mas expirou
      // nos milissegundos até a chamada de fato chegar na edge function. Um único
      // retry com refresh forçado cobre esse caso sem mascarar erros de verdade.
      if ((createError || createData?.error) && isAuthError(createError, createData)) {
        const { data: refreshed, error: refreshError } = await supabase.auth.refreshSession();
        if (!refreshError && refreshed.session) {
          accessToken = refreshed.session.access_token;
          ({ data: createData, error: createError } = await invokeCriarCampanha(accessToken));
        }
      }

      if (createError || createData?.error) throw new Error(createData?.error || "Falha ao criar campanha");

      // Limpa caches e rascunho
      localStorage.removeItem("radar_candidato_dna");
      localStorage.removeItem("radar_cadastro_mestre");
      localStorage.removeItem("onboardingDraft");

      // Redireciona para War Room
      void navigate({ to: "/warroom/" });
    } catch (err: any) {
      console.error(err);
      setError(`Erro ao criar campanha: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    "w-full bg-[#050505] border border-surface-border p-2.5 text-on-surface font-mono outline-none focus:border-primary text-xs transition-colors";
  const labelClass = "text-[10px] text-outline uppercase font-bold tracking-wider block mb-1";

  return (
    <div className="flex flex-col items-center justify-center min-h-[calc(100vh-6rem)] py-8">
      {/* Progress Bar */}
      <div className="w-full max-w-3xl mb-8">
        <div className="flex items-center justify-between mb-4">
          {[1, 2, 3].map((s) => (
            <div key={s} className="flex items-center gap-2">
              <div
                className={`w-10 h-10 flex items-center justify-center border-2 font-mono font-bold text-sm transition-all ${
                  step >= s
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-surface-border text-outline"
                } ${step === s ? "shadow-[0_0_12px_rgba(88,255,58,0.3)]" : ""}`}
              >
                {step > s ? <Check className="w-5 h-5" /> : s}
              </div>
              <span
                className={`text-[10px] font-mono font-bold uppercase tracking-wider hidden md:inline ${
                  step >= s ? "text-primary" : "text-outline"
                }`}
              >
                {s === 1 ? "Dados do Candidato" : s === 2 ? "Estratégia" : "Confirmação"}
              </span>
              {s < 3 && (
                <div
                  className={`h-[2px] w-16 md:w-32 ${
                    step > s ? "bg-primary" : "bg-surface-border"
                  }`}
                />
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Card Principal */}
      <div
        className="w-full max-w-3xl bg-[#0E0E0E] border border-surface-border"
        style={{ boxShadow: "0 0 20px rgba(88, 255, 58, 0.08)" }}
      >
        {/* Header */}
        <div className="p-5 border-b border-surface-border flex items-center justify-between">
          <div className="flex items-center gap-3">
            <UserPlus className="w-5 h-5 text-primary" />
            <div>
              <h1 className="text-headline-md text-primary uppercase tracking-tight">
                Onboarding da Campanha
              </h1>
              <p className="text-[10px] text-outline font-mono uppercase tracking-wider mt-0.5">
                {step === 1
                  ? "PASSO 1/3 — DADOS DO CANDIDATO"
                  : step === 2
                  ? "PASSO 2/3 — DADOS ESTRATÉGICOS"
                  : "PASSO 3/3 — CONFIRMAÇÃO E LANÇAMENTO"}
              </p>
            </div>
          </div>
          <Sparkles className="w-5 h-5 text-primary animate-pulse" />
        </div>

        {/* Content */}
        <div className="p-6 font-mono text-xs">
          {/* ── STEP 1: Dados do Candidato ── */}
          {step === 1 && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className={labelClass}>Nome do Candidato *</label>
                  <input
                    type="text"
                    className={inputClass}
                    value={data.nome}
                    onChange={(e) => update("nome", e.target.value)}
                    placeholder="Nome completo ou nome de urna"
                  />
                </div>
                <div>
                  <label className={labelClass}>Cargo Pretendido *</label>
                  <select
                    className={inputClass}
                    value={data.cargo}
                    onChange={(e) => update("cargo", e.target.value)}
                  >
                    {CARGOS.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className={labelClass}>Partido *</label>
                  <input
                    type="text"
                    className={inputClass}
                    value={data.partido}
                    onChange={(e) => update("partido", e.target.value)}
                    placeholder="Ex: SOLIDARIEDADE"
                  />
                </div>
                <div>
                  <label className={labelClass}>Número</label>
                  <input
                    type="text"
                    className={inputClass}
                    value={data.numero}
                    onChange={(e) => update("numero", e.target.value)}
                    placeholder="Ex: 7700"
                  />
                </div>
                <div>
                  <label className={labelClass}>Estado *</label>
                  <select
                    className={inputClass}
                    value={data.estado}
                    onChange={(e) => update("estado", e.target.value)}
                  >
                    <option value="">Selecione...</option>
                    {ESTADOS.map((uf) => (
                      <option key={uf} value={uf}>{uf}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className={labelClass}>Cidade-base</label>
                  <input
                    type="text"
                    className={inputClass}
                    value={data.cidadeBase}
                    onChange={(e) => update("cidadeBase", e.target.value)}
                    placeholder="Ex: Indaiatuba"
                  />
                </div>
                <div>
                  <label className={labelClass}>Região de Atuação</label>
                  <input
                    type="text"
                    className={inputClass}
                    value={data.regiaoAtuacao}
                    onChange={(e) => update("regiaoAtuacao", e.target.value)}
                    placeholder="Ex: Interior de SP"
                  />
                </div>
              </div>

              <div>
                <label className={labelClass}>CNPJ da Campanha</label>
                <input
                  type="text"
                  className={inputClass}
                  value={data.cnpj}
                  onChange={(e) => update("cnpj", e.target.value)}
                  placeholder="XX.XXX.XXX/XXXX-XX (quando houver)"
                />
              </div>

              {/* Redes Sociais */}
              <div className="border-t border-surface-border pt-4">
                <div className="mb-4">
                  <div className="flex items-center gap-2">
                    <Globe className="w-4 h-4 text-primary" />
                    <span className="text-[10px] text-primary font-bold uppercase tracking-wider">
                      Canais Digitais e Presença Online
                    </span>
                  </div>
                  <p className="text-[10px] text-outline mt-1 uppercase">
                    Cadastre os perfis oficiais, secundários e canais digitais relacionados à campanha. Você pode cadastrar mais de um perfil por plataforma.
                  </p>
                  <p className="text-[10px] text-outline mt-0.5 uppercase">
                    Marque como principal o perfil mais importante de cada rede. O Radar usará essa informação para organizar a análise digital da campanha.
                  </p>
                </div>

                <div className="space-y-4">
                  {[
                    { key: "instagram" as const, label: "Instagram", placeholder: "@candidato" },
                    { key: "facebook" as const, label: "Facebook", placeholder: "facebook.com/candidato" },
                    { key: "tiktok" as const, label: "TikTok", placeholder: "@candidato" },
                    { key: "youtube" as const, label: "YouTube", placeholder: "youtube.com/@candidato" },
                    { key: "twitter" as const, label: "Twitter/X", placeholder: "@candidato" },
                    { key: "site" as const, label: "Site", placeholder: "www.candidato.com.br" },
                  ].map((platform) => {
                    const list = data[platform.key] || [];
                    return (
                      <div key={platform.key} className="border border-surface-border p-4 bg-[#080808]">
                        <div className="flex items-center justify-between mb-3 border-b border-surface-border/50 pb-2">
                          <span className="text-[11px] text-primary font-bold uppercase tracking-wider">
                            {platform.label}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              const newList = [...list, { url: "", tipo: "Outro", principal: list.length === 0 }];
                              update(platform.key, newList);
                            }}
                            className="text-[10px] text-primary hover:text-primary-bright uppercase font-bold tracking-wider font-mono bg-transparent border-0 cursor-pointer"
                          >
                            + Adicionar outro {platform.label}
                          </button>
                        </div>
                        
                        <div className="space-y-3">
                          {list.map((profile, index) => (
                            <div key={index} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end bg-[#0B0B0B] p-3 border border-surface-border/30">
                              <div className="md:col-span-5">
                                <label className={labelClass}>Perfil / URL</label>
                                <input
                                  type="text"
                                  className={inputClass}
                                  value={profile.url}
                                  onChange={(e) => {
                                    const newList = [...list];
                                    newList[index] = { ...newList[index], url: e.target.value };
                                    update(platform.key, newList);
                                  }}
                                  placeholder={platform.placeholder}
                                />
                              </div>
                              <div className="md:col-span-3">
                                <label className={labelClass}>Tipo do Perfil</label>
                                <select
                                  className={inputClass}
                                  value={profile.tipo}
                                  onChange={(e) => {
                                    const newList = [...list];
                                    newList[index] = { ...newList[index], tipo: e.target.value };
                                    update(platform.key, newList);
                                  }}
                                >
                                  <option value="Pessoal">Pessoal</option>
                                  <option value="Mandato">Mandato</option>
                                  <option value="Pré-campanha">Pré-campanha</option>
                                  <option value="Campanha oficial">Campanha oficial</option>
                                  <option value="Comitê">Comitê</option>
                                  <option value="Partido">Partido</option>
                                  <option value="Apoiadores">Apoiadores</option>
                                  <option value="Outro">Outro</option>
                                </select>
                              </div>
                              <div className="md:col-span-3 flex items-center gap-2 pb-2.5">
                                <input
                                  type="checkbox"
                                  id={`principal-${platform.key}-${index}`}
                                  checked={profile.principal}
                                  onChange={() => {
                                    const newList = list.map((p, idx) => ({
                                      ...p,
                                      principal: idx === index,
                                    }));
                                    update(platform.key, newList);
                                  }}
                                  className="accent-primary"
                                />
                                <label
                                  htmlFor={`principal-${platform.key}-${index}`}
                                  className="text-[10px] text-outline uppercase font-bold tracking-wider cursor-pointer select-none"
                                >
                                  Principal
                                </label>
                              </div>
                              <div className="md:col-span-1 flex justify-end pb-1.5">
                                <button
                                  type="button"
                                  disabled={list.length <= 1}
                                  onClick={() => {
                                    const newList = list.filter((_, idx) => idx !== index);
                                    if (profile.principal && newList.length > 0) {
                                      newList[0].principal = true;
                                    }
                                    update(platform.key, newList);
                                  }}
                                  className="text-critical hover:text-red-400 font-bold uppercase tracking-wider text-[10px] bg-transparent border-0 cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                                >
                                  Remover
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* ── STEP 2: Dados Estratégicos ── */}
          {step === 2 && (
            <div className="space-y-5">
              <div>
                <label className={labelClass}>Principais Bandeiras *</label>
                <textarea
                  rows={3}
                  className={`${inputClass} resize-none`}
                  value={data.bandeiras}
                  onChange={(e) => update("bandeiras", e.target.value)}
                  placeholder="Quais são as principais bandeiras da campanha? Ex: Saúde pública, Educação, Segurança..."
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className={labelClass}>Temas que Deseja Defender</label>
                  <textarea
                    rows={3}
                    className={`${inputClass} resize-none`}
                    value={data.temasDefender}
                    onChange={(e) => update("temasDefender", e.target.value)}
                    placeholder="Separe por vírgula: Saúde Mental, Família, Educação..."
                  />
                </div>
                <div>
                  <label className={labelClass}>Temas que Deseja Evitar</label>
                  <textarea
                    rows={3}
                    className={`${inputClass} resize-none`}
                    value={data.temasEvitar}
                    onChange={(e) => update("temasEvitar", e.target.value)}
                    placeholder="Temas sensíveis ou que podem gerar rejeição..."
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className={labelClass}>Público Prioritário</label>
                  <textarea
                    rows={2}
                    className={`${inputClass} resize-none`}
                    value={data.publicoPrioritario}
                    onChange={(e) => update("publicoPrioritario", e.target.value)}
                    placeholder="Ex: Mães 30-45, profissionais liberais, jovens universitários..."
                  />
                </div>
                <div>
                  <label className={labelClass}>Territórios Prioritários</label>
                  <textarea
                    rows={2}
                    className={`${inputClass} resize-none`}
                    value={data.territoriosPrioritarios}
                    onChange={(e) => update("territoriosPrioritarios", e.target.value)}
                    placeholder="Ex: Indaiatuba, Campinas, São Paulo Zona Leste..."
                  />
                </div>
              </div>

              <div>
                <label className={labelClass}>Principais Adversários</label>
                <textarea
                  rows={2}
                  className={`${inputClass} resize-none`}
                  value={data.adversarios}
                  onChange={(e) => update("adversarios", e.target.value)}
                  placeholder="Nomes e partidos dos adversários conhecidos..."
                />
              </div>

              <div>
                <label className={labelClass}>Objetivo da Campanha</label>
                <textarea
                  rows={2}
                  className={`${inputClass} resize-none`}
                  value={data.objetivoCampanha}
                  onChange={(e) => update("objetivoCampanha", e.target.value)}
                  placeholder="Qual é o principal objetivo desta campanha? Ex: Eleger o candidato com foco em..."
                />
              </div>

              <div>
                <label className={labelClass}>Tom de Comunicação Desejado</label>
                <select
                  className={inputClass}
                  value={data.tomComunicacao}
                  onChange={(e) => update("tomComunicacao", e.target.value)}
                >
                  {TONS.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {/* ── STEP 3: Confirmação ── */}
          {step === 3 && (
            <div className="space-y-6">
              <div className="bg-primary/5 border border-primary/20 p-4">
                <div className="flex items-center gap-2 mb-3">
                  <Target className="w-4 h-4 text-primary" />
                  <span className="text-primary font-bold uppercase tracking-wider text-[11px]">
                    Resumo da Campanha
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3 text-[11px]">
                  <div>
                    <span className="text-outline block">Candidato:</span>
                    <span className="text-on-surface font-bold">{data.nome || "—"}</span>
                  </div>
                  <div>
                    <span className="text-outline block">Cargo:</span>
                    <span className="text-on-surface font-bold">{data.cargo}</span>
                  </div>
                  <div>
                    <span className="text-outline block">Partido / Número:</span>
                    <span className="text-on-surface font-bold">{data.partido} {data.numero ? `#${data.numero}` : ""}</span>
                  </div>
                  <div>
                    <span className="text-outline block">Estado / Cidade:</span>
                    <span className="text-on-surface font-bold">{data.estado} — {data.cidadeBase || "—"}</span>
                  </div>
                </div>
              </div>

              <div className="bg-surface border border-surface-border p-4">
                <div className="flex items-center gap-2 mb-3">
                  <Megaphone className="w-4 h-4 text-primary" />
                  <span className="text-primary font-bold uppercase tracking-wider text-[11px]">
                    Estratégia
                  </span>
                </div>
                <div className="space-y-2 text-[11px]">
                  {data.bandeiras && (
                    <div>
                      <span className="text-outline block">Bandeiras:</span>
                      <span className="text-on-surface">{data.bandeiras}</span>
                    </div>
                  )}
                  {data.temasDefender && (
                    <div>
                      <span className="text-outline block">Temas a Defender:</span>
                      <span className="text-on-surface">{data.temasDefender}</span>
                    </div>
                  )}
                  {data.temasEvitar && (
                    <div>
                      <span className="text-outline block">Temas a Evitar:</span>
                      <span className="text-critical">{data.temasEvitar}</span>
                    </div>
                  )}
                  {data.publicoPrioritario && (
                    <div>
                      <span className="text-outline block">Público Prioritário:</span>
                      <span className="text-on-surface">{data.publicoPrioritario}</span>
                    </div>
                  )}
                  {data.adversarios && (
                    <div>
                      <span className="text-outline block">Adversários:</span>
                      <span className="text-on-surface">{data.adversarios}</span>
                    </div>
                  )}
                  <div>
                    <span className="text-outline block">Tom:</span>
                    <span className="text-primary font-bold">{data.tomComunicacao}</span>
                  </div>
                </div>
              </div>

              {(() => {
                const hasProfiles = [
                  ...data.instagram,
                  ...data.facebook,
                  ...data.tiktok,
                  ...data.youtube,
                  ...data.twitter,
                  ...data.site,
                ].some((p) => p.url.trim());
                if (!hasProfiles) return null;

                return (
                  <div className="bg-surface border border-surface-border p-4">
                    <div className="flex items-center gap-2 mb-3">
                      <Globe className="w-4 h-4 text-primary" />
                      <span className="text-primary font-bold uppercase tracking-wider text-[11px]">
                        Presença Digital
                      </span>
                    </div>
                    <div className="space-y-3 text-[11px]">
                      {[
                        { key: "instagram" as const, label: "Instagram" },
                        { key: "facebook" as const, label: "Facebook" },
                        { key: "tiktok" as const, label: "TikTok" },
                        { key: "youtube" as const, label: "YouTube" },
                        { key: "twitter" as const, label: "Twitter/X" },
                        { key: "site" as const, label: "Site" },
                      ].map((plat) => {
                        const list = data[plat.key].filter((p) => p.url.trim());
                        if (list.length === 0) return null;
                        return (
                          <div key={plat.key} className="flex flex-col gap-1">
                            <span className="text-outline uppercase text-[9px] tracking-wider font-bold">{plat.label}:</span>
                            <div className="flex flex-wrap gap-2">
                              {list.map((profile, i) => (
                                <span
                                  key={i}
                                  className={`px-2 py-0.5 border text-[10px] font-mono transition-all ${
                                    profile.principal
                                      ? "bg-primary/20 border-primary text-primary font-bold"
                                      : "bg-[#111] border-surface-border text-on-surface"
                                  }`}
                                >
                                  {profile.url} ({profile.tipo})
                                </span>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              {error && (
                <div className="p-3 border border-critical bg-critical/10 text-critical text-[11px] font-bold">
                  {error}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer with navigation */}
        <div className="p-5 border-t border-surface-border flex justify-between items-center">
          <button
            onClick={() => setStep((s) => Math.max(1, s - 1))}
            disabled={step === 1}
            className="flex items-center gap-2 px-4 py-2 border border-surface-border text-on-surface-variant hover:text-primary hover:border-primary transition-all font-mono text-xs font-bold disabled:opacity-30 disabled:cursor-not-allowed"
          >
            <ArrowLeft className="w-4 h-4" /> VOLTAR
          </button>

          {step < 3 ? (
            <button
              onClick={() => setStep((s) => s + 1)}
              disabled={step === 1 ? !canAdvanceStep1 : !canAdvanceStep2}
              className="flex items-center gap-2 px-6 py-2 border border-primary text-primary hover:bg-primary hover:text-[#050505] transition-all font-mono text-xs font-bold disabled:opacity-30 disabled:cursor-not-allowed"
              style={{ boxShadow: "0 0 10px rgba(88, 255, 58, 0.15)" }}
            >
              AVANÇAR <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              onClick={handleFinish}
              disabled={saving}
              className="flex items-center gap-2 px-8 py-3 bg-primary text-[#050505] font-mono text-xs font-bold hover:bg-primary-bright transition-all"
              style={{ boxShadow: "0 0 20px rgba(88, 255, 58, 0.3)" }}
            >
              <Sparkles className="w-4 h-4" />
              {saving ? "CRIANDO CAMPANHA..." : "INICIAR CAMPANHA"}
            </button>
          )}
        </div>
      </div>

      {/* Tagline */}
      <p className="mt-6 text-[10px] text-outline font-mono text-center uppercase tracking-widest">
        Radar Eleitoral IA — dados, território e inteligência para decidir onde agir, o que falar e como vencer atenção.
      </p>
    </div>
  );
}

export const Route = createFileRoute("/onboarding/")(
  { component: OnboardingPage }
);
