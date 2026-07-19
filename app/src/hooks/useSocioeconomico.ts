import { useEffect, useState } from "react";
import { supabase } from "~/lib/supabase";
import { useAuth } from "~/auth/AuthProvider";

export interface SocioeconomicoData {
  pib_per_capita: number;
  renda_media: number;
  populacao: number;
  densidade: number;
  faixa: "Elite Econômica" | "PIB Alto" | "PIB Médio" | "PIB Baixo";
}

export function useSocioeconomico(nmMunicipio: string | null, sgUf?: string | null) {
  const [data, setData] = useState<SocioeconomicoData | null>(null);
  const [loading, setLoading] = useState(true);
  const { session } = useAuth();

  useEffect(() => {
    async function fetchSocioeconomico() {
      if (!nmMunicipio) {
        setLoading(false);
        return;
      }

      setLoading(true);
      try {
        const userClient = supabase;
        
        // campanhas so guarda nm_municipio (nome), nunca teve cd_municipio_tse — resolver
        // por nome (+ UF quando disponivel, pra evitar colisao entre municipios homonimos).
        let query = (userClient as any)
          .from("municipios_correspondencia")
          .select("cd_municipio_ibge")
          .ilike("nm_municipio", nmMunicipio.trim());
        if (sgUf) query = query.eq("sg_uf", sgUf);

        const { data: correspondencia, error: corrErr } = await query.limit(1).maybeSingle();

        if (corrErr || !correspondencia?.cd_municipio_ibge) {
          console.warn(`Município IBGE não encontrado para: ${nmMunicipio}`);
          return;
        }

        const cdIbge = correspondencia.cd_municipio_ibge;

        // Fetch ibge_municipios
        const { data: ibgeMun, error: munErr } = await (userClient as any)
          .from("ibge_municipios")
          .select("populacao")
          .eq("cd_municipio_ibge", cdIbge)
          .maybeSingle();

        // Fetch ibge_indicadores
        const { data: ibgeInd, error: indErr } = await (userClient as any)
          .from("ibge_indicadores")
          .select("pib_per_capita, renda_media, densidade_demografica, populacao_estimada")
          .eq("cd_municipio_ibge", cdIbge)
          .order("ano", { ascending: false })
          .limit(1)
          .maybeSingle();

        if (indErr) throw indErr;

        const pibPc = ibgeInd?.pib_per_capita || 0;
        let faixa: SocioeconomicoData["faixa"] = "PIB Baixo";
        if (pibPc >= 100000) faixa = "Elite Econômica";
        else if (pibPc >= 50000) faixa = "PIB Alto";
        else if (pibPc >= 30000) faixa = "PIB Médio";

        setData({
          pib_per_capita: pibPc,
          renda_media: ibgeInd?.renda_media || 0,
          populacao: ibgeInd?.populacao_estimada || ibgeMun?.populacao || 0,
          densidade: ibgeInd?.densidade_demografica || 0,
          faixa,
        });
      } catch (err) {
        console.error("Erro ao buscar dados socioeconômicos:", err);
      } finally {
        setLoading(false);
      }
    }

    fetchSocioeconomico();
  }, [nmMunicipio, sgUf, session?.access_token]);

  return { data, loading };
}
