import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, BrainCircuit, Check, Copy, KeyRound, Loader2, Map as MapIcon, Shield, Target, X } from "lucide-react";
import { useState } from "react";
import { Logo } from "~/components/Logo";
import { supabase } from "~/lib/supabase";
import { invokeEdgeFunction } from "~/lib/edgeHelpers";

export const Route = createFileRoute("/")({
  component: LandingPage,
});

type PlanCode = "diagnostico_express" | "radar_starter" | "radar_campanha" | "war_room";

const PLAN_LABELS: Record<PlanCode, string> = {
  diagnostico_express: "Diagnostico Express",
  radar_starter: "Starter",
  radar_campanha: "Campanha",
  war_room: "War Room",
};

function whatsappFallback(planCode: PlanCode) {
  const text = encodeURIComponent(
    `Ola! Quero contratar o Radar Eleitoral (plano ${PLAN_LABELS[planCode]}).`
  );
  window.open(`https://wa.me/5511991754585?text=${text}`, "_blank", "noopener,noreferrer");
}

function LandingPage() {
  const [trialOpen, setTrialOpen] = useState(false);
  const [checkoutPlan, setCheckoutPlan] = useState<PlanCode | null>(null);

  return (
    <div className="min-h-screen bg-[#050505] text-on-surface">
      <header className="sticky top-0 z-20 border-b border-surface-border bg-[#050505]/90 backdrop-blur">
        <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-6">
          <Logo width={210} />
          <div className="flex items-center gap-3">
            <Link
              to="/login/"
              className="border border-surface-border px-4 py-2 text-xs font-mono tracking-widest transition hover:border-primary/50"
            >
              ACESSAR
            </Link>
            <Link
              to="/copilot/"
              className="bg-primary px-4 py-2 text-xs font-mono font-bold tracking-widest text-[#050505] transition hover:bg-primary-hover"
            >
              ABRIR RADAR
            </Link>
          </div>
        </div>
      </header>

      <main>
        <section className="border-b border-surface-border/30 px-6 py-24">
          <div className="mx-auto grid max-w-7xl gap-14 lg:grid-cols-[1.2fr_0.8fr]">
            <div>
              <div className="mb-6 inline-flex items-center gap-2 border border-primary/20 bg-primary/10 px-3 py-1 text-[10px] font-mono uppercase tracking-[0.2em] text-primary">
                <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                Radar Eleitoral 2026
              </div>
              <h1 className="max-w-4xl text-4xl font-black leading-tight md:text-6xl">
                Dados publicos do TSE transformados em decisao pratica de campanha.
              </h1>
              <p className="mt-6 max-w-2xl text-base leading-7 text-on-surface-variant md:text-lg">
                O Radar responde onde estao os votos, onde existe potencial de crescimento
                e quais territorios merecem prioridade imediata.
              </p>
              <div className="mt-10 flex flex-col gap-4 sm:flex-row">
                <Link
                  to="/copilot/"
                  className="inline-flex items-center justify-center gap-2 bg-primary px-8 py-4 text-sm font-mono font-bold tracking-widest text-[#050505] transition hover:bg-primary-hover"
                >
                  TESTAR DIRETOR IA
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/warroom/"
                  className="inline-flex items-center justify-center border border-surface-border px-8 py-4 text-sm font-mono tracking-widest transition hover:border-primary/50 hover:bg-surface-subtle"
                >
                  VER WAR ROOM
                </Link>
              </div>
            </div>

            <div className="border border-primary/20 bg-[#0E0E0E] p-6 shadow-[0_0_30px_rgba(88,255,58,0.08)]">
              <div className="mb-4 flex items-center gap-2 text-xs font-mono uppercase tracking-[0.2em] text-primary">
                <BrainCircuit className="h-4 w-4" />
                Motor de Inteligencia
              </div>
              <div className="space-y-4 text-sm leading-6 text-on-surface-variant">
                <p>
                  O copiloto responde com o roteador real do Radar, usando cobertura
                  eleitoral, inteligencia territorial e camada digital conectada.
                </p>
                <div className="border border-surface-border bg-[#050505] p-4 text-xs font-mono text-primary">
                  Pergunta: Onde estao os votos mais fortes em SP?
                </div>
                <div className="border border-surface-border bg-[#050505] p-4 text-xs leading-6 text-on-surface">
                  O sistema cruza historico por cargo, ranking territorial e sinais de
                  oportunidade antes de responder.
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="border-b border-surface-border/30 px-6 py-20">
          <div className="mx-auto max-w-7xl">
            <div className="mb-12 max-w-2xl">
              <h2 className="text-3xl font-black">O que o Radar entrega</h2>
              <p className="mt-3 text-on-surface-variant">
                Menos analise manual. Mais prioridade, territorio e execucao.
              </p>
            </div>
            <div className="grid gap-6 md:grid-cols-3">
              <FeatureCard
                icon={MapIcon}
                title="Geointeligencia eleitoral"
                text="Ranking territorial, mapa de calor, leitura por municipio e zona eleitoral."
              />
              <FeatureCard
                icon={Target}
                title="Prioridade de campanha"
                text="Mostra onde fazer presencial, onde investir e onde existe melhor retorno."
              />
              <FeatureCard
                icon={Shield}
                title="Leitura operacional"
                text="Cruza dados eleitorais, dores locais e sinais de campanha em um unico fluxo."
              />
            </div>
          </div>
        </section>

        <section className="px-6 py-20">
          <div className="mx-auto max-w-7xl">
            <div className="mb-12 max-w-2xl">
              <h2 className="text-3xl font-black">Acesso ao Radar</h2>
              <p className="mt-3 text-on-surface-variant">
                Teste gratis por 3 dias antes de contratar, ou va direto pro plano do tamanho da sua campanha.
              </p>
            </div>
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-5">
              <PlanCard
                title="Teste gratis"
                price="3 dias"
                items={[
                  "Chave temporaria mediante cadastro",
                  "Acesso completo ao Radar durante o teste",
                  "Sem cartao de credito",
                ]}
                actionLabel="TESTAR GRATIS 3 DIAS"
                onClick={() => setTrialOpen(true)}
              />
              <PlanCard
                title="Diagnostico Express"
                price="R$ 997 unico"
                items={[
                  "1 usuario, 1 campanha, 3 municipios",
                  "1 relatorio + 20 consultas de IA",
                  "Valido 14 dias",
                ]}
                actionLabel="CONTRATAR DIAGNOSTICO"
                onClick={() => setCheckoutPlan("diagnostico_express")}
              />
              <PlanCard
                title="Starter"
                price="R$ 4.497/90 dias"
                items={[
                  "3 usuarios, ate 15 municipios",
                  "12 relatorios + 300 consultas de IA",
                  "Base territorial recorrente",
                ]}
                actionLabel="CONTRATAR STARTER"
                onClick={() => setCheckoutPlan("radar_starter")}
              />
              <PlanCard
                title="Campanha"
                price="R$ 8.997/90 dias"
                highlighted
                items={[
                  "8 usuarios, ate 75 municipios",
                  "36 relatorios + 1.200 consultas de IA",
                  "Radar operacional completo",
                ]}
                actionLabel="CONTRATAR CAMPANHA"
                onClick={() => setCheckoutPlan("radar_campanha")}
              />
              <PlanCard
                title="War Room"
                price="R$ 14.997/90 dias"
                items={[
                  "15 usuarios, ate 200 municipios, 2 campanhas",
                  "90 relatorios + 3.000 consultas de IA",
                  "Suporte dedicado de campanha",
                ]}
                actionLabel="CONTRATAR WAR ROOM"
                onClick={() => setCheckoutPlan("war_room")}
              />
            </div>
          </div>
        </section>
      </main>

      {trialOpen && <TrialModal onClose={() => setTrialOpen(false)} />}
      {checkoutPlan && (
        <CheckoutModal planCode={checkoutPlan} onClose={() => setCheckoutPlan(null)} />
      )}
    </div>
  );
}

function CheckoutModal({ planCode, onClose }: { planCode: PlanCode; onClose: () => void }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const { data, error: invokeError } = await invokeEdgeFunction("create-checkout", {
        body: { plan_code: planCode, name: name.trim(), email: email.trim(), phone: phone.trim() },
      });
      const checkoutUrl = (data as { checkout_url?: string; error?: string } | null)?.checkout_url;
      if (invokeError || !checkoutUrl) {
        throw new Error((data as { error?: string } | null)?.error ?? "checkout indisponivel");
      }
      window.location.href = checkoutUrl;
    } catch (submitError) {
      // Backend de pagamento ainda nao configurado (segredos Asaas pendentes) ou instavel:
      // nao deixa o visitante sem saida, cai no atendimento manual por WhatsApp.
      console.error(submitError);
      whatsappFallback(planCode);
      onClose();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4">
      <div className="relative w-full max-w-md border border-primary/30 bg-[#0E0E0E] p-6 shadow-[0_0_40px_rgba(88,255,58,0.12)]">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 text-on-surface-variant hover:text-primary"
          aria-label="Fechar"
        >
          <X className="h-4 w-4" />
        </button>
        <div className="mb-1 flex items-center gap-2 text-xs font-mono uppercase tracking-[0.2em] text-primary">
          <KeyRound className="h-4 w-4" />
          Plano {PLAN_LABELS[planCode]}
        </div>
        <h3 className="mt-2 text-xl font-black">Seus dados para o checkout</h3>
        <p className="mt-2 text-sm text-on-surface-variant">
          Voce escolhe a forma de pagamento (pix, boleto ou cartao) na proxima tela.
        </p>
        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <input
            type="text"
            required
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Nome ou razao social"
            className="w-full border border-surface-border bg-[#050505] px-4 py-3 text-sm text-on-surface outline-none focus:border-primary/50"
          />
          <input
            type="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="contato@campanha.com.br"
            className="w-full border border-surface-border bg-[#050505] px-4 py-3 text-sm text-on-surface outline-none focus:border-primary/50"
          />
          <input
            type="tel"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            placeholder="WhatsApp (opcional)"
            className="w-full border border-surface-border bg-[#050505] px-4 py-3 text-sm text-on-surface outline-none focus:border-primary/50"
          />
          {error && (
            <div className="border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-400">{error}</div>
          )}
          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 bg-primary px-4 py-3 text-xs font-mono font-bold tracking-widest text-[#050505] transition hover:bg-primary-hover disabled:opacity-50"
          >
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
            {submitting ? "ABRINDO CHECKOUT..." : "IR PARA O PAGAMENTO"}
          </button>
        </form>
      </div>
    </div>
  );
}

function TrialModal({ onClose }: { onClose: () => void }) {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ accessKey: string; emailSent: boolean } | null>(null);
  const [copied, setCopied] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const { data, error: invokeError } = await supabase.functions.invoke("criar-trial", {
        body: { email: email.trim() },
      });
      if (invokeError) {
        const message = (data as { error?: string } | null)?.error ?? "Nao foi possivel gerar o teste gratuito.";
        throw new Error(message);
      }
      setResult({ accessKey: data.accessKey, emailSent: Boolean(data.emailSent) });
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Nao foi possivel gerar o teste gratuito.");
    } finally {
      setSubmitting(false);
    }
  }

  function copyKey() {
    if (!result) return;
    navigator.clipboard?.writeText(result.accessKey).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4">
      <div className="relative w-full max-w-md border border-primary/30 bg-[#0E0E0E] p-6 shadow-[0_0_40px_rgba(88,255,58,0.12)]">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 text-on-surface-variant hover:text-primary"
          aria-label="Fechar"
        >
          <X className="h-4 w-4" />
        </button>

        {!result ? (
          <>
            <div className="mb-1 flex items-center gap-2 text-xs font-mono uppercase tracking-[0.2em] text-primary">
              <KeyRound className="h-4 w-4" />
              Teste gratis - 3 dias
            </div>
            <h3 className="mt-2 text-xl font-black">Informe seu email</h3>
            <p className="mt-2 text-sm text-on-surface-variant">
              Geramos uma chave temporaria de acesso. Voce ativa na proxima tela com email e uma senha de sua escolha.
            </p>
            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <input
                type="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="contato@campanha.com.br"
                className="w-full border border-surface-border bg-[#050505] px-4 py-3 text-sm text-on-surface outline-none focus:border-primary/50"
              />
              {error && (
                <div className="border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-400">{error}</div>
              )}
              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 bg-primary px-4 py-3 text-xs font-mono font-bold tracking-widest text-[#050505] transition hover:bg-primary-hover disabled:opacity-50"
              >
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
                {submitting ? "GERANDO CHAVE..." : "GERAR CHAVE DE TESTE"}
              </button>
            </form>
          </>
        ) : (
          <>
            <div className="mb-1 flex items-center gap-2 text-xs font-mono uppercase tracking-[0.2em] text-primary">
              <KeyRound className="h-4 w-4" />
              Chave gerada
            </div>
            <h3 className="mt-2 text-xl font-black">Seu teste de 3 dias esta pronto</h3>
            <p className="mt-2 text-sm text-on-surface-variant">
              {result.emailSent
                ? "Tambem enviamos essa chave para o seu email."
                : "Guarde esta chave: ela e necessaria para ativar seu acesso."}
            </p>
            <div className="mt-4 flex items-center justify-between gap-2 border border-primary/40 bg-[#050505] px-4 py-3 font-mono text-sm text-primary">
              <span className="truncate">{result.accessKey}</span>
              <button type="button" onClick={copyKey} className="shrink-0 text-on-surface-variant hover:text-primary" aria-label="Copiar chave">
                <Copy className="h-4 w-4" />
              </button>
            </div>
            {copied && <p className="mt-1 text-xs text-primary">Chave copiada.</p>}
            <Link
              to="/login/"
              search={{ mode: "activate" } as any}
              className="mt-6 flex w-full items-center justify-center gap-2 bg-primary px-4 py-3 text-xs font-mono font-bold tracking-widest text-[#050505] transition hover:bg-primary-hover"
            >
              ATIVAR ACESSO AGORA
              <ArrowRight className="h-4 w-4" />
            </Link>
          </>
        )}
      </div>
    </div>
  );
}

function FeatureCard({
  icon: Icon,
  title,
  text,
}: {
  icon: typeof BrainCircuit;
  title: string;
  text: string;
}) {
  return (
    <div className="border border-surface-border bg-[#0E0E0E] p-6">
      <Icon className="h-5 w-5 text-primary" />
      <h3 className="mt-4 text-lg font-bold">{title}</h3>
      <p className="mt-3 text-sm leading-6 text-on-surface-variant">{text}</p>
    </div>
  );
}

function PlanCard({
  title,
  price,
  items,
  actionLabel,
  onClick,
  highlighted = false,
}: {
  title: string;
  price: string;
  items: string[];
  actionLabel: string;
  onClick: () => void;
  highlighted?: boolean;
}) {
  return (
    <div
      className={`flex h-full flex-col justify-between border p-6 ${
        highlighted
          ? "border-primary bg-primary/5 shadow-[0_0_24px_rgba(88,255,58,0.12)]"
          : "border-surface-border bg-[#0E0E0E]"
      }`}
    >
      <div>
        <div className="text-xs font-mono uppercase tracking-[0.2em] text-primary">
          {title}
        </div>
        <div className="mt-4 text-3xl font-black">{price}</div>
        <div className="mt-6 space-y-3 text-sm text-on-surface-variant">
          {items.map((item) => (
            <div key={item} className="flex items-start gap-2">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <span>{item}</span>
            </div>
          ))}
        </div>
      </div>
      <button
        type="button"
        onClick={onClick}
        className={`mt-8 w-full px-4 py-3 text-xs font-mono font-bold tracking-widest transition ${
          highlighted
            ? "bg-primary text-[#050505] hover:bg-primary-hover"
            : "border border-primary/40 text-primary hover:bg-primary hover:text-[#050505]"
        }`}
      >
        {actionLabel}
      </button>
    </div>
  );
}
