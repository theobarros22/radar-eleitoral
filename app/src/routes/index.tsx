import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, BrainCircuit, Check, Map, Shield, Target } from "lucide-react";
import { Logo } from "~/components/Logo";

export const Route = createFileRoute("/")({
  component: LandingPage,
});

const PLAN_LINKS: Record<string, string | undefined> = {
  diagnostico: import.meta.env.VITE_ASAAS_DIAGNOSTICO_LINK,
  starter: import.meta.env.VITE_ASAAS_STARTER_LINK,
  campanha: import.meta.env.VITE_ASAAS_CAMPANHA_LINK,
  warroom: import.meta.env.VITE_ASAAS_WAR_ROOM_LINK,
};

function openCheckout(plan: keyof typeof PLAN_LINKS) {
  const link = PLAN_LINKS[plan];

  if (link) {
    window.open(link, "_blank", "noopener,noreferrer");
    return;
  }

  const text = encodeURIComponent(
    `Ola! Quero falar sobre o plano ${plan} do Radar Eleitoral.`
  );
  window.open(`https://wa.me/5511991754585?text=${text}`, "_blank", "noopener,noreferrer");
}

function LandingPage() {
  return (
    <div className="min-h-screen bg-[#050505] text-on-surface">
      <header className="sticky top-0 z-20 border-b border-surface-border bg-[#050505]/90 backdrop-blur">
        <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-6">
          <Logo width={210} />
          <div className="flex items-center gap-3">
            <Link
              to="/login"
              className="border border-surface-border px-4 py-2 text-xs font-mono tracking-widest transition hover:border-primary/50"
            >
              ACESSAR
            </Link>
            <Link
              to="/copilot"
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
                  to="/copilot"
                  className="inline-flex items-center justify-center gap-2 bg-primary px-8 py-4 text-sm font-mono font-bold tracking-widest text-[#050505] transition hover:bg-primary-hover"
                >
                  TESTAR DIRETOR IA
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/warroom"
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
                icon={Map}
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

        <section className="border-b border-surface-border/30 px-6 py-20">
          <div className="mx-auto max-w-7xl">
            <div className="mb-12 max-w-2xl">
              <h2 className="text-3xl font-black">Planos de entrada</h2>
              <p className="mt-3 text-on-surface-variant">
                Se o link do checkout estiver configurado, o botao abre direto. Caso contrario,
                o contato vai para o comercial.
              </p>
            </div>
            <div className="grid gap-6 lg:grid-cols-4">
              <PlanCard
                title="Diagnostico"
                price="R$ 997"
                items={[
                  "Leitura inicial da campanha",
                  "Oportunidades prioritarias",
                  "Direcionamento rapido",
                ]}
                actionLabel="ABRIR DIAGNOSTICO"
                onClick={() => openCheckout("diagnostico")}
              />
              <PlanCard
                title="Starter"
                price="R$ 4.497/90 dias"
                items={[
                  "Base territorial recorrente",
                  "Radar operacional",
                  "Suporte de campanha",
                ]}
                actionLabel="ABRIR STARTER"
                onClick={() => openCheckout("starter")}
              />
              <PlanCard
                title="Campanha"
                price="R$ 8.997/90 dias"
                highlighted
                items={[
                  "Leitura completa do territorio",
                  "Motor de decisao do Radar",
                  "Fluxo mais indicado para 2026",
                ]}
                actionLabel="ABRIR CAMPANHA"
                onClick={() => openCheckout("campanha")}
              />
              <PlanCard
                title="War Room"
                price="R$ 14.997/90 dias"
                items={[
                  "Operacao intensiva",
                  "Acompanhamento estrategico",
                  "Sala de guerra eleitoral",
                ]}
                actionLabel="ABRIR WAR ROOM"
                onClick={() => openCheckout("warroom")}
              />
            </div>
          </div>
        </section>
      </main>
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
