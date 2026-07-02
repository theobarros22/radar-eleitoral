import { useMemo } from "react";
import { useCampaignContext } from "~/campaign/CampaignProvider";
import { usePlatformAdmin } from "~/hooks/usePlatformAdmin";

// Features controladas pelo plano
export type PlanFeature =
  | "mapa_calor_completo"      // zonas desfocadas no trial
  | "recomendacoes_ia"         // truncadas no trial
  | "analise_concorrencia"     // bloqueada no trial
  | "exportar_relatorio"       // bloqueada no trial
  | "historico_completo"       // só últimos 7 dias no trial
  | "facebook_feed"            // visível mas limitado
  | "simulador_cenarios"       // bloqueado no trial
  | "copilot";                 // bloqueado no trial

export type PlanAccess = "full" | "partial" | "blocked";

const TRIAL_RULES: Record<PlanFeature, PlanAccess> = {
  mapa_calor_completo:   "partial",
  recomendacoes_ia:      "partial",
  analise_concorrencia:  "blocked",
  exportar_relatorio:    "blocked",
  historico_completo:    "partial",
  facebook_feed:         "partial",
  simulador_cenarios:    "blocked",
  copilot:               "blocked",
};

export function usePlanGate(feature: PlanFeature) {
  const { campanha } = useCampaignContext();
  const { isPlatformAdmin } = usePlatformAdmin();

  return useMemo(() => {
    // ADM sempre tem acesso total
    if (isPlatformAdmin) return { access: "full" as PlanAccess, isBlocked: false, isPartial: false, trialDaysLeft: null };

    const plano = (campanha as any)?.plano ?? "trial";
    const trialFim = (campanha as any)?.trial_fim ? new Date((campanha as any).trial_fim) : null;
    const trialExpirado = trialFim ? new Date() > trialFim : false;

    const diasRestantes = trialFim
      ? Math.max(0, Math.ceil((trialFim.getTime() - Date.now()) / 86400000))
      : null;

    // Trial expirado → tudo bloqueado
    if (plano === "trial" && trialExpirado) {
      return { access: "blocked" as PlanAccess, isBlocked: true, isPartial: false, trialDaysLeft: 0 };
    }

    // Plano pago → acesso total
    if (plano === "basic" || plano === "pro") {
      return { access: "full" as PlanAccess, isBlocked: false, isPartial: false, trialDaysLeft: null };
    }

    // Trial ativo → aplicar regras
    const access = TRIAL_RULES[feature];
    return {
      access,
      isBlocked: access === "blocked",
      isPartial: access === "partial",
      trialDaysLeft: diasRestantes,
    };
  }, [campanha, feature, isPlatformAdmin]);
}
