import { useState, useEffect } from "react";
import { Facebook, Shield, CheckCircle, AlertTriangle, Eye, EyeOff, Loader2, Users } from "lucide-react";
import { supabase } from "~/lib/supabase";
import { invokeEdgeFunction } from "~/lib/edgeHelpers";
import { useCampanha } from "~/hooks/useCampanha";

interface ObserverStatus {
  id: string;
  observer_type: "system" | "candidate";
  perfil_nome: string;
  perfil_url: string | null;
  status: string;
  total_posts_coletados: number;
  ultima_varredura: string | null;
  ciclos_completos: number;
  erro_ultimo: string | null;
  nm_candidato?: string;
}

export function FacebookObserverConfig() {
  const { campanha } = useCampanha();
  const [observers, setObservers] = useState<ObserverStatus[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);

  // Form state
  const [login, setLogin]   = useState("");
  const [senha, setSenha]   = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [perfilUrl, setPerfilUrl] = useState("");

  async function carregar() {
    const { data } = await supabase
      .from("vw_facebook_observers")
      .select("*");
    setObservers((data as ObserverStatus[]) ?? []);
    setLoading(false);
  }

  useEffect(() => {
    carregar();
    const iv = setInterval(carregar, 60000); // refresh a cada 1 min
    return () => clearInterval(iv);
  }, []);

  async function salvarObserver() {
    if (!login || !senha || !campanha?.id) return;
    setSaving(true);

    try {
      // Chamar edge function para encriptar credenciais e criar observer
      const { data, error } = await invokeEdgeFunction("registrar-observer-fb", {
        body: {
          campanha_id: campanha.id,
          login,
          senha,
          perfil_url: perfilUrl || null,
          observer_type: "candidate",
        },
      });

      if (error) throw error;

      setLogin("");
      setSenha("");
      setPerfilUrl("");
      setShowForm(false);
      await carregar();
    } catch (err: any) {
      console.error("Erro ao salvar observer:", err);
      alert("Erro ao salvar. Verifique os dados e tente novamente.");
    } finally {
      setSaving(false);
    }
  }

  function formatarData(iso: string | null): string {
    if (!iso) return "Nunca";
    return new Date(iso).toLocaleString("pt-BR", {
      day: "2-digit", month: "2-digit",
      hour: "2-digit", minute: "2-digit",
    });
  }

  const systemObserver  = observers.find((o) => o.observer_type === "system");
  const candidateObservers = observers.filter((o) => o.observer_type === "candidate");

  return (
    <div className="space-y-4">
      {/* Cabeçalho */}
      <div className="flex items-center gap-2 mb-4">
        <Facebook className="w-4 h-4 text-[#3A9BFF]" />
        <span className="text-[10px] font-mono font-bold text-primary uppercase tracking-widest">
          MONITORAMENTO FACEBOOK
        </span>
      </div>

      {/* Observer do Sistema (sempre ativo, não configurável) */}
      <div className="border border-[#3A9BFF]/30 bg-[#0A0A14] p-3">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <Shield className="w-3.5 h-3.5 text-[#3A9BFF]" />
            <span className="text-[10px] font-mono font-bold text-[#3A9BFF] uppercase tracking-widest">
              INTELIGÊNCIA DO SISTEMA
            </span>
          </div>
          {systemObserver && (
            <div className="flex items-center gap-1.5">
              <div className={`w-1.5 h-1.5 rounded-full ${
                systemObserver.status === "ativo" ? "bg-primary animate-pulse" : "bg-[#FF5C5C]"
              }`} />
              <span className={`text-[9px] font-mono font-bold ${
                systemObserver.status === "ativo" ? "text-primary" : "text-[#FF5C5C]"
              }`}>
                {systemObserver.status ? String(systemObserver.status).toUpperCase() : "INATIVO"}
              </span>
            </div>
          )}
        </div>

        {loading ? (
          <div className="flex items-center gap-2 py-2">
            <Loader2 className="w-3 h-3 animate-spin text-on-surface-variant" />
            <span className="text-[10px] text-on-surface-variant font-mono">Carregando...</span>
          </div>
        ) : systemObserver ? (
          <div className="space-y-2">
            <p className="text-[11px] text-on-surface font-mono">
              Perfil de monitoramento ativo em grupos políticos do Paraná.
              Coletando posts públicos continuamente.
            </p>
            <div className="grid grid-cols-3 gap-2 mt-2">
              {[
                { label: "POSTS", value: systemObserver.total_posts_coletados?.toLocaleString("pt-BR") ?? "0" },
                { label: "CICLOS", value: String(systemObserver.ciclos_completos ?? 0) },
                { label: "ÚLTIMA VAR.", value: formatarData(systemObserver.ultima_varredura) },
              ].map((m) => (
                <div key={m.label} className="bg-[#050505] border border-surface-border p-1.5 text-center">
                  <p className="text-[8px] text-on-surface-variant font-mono">{m.label}</p>
                  <p className="text-[11px] font-bold font-mono text-on-surface">{m.value}</p>
                </div>
              ))}
            </div>
            {systemObserver.erro_ultimo && (
              <div className="flex items-center gap-1.5 mt-1">
                <AlertTriangle className="w-3 h-3 text-[#FF5C5C] shrink-0" />
                <span className="text-[10px] text-[#FF5C5C] font-mono">{systemObserver.erro_ultimo}</span>
              </div>
            )}
          </div>
        ) : (
          <p className="text-[11px] text-on-surface-variant font-mono">
            Observer do sistema não configurado. Execute{" "}
            <code className="text-primary">instalar_agente_windows.ps1</code>.
          </p>
        )}
      </div>

      {/* Observers de candidatos */}
      {candidateObservers.length > 0 && (
        <div className="space-y-2">
          <p className="text-[9px] text-on-surface-variant font-mono uppercase tracking-widest">
            PERFIS DE CANDIDATOS
          </p>
          {candidateObservers.map((obs) => (
            <div key={obs.id} className="border border-surface-border p-3 bg-surface-subtle">
              <div className="flex items-center justify-between mb-1">
                <div className="flex items-center gap-2">
                  <Users className="w-3 h-3 text-on-surface-variant" />
                  <span className="text-[11px] font-mono text-on-surface">{obs.perfil_nome}</span>
                </div>
                <div className={`w-1.5 h-1.5 rounded-full ${
                  obs.status === "ativo" ? "bg-primary" : "bg-[#555]"
                }`} />
              </div>
              <div className="grid grid-cols-2 gap-1 text-[10px] font-mono text-on-surface-variant">
                <span>Posts: <span className="text-on-surface">{obs.total_posts_coletados ?? 0}</span></span>
                <span>Última: <span className="text-on-surface">{formatarData(obs.ultima_varredura)}</span></span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Botão adicionar perfil do candidato */}
      {campanha && !showForm && (
        <button
          onClick={() => setShowForm(true)}
          className="w-full border border-dashed border-surface-border text-on-surface-variant hover:border-primary hover:text-primary transition-all py-2 text-[10px] font-mono uppercase tracking-widest"
        >
          + CONECTAR MEU FACEBOOK
        </button>
      )}

      {/* Formulário */}
      {showForm && (
        <div className="border border-primary/30 bg-[#0A0A0A] p-4 space-y-3">
          <p className="text-[9px] font-mono text-primary uppercase tracking-widest mb-3">
            CONECTAR PERFIL FACEBOOK
          </p>

          <div className="space-y-1">
            <label className="text-[9px] text-on-surface-variant font-mono uppercase">
              Login (telefone ou e-mail)
            </label>
            <input
              type="text"
              value={login}
              onChange={(e) => setLogin(e.target.value)}
              placeholder="Ex: 41999998888"
              className="w-full bg-[#050505] border border-surface-border px-3 py-2 text-sm font-mono text-on-surface focus:border-primary outline-none"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[9px] text-on-surface-variant font-mono uppercase">
              Senha
            </label>
            <div className="relative">
              <input
                type={showPwd ? "text" : "password"}
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                placeholder="Senha do Facebook"
                className="w-full bg-[#050505] border border-surface-border px-3 py-2 pr-10 text-sm font-mono text-on-surface focus:border-primary outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPwd(!showPwd)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-primary"
              >
                {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[9px] text-on-surface-variant font-mono uppercase">
              URL do perfil (opcional)
            </label>
            <input
              type="url"
              value={perfilUrl}
              onChange={(e) => setPerfilUrl(e.target.value)}
              placeholder="https://facebook.com/seuperfil"
              className="w-full bg-[#050505] border border-surface-border px-3 py-2 text-sm font-mono text-on-surface focus:border-primary outline-none"
            />
          </div>

          {/* Aviso de segurança */}
          <div className="flex items-start gap-2 bg-primary/5 border border-primary/20 p-2">
            <Shield className="w-3.5 h-3.5 text-primary shrink-0 mt-0.5" />
            <p className="text-[10px] text-on-surface-variant font-mono leading-relaxed">
              Suas credenciais são criptografadas com AES-256 antes de serem salvas.
              Nunca ficam em texto puro. O perfil é usado apenas para leitura de grupos públicos.
            </p>
          </div>

          <div className="flex gap-2">
            <button
              onClick={() => setShowForm(false)}
              className="flex-1 border border-surface-border text-on-surface-variant py-2 text-[10px] font-mono uppercase hover:border-primary/50 transition-colors"
            >
              CANCELAR
            </button>
            <button
              onClick={salvarObserver}
              disabled={saving || !login || !senha}
              className="flex-1 border border-primary text-primary py-2 text-[10px] font-mono uppercase hover:bg-primary hover:text-background transition-all disabled:opacity-40 flex items-center justify-center gap-2"
            >
              {saving ? <Loader2 className="w-3 h-3 animate-spin" /> : <CheckCircle className="w-3 h-3" />}
              {saving ? "SALVANDO..." : "CONECTAR"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
