import { useCampaignContext } from "~/campaign/CampaignProvider";
import type { Database } from "~/lib/database.types";

export type Campanha = Database["public"]["Tables"]["campanhas"]["Row"] & {
  nm_municipio?: string | null;
  url_foto?: string | null;
  links_redes?: any;
};

export function useCampanha() {
  const { campanha, loading, error } = useCampaignContext();
  return { campanha: campanha as Campanha | null, loading, error };
}
