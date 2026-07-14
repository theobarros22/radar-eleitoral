import { useState, useEffect } from "react";
import { supabase } from "~/lib/supabase";

export type IdeologiaZona = {
  sg_uf: string;
  cd_municipio: number;
  nr_zona: number;
  indice: number;
  classificacao: string;
  total_votos_zona: number;
};

export type IdeologiaMunicipio = {
  sg_uf: string;
  cd_municipio: number;
  nm_municipio: string;
  indice: number;
  classificacao: string;
  total_votos: number;
};

export function useEspectro(sg_uf: string | null, nm_municipio: string | null) {
  const [zonas, setZonas] = useState<IdeologiaZona[]>([]);
  const [municipio, setMunicipio] = useState<IdeologiaMunicipio | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!sg_uf) return;
    
    async function fetch() {
      setLoading(true);
      setError(null);
      try {
        let queryZonas = (supabase as any).from("vw_indice_ideologico_zona").select("*").eq("sg_uf", sg_uf);
        let queryMun = (supabase as any).from("vw_indice_ideologico_municipio").select("*").eq("sg_uf", sg_uf);

        if (nm_municipio) {
          queryMun = queryMun.ilike("nm_municipio", `%${nm_municipio}%`);
        }

        const [resZonas, resMun] = await Promise.all([queryZonas, queryMun]);

        if (resZonas.error) throw resZonas.error;
        if (resMun.error) throw resMun.error;

        setZonas(resZonas.data as IdeologiaZona[]);
        setMunicipio((resMun.data?.[0] as IdeologiaMunicipio) || null);
      } catch (err: any) {
        console.error("Erro ao carregar espectro ideológico:", err);
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }

    fetch();
  }, [sg_uf, nm_municipio]);

  return { zonas, municipio, loading, error };
}
