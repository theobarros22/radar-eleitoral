import { useState, useEffect } from "react";
import { supabase } from "~/lib/supabase";
import type { TemaTerritorial } from "~/lib/temas";

export interface NoticiaLocal {
  id: string;
  titulo: string;
  resumo: string;
  fonte: string;
  url: string;
  tema: TemaTerritorial;
  sentimento: "positivo" | "negativo" | "neutro";
  urgencia: number;
  bairro: string;
  lat: number;
  lng: number;
  dataPublicacao: string;
}



export function useInteligencia(campanhaId: string | null, sgUf: string | null, refreshTrigger?: number) {
  const [noticias, setNoticias] = useState<NoticiaLocal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!campanhaId) {
      setNoticias([]);
      setLoading(false);
      return;
    }

    async function fetchNoticias() {
      try {
        setLoading(true);
        const { data, error: err } = await (supabase as any)
          .from("inteligencia_territorial")
          .select("*")
          .eq("campanha_id", campanhaId)
          .eq("ativo", true)
          .order("urgencia", { ascending: false });

        if (err) throw err;

        if (data && data.length > 0) {
          const formatted: NoticiaLocal[] = data.map((n: any) => ({
            id: n.id,
            titulo: n.titulo,
            resumo: n.resumo ?? "",
            fonte: n.fonte ?? "Desconhecido",
            url: n.url_fonte ?? "#",
            tema: n.tema === "cultura_lazer" ? "cultura_lazer" : (n.tema as any),
            sentimento: n.sentimento ?? "neutro",
            urgencia: n.urgencia ?? 5,
            bairro: n.bairro ?? "Geral",
            lat: n.latitude ? Number(n.latitude) : -22.92,
            lng: n.longitude ? Number(n.longitude) : -42.90,
            dataPublicacao: n.data_publicacao
              ? new Date(n.data_publicacao).toISOString().split("T")[0]
              : new Date(n.criado_em).toISOString().split("T")[0],
          }));
          setNoticias(formatted);
        } else {
          setNoticias([]);
        }
      } catch (e: any) {
        console.error("Erro useInteligencia:", e);
        setError(e.message ?? "Erro ao buscar inteligência territorial");
        setNoticias([]);
      } finally {
        setLoading(false);
      }
    }
    fetchNoticias();
  }, [campanhaId, sgUf, refreshTrigger]);

  return { noticias, loading, error };
}
