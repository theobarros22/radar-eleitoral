import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  ArrowRightToLine,
  Eye,
  EyeOff,
  KeyRound,
  LockKeyhole,
  Mail,
  Radar,
  ShieldCheck,
  UserPlus,
} from "lucide-react";
import { useAuth } from "~/auth/AuthProvider";
import { Logo } from "~/components/Logo";
import { supabase, supabaseUrl } from "~/lib/supabase";
import { invokeEdgeFunction } from "~/lib/edgeHelpers";
import { cleanEnvValue } from "~/lib/env";

const SUPABASE_URL = supabaseUrl;
const SUPABASE_ANON_KEY = cleanEnvValue(import.meta.env.VITE_SUPABASE_ANON_KEY);

type AccessMode = "login" | "activate" | "reset";
const STRONG_PASSWORD = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{12,}$/;

interface LoginSearch {
  redirect?: string;
  mode?: AccessMode;
}

function LoginPage() {
  const navigate = useNavigate();
  const { session, loading } = useAuth();
  const search = Route.useSearch();
  const [mode, setMode] = useState<AccessMode>(search.mode ?? "login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirmation, setPasswordConfirmation] = useState("");
  const [accessKey, setAccessKey] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      window.localStorage.removeItem("radar-eleitoral-auth");
      window.localStorage.removeItem("radar-eleitoral-auth-user");
    }
    if (!loading && session && mode !== "reset") navigate({ to: search.redirect || "/dashboard/" });
  }, [loading, mode, navigate, search.redirect, session]);

  function changeMode(nextMode: AccessMode) {
    setMode(nextMode);
    setError(null);
    setMessage(null);
  }

  async function signIn() {
    if (typeof window !== "undefined") {
      window.localStorage.removeItem("radar-eleitoral-auth");
      window.localStorage.removeItem("radar-eleitoral-auth-user");
    }
    const response = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
      method: "POST",
      headers: {
        apikey: SUPABASE_ANON_KEY,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        email: email.trim(),
        password,
      }),
    });

    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      const authMessage = String(payload?.msg ?? payload?.error_description ?? payload?.message ?? "").toLowerCase();
      if (authMessage.includes("email not confirmed")) {
        throw new Error("E-mail ainda não confirmado no Supabase Authentication.");
      }
      if (authMessage.includes("invalid login credentials")) {
        throw new Error("E-mail ou senha incorretos no Supabase Authentication.");
      }
      throw new Error("Falha de autenticação. Verifique o usuário e a configuração do Supabase.");
    }

    const accessToken = payload?.access_token;
    const refreshToken = payload?.refresh_token;
    if (!accessToken || !refreshToken) {
      throw new Error("Autenticação concluída sem tokens válidos.");
    }

    const session = {
      access_token: accessToken,
      refresh_token: refreshToken,
      expires_in: Number(payload?.expires_in ?? 3600),
      expires_at: Math.floor(Date.now() / 1000) + Number(payload?.expires_in ?? 3600),
      token_type: payload?.token_type ?? "bearer",
      user: payload?.user ?? null,
    };

    window.localStorage.setItem("radar-eleitoral-auth", JSON.stringify(session));
    window.dispatchEvent(new Event("storage"));
    window.location.assign(search.redirect || "/dashboard");
  }

  async function activateAccess() {
    if (!STRONG_PASSWORD.test(password)) {
      throw new Error("Use senha com 12 caracteres, maiuscula, minuscula, numero e simbolo.");
    }
    const { error: activationError } = await invokeEdgeFunction("ativar-acesso", {
      body: { email: email.trim(), password, accessKey: accessKey.trim() },
    });
    if (activationError) throw new Error("Chave inválida, expirada ou já utilizada.");
    await signIn();
  }

  async function updatePassword() {
    if (!session) throw new Error("Abra novamente o link de recuperação enviado ao seu e-mail.");
    if (password !== passwordConfirmation) throw new Error("As senhas informadas não coincidem.");
    if (!STRONG_PASSWORD.test(password)) {
      throw new Error("Use senha com 12 caracteres, maiuscula, minuscula, numero e simbolo.");
    }
    const { error: updateError } = await supabase.auth.updateUser({ password });
    if (updateError) throw new Error("Não foi possível atualizar sua senha.");
    const { data: platformAdmin } = await (supabase as any)
      .from("platform_admins")
      .select("role")
      .eq("user_id", session.user.id)
      .eq("ativo", true)
      .maybeSingle();
    await navigate({ to: platformAdmin ? "/master/" : "/dashboard/" });
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    setMessage(null);
    try {
      if (mode === "activate") await activateAccess();
      else if (mode === "reset") await updatePassword();
      else await signIn();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Não foi possível concluir o acesso.");
      setSubmitting(false);
    }
  }

  async function handleResetPassword() {
    if (!email.trim()) {
      setError("Informe seu e-mail para recuperar a senha.");
      return;
    }
    setError(null);
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/login?mode=reset`,
    });
    if (resetError) {
      setError("Não foi possível enviar o link de recuperação.");
      return;
    }
    setMessage("Link de recuperação enviado para o e-mail informado.");
  }

  return (
    <div className="min-h-screen bg-[#020d07] relative overflow-hidden flex items-center justify-center p-5">
      <div className="absolute inset-0 pointer-events-none opacity-40">
        <div className="absolute inset-0 grid-overlay" />
        <div className="absolute left-1/2 top-[-240px] w-[700px] h-[700px] -translate-x-1/2 rounded-full bg-primary/5 blur-3xl" />
      </div>

      <main className="relative z-10 w-full max-w-[520px] py-8">
        <header className="text-center mb-7">
          <Logo width={260} className="mx-auto" />
          <h1 className="text-3xl font-bold text-white mt-4">Portal de Acesso</h1>
          <p className="text-sm text-[#a7c8b1] mt-2 max-w-md mx-auto">
            Acesse inteligência territorial, dados eleitorais e recomendações estratégicas em um só lugar.
          </p>
          <div className="inline-flex items-center gap-2 mt-4 rounded-full border border-primary/35 bg-primary/10 px-4 py-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-primary" />
            <span className="text-[11px] text-primary">Ambiente protegido para campanhas eleitorais 2026</span>
          </div>
        </header>

        {mode !== "reset" && <div className="rounded-2xl border border-[#1b4930] bg-[#06180e] p-1 grid grid-cols-2 mb-4">
          <ModeButton active={mode === "login"} onClick={() => changeMode("login")} icon={ArrowRightToLine}>
            Entrar
          </ModeButton>
          <ModeButton active={mode === "activate"} onClick={() => changeMode("activate")} icon={UserPlus}>
            Ativar acesso
          </ModeButton>
        </div>}

        <section className="rounded-2xl border border-[#1b4930] bg-[#06180e]/95 p-6 sm:p-7">
          <form onSubmit={handleSubmit} className="space-y-5">
            {mode === "activate" && (
              <PortalField label="Chave de acesso">
                <div className="relative">
                  <KeyRound className="portal-field-icon" />
                  <input
                    value={accessKey}
                    onChange={(event) => setAccessKey(event.target.value)}
                    required
                    minLength={16}
                    autoComplete="one-time-code"
                    className="portal-input pl-11"
                    placeholder="Insira a chave recebida após a contratação"
                  />
                </div>
              </PortalField>
            )}

            {mode !== "reset" && <PortalField label="Email">
              <div className="relative">
                <Mail className="portal-field-icon" />
                <input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                  autoComplete="email"
                  className="portal-input pl-11"
                  placeholder="contato@campanha.com.br"
                />
              </div>
            </PortalField>}

            <PortalField
              label={mode === "reset" ? "Nova senha" : "Senha"}
              action={mode === "login" ? (
                <button type="button" onClick={handleResetPassword} className="text-xs text-primary hover:text-primary-bright">
                  Esqueceu a senha?
                </button>
              ) : undefined}
            >
              <div className="relative">
                <LockKeyhole className="portal-field-icon" />
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                  minLength={mode === "login" ? 8 : 12}
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                  className="portal-input pl-11 pr-12"
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-[#5e7968] hover:text-primary"
                  aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </PortalField>

            {mode === "reset" && (
              <PortalField label="Confirmar nova senha">
                <div className="relative">
                  <LockKeyhole className="portal-field-icon" />
                  <input
                    type={showPassword ? "text" : "password"}
                    value={passwordConfirmation}
                    onChange={(event) => setPasswordConfirmation(event.target.value)}
                    required
                    minLength={12}
                    autoComplete="new-password"
                    className="portal-input pl-11 pr-12"
                    placeholder="••••••••"
                  />
                </div>
              </PortalField>
            )}

            {(mode === "activate" || mode === "reset") && (
              <p className="text-[10px] text-[#8aa897]">
                Senha minima: 12 caracteres, com maiuscula, minuscula, numero e simbolo.
              </p>
            )}

            {error && <div className="rounded-xl border border-critical/35 bg-critical/10 px-4 py-3 text-xs text-critical">{error}</div>}
            {message && <div className="rounded-xl border border-primary/35 bg-primary/10 px-4 py-3 text-xs text-primary">{message}</div>}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-primary text-[#03220d] py-3.5 font-bold flex items-center justify-center gap-2 hover:bg-primary-bright disabled:opacity-50 transition-colors"
              style={{ boxShadow: "0 0 18px rgba(88,255,58,.18)" }}
            >
              {mode === "activate" ? <UserPlus className="w-4 h-4" /> : <ArrowRightToLine className="w-4 h-4" />}
              {submitting ? "Processando..." : mode === "activate" ? "Ativar e entrar no Radar" : mode === "reset" ? "Salvar nova senha" : "Entrar no Radar"}
            </button>
          </form>
        </section>

        <footer className="mt-6 text-center text-xs text-[#8aa897]">
          {mode === "login" ? (
            <>Usa chave de acesso? <button onClick={() => changeMode("activate")} className="text-primary hover:underline">Acessar com chave</button></>
          ) : mode === "activate" ? (
            <>Já ativou seu acesso? <button onClick={() => changeMode("login")} className="text-primary hover:underline">Entrar com e-mail</button></>
          ) : (
            <>Voltar ao portal? <button onClick={() => changeMode("login")} className="text-primary hover:underline">Entrar com e-mail</button></>
          )}
          <div className="flex items-center justify-center gap-2 mt-4 text-[10px] text-[#587565]">
            <Radar className="w-3 h-3 text-primary" /> AMBIENTE PROTEGIDO · ACESSO CONTROLADO
          </div>
        </footer>
      </main>
    </div>
  );
}

function ModeButton({ active, onClick, icon: Icon, children }: { active: boolean; onClick: () => void; icon: typeof ArrowRightToLine; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className={`rounded-xl py-3 flex items-center justify-center gap-2 text-sm font-semibold transition-colors ${active ? "bg-primary text-[#03220d]" : "text-[#9db9a8] hover:text-primary"}`}>
      <Icon className="w-4 h-4" /> {children}
    </button>
  );
}

function PortalField({ label, action, children }: { label: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="flex items-center justify-between text-sm font-semibold text-white mb-2">
        {label}{action}
      </span>
      {children}
    </label>
  );
}

export const Route = createFileRoute("/login/")({
  validateSearch: (search: Record<string, unknown>): LoginSearch => ({
    redirect:
      typeof search.redirect === "string" &&
      search.redirect.startsWith("/") &&
      !search.redirect.startsWith("//")
        ? search.redirect
        : undefined,
    mode: search.mode === "activate" || search.mode === "reset" ? search.mode : undefined,
  }),
  component: LoginPage,
});
