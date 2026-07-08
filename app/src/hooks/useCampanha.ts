import { useCampaignContext, type Campanha } from "~/campaign/CampaignProvider";

export type { Campanha };

// Delega para o CampaignProvider (contexto compartilhado) para que a campanha
// exibida em toda a aplicacao seja sempre a ATIVA selecionada pelo usuario
// (ver /campanhas), nao apenas a mais recentemente criada.
export function useCampanha() {
  const { campanha, loading, error } = useCampaignContext();
  return { campanha, loading, error };
}
