import { useState, useEffect } from "react";
import { supabase } from "~/lib/supabase";

export interface POI {
  id: string;
  nome: string;
  categoria: string;
  lat: number;
  lng: number;
  tags?: Record<string, any>;
}

export function usePois(sgUf: string | null, municipio: string | null) {
  const [pois, setPois] = useState<POI[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!sgUf || !municipio) {
      setPois([]);
      setLoading(false);
      return;
    }

    async function fetchPois() {
      try {
        setLoading(true);
        setError(null);
        
        // Contrato poi_osm: cd_municipio no padrao IBGE. Resolver o codigo UMA vez
        // via municipios_correspondencia (ilike sem % = igualdade case-insensitive).
        const { data: municipioData, error: municipioError } = await (supabase as any)
          .from("municipios_correspondencia")
          .select("cd_municipio_ibge")
          .eq("sg_uf", sgUf)
          .ilike("nm_municipio", municipio)
          .limit(1)
          .maybeSingle();

        if (municipioError || !municipioData?.cd_municipio_ibge) {
          const msg = "Municipio base dos POIs nao encontrado: " + (municipioError?.message ?? municipio);
          console.error(msg);
          setError(msg);
          setPois([]);
          setLoading(false);
          return;
        }

        const { data, error: fetchError } = await (supabase as any)
          .from("poi_osm")
          .select("*")
          .eq("sg_uf", sgUf)
          .eq("cd_municipio", String(municipioData.cd_municipio_ibge))
          .limit(1000);

        if (fetchError) {
          console.error("Erro critico ao buscar POIs na tabela poi_osm:", fetchError.message);
          setError(fetchError.message);
          setPois([]);
          setLoading(false);
          return;
        }

        if (data) {
          if (data.length === 0) {
            setError("Nenhum Ponto de Interesse (POI) registrado para este municipio.");
          }
          // Contrato canonico poi_osm: latitude/longitude, sem fallback de nomes alternativos.
          setPois(data.map((d: any) => ({
            id: String(d.id),
            nome: d.nome ?? "POI sem nome",
            categoria: d.categoria,
            lat: Number(d.latitude),
            lng: Number(d.longitude),
            tags: d.tags ?? {}
          })));
        }
      } catch (err: any) {
        console.error("Erro critico POI:", err);
        setError(err.message || "Erro desconhecido ao carregar POIs");
        setPois([]);
      } finally {
        setLoading(false);
      }
    }

    fetchPois();
  }, [sgUf, municipio]);

  return { pois, loading, error };
}
