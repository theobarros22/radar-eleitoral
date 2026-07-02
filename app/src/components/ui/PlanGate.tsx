import { Lock } from "lucide-react";
import { usePlanGate, type PlanFeature } from "~/hooks/usePlanGate";
import { usePlatformAdmin } from "~/hooks/usePlatformAdmin";

interface PlanGateProps {
  feature: PlanFeature;
  children: React.ReactNode;
  // Componente alternativo para acesso parcial (ex: versão truncada)
  partial?: React.ReactNode;
  // Mensagem customizada no bloqueio
  message?: string;
  // Exibir como overlay blur ao invés de substituir
  blur?: boolean;
}

export function PlanGate({ feature, children, partial, message, blur = false }: PlanGateProps) {
  const { access, isBlocked, isPartial, trialDaysLeft } = usePlanGate(feature);

  // Acesso total
  if (access === "full") return <>{children}</>;

  // Acesso parcial com componente alternativo definido
  if (isPartial && partial) return <>{partial}</>;

  // Bloqueado total → substituir por card de upgrade
  if (isBlocked) {
    if (blur) {
      return (
        <div className="relative">
          <div className="pointer-events-none select-none blur-sm opacity-40">{children}</div>
          <UpgradeOverlay message={message} trialDaysLeft={trialDaysLeft} />
        </div>
      );
    }
    return <UpgradeCard message={message} trialDaysLeft={trialDaysLeft} />;
  }

  // Parcial sem alternativa → mostra o conteúdo normal
  return <>{children}</>;
}

function UpgradeOverlay({ message, trialDaysLeft }: { message?: string; trialDaysLeft: number | null }) {
  return (
    <div className="absolute inset-0 flex items-center justify-center bg-black/60 rounded-lg z-10">
      <UpgradeContent message={message} trialDaysLeft={trialDaysLeft} />
    </div>
  );
}

function UpgradeCard({ message, trialDaysLeft }: { message?: string; trialDaysLeft: number | null }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-[#00FF41]/20 bg-[#0a0a0a] p-8 text-center min-h-[120px]">
      <UpgradeContent message={message} trialDaysLeft={trialDaysLeft} />
    </div>
  );
}

function UpgradeContent({ message, trialDaysLeft }: { message?: string; trialDaysLeft: number | null }) {
  return (
    <>
      <Lock className="h-6 w-6 text-[#00FF41]/60" />
      <div>
        <p className="text-sm font-semibold text-[#00FF41]">Recurso exclusivo</p>
        <p className="mt-1 text-xs text-gray-400">
          {message ?? "Disponível no plano completo."}
        </p>
        {trialDaysLeft !== null && trialDaysLeft > 0 && (
          <p className="mt-1 text-xs text-yellow-400">
            Trial: {trialDaysLeft} dia{trialDaysLeft !== 1 ? "s" : ""} restante{trialDaysLeft !== 1 ? "s" : ""}
          </p>
        )}
        {trialDaysLeft === 0 && (
          <p className="mt-1 text-xs text-red-400">Seu período de trial expirou.</p>
        )}
      </div>
      <button
        onClick={() => window.open("mailto:contato@sinalverde.ia.br?subject=Upgrade Radar Eleitoral", "_blank")}
        className="mt-1 rounded border border-[#00FF41]/40 px-3 py-1 text-xs text-[#00FF41] hover:bg-[#00FF41]/10 transition-colors"
      >
        Falar com consultor
      </button>
    </>
  );
}

// Banner de aviso de trial (usar no topo das páginas)
export function TrialBanner() {
  const { trialDaysLeft, access } = usePlanGate("mapa_calor_completo");
  const { isPlatformAdmin } = usePlatformAdmin();

  if (isPlatformAdmin || access === "full" || trialDaysLeft === null) return null;

  const urgent = trialDaysLeft <= 2;

  return (
    <div className={`flex items-center justify-between px-4 py-2 text-xs ${urgent ? "bg-red-900/40 border-b border-red-500/30 text-red-300" : "bg-yellow-900/30 border-b border-yellow-500/20 text-yellow-300"}`}>
      <span>
        {trialDaysLeft === 0
          ? "⚠️ Seu trial expirou. Alguns recursos estão bloqueados."
          : `⏳ Trial gratuito: ${trialDaysLeft} dia${trialDaysLeft !== 1 ? "s" : ""} restante${trialDaysLeft !== 1 ? "s" : ""}`}
      </span>
      <button
        onClick={() => window.open("mailto:contato@sinalverde.ia.br?subject=Upgrade Radar Eleitoral", "_blank")}
        className="ml-4 rounded border border-current px-2 py-0.5 hover:opacity-80"
      >
        Falar com consultor →
      </button>
    </div>
  );
}
