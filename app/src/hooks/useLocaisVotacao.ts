import { useState, useEffect } from "react";
import { supabase } from "~/lib/supabase";

export interface LocalVotacaoEnriquecido {
  id: string | number;
  nome: string;
  bairro: string;
  lat: number;
  lng: number;
  nr_zona: number | null;
  eleitores: number;
  ioc: number | null;
  iat: number | null;
  cvp: number | null;
  risco: number | null;
  score: number | null;
  classificacao: "OURO" | "PRATA" | "BRONZE" | "OBSERVAR" | "NENHUM";
  status_score: "calculado" | "not_calculated" | "insufficient_data" | "legacy_unvalidated" | "manual" | "processing" | "error";
}

function classificar(score: number | null): "OURO" | "PRATA" | "BRONZE" | "OBSERVAR" | "NENHUM" {
  if (score === null) return "NENHUM";
  if (score >= 80) return "OURO";
  if (score >= 60) return "PRATA";
  if (score >= 40) return "BRONZE";
  return "OBSERVAR";
}

export function useLocaisVotacao(campanhaId: string | null, sgUf: string | null, nmMunicipio?: string | null) {
  const [locais, setLocais] = useState<LocalVotacaoEnriquecido[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchLocais() {
      try {
        setLoading(true);
        const uf = sgUf ?? "SP";

        // 1) Se tem campanha, tentar scores reais v0 (scores_territoriais)
        let scores = [];
        if (campanhaId) {
          const { data } = await (supabase as any)
            .from("scores_territoriais")
            .select("*")
            .eq("campanha_id", campanhaId)
            .order("score_prioridade", { ascending: false });
          if (data && data.length) {
            scores = data;
          }
        }

        let locaisDb: any[] = [];
        let scorePorZona = new Map<any, any>();

        if (scores.length > 0) {
          const zonas = [...new Set(scores.map((s: any) => s.nr_zona).filter(Boolean))];
          for (const s of scores) {
            if (!scorePorZona.has(s.nr_zona)) scorePorZona.set(s.nr_zona, s);
          }

          if (zonas.length > 0) {
            const { data } = await (supabase as any)
              .from("tse_locais_votacao")
              .select("id,nm_local,nm_municipio,latitude,longitude,qtd_secoes,nr_zona")
              .eq("sg_uf", uf)
              .in("nr_zona", zonas)
              .not("latitude", "is", null);
            locaisDb = data || [];
          }
        } else if (nmMunicipio) {
          // Fallback: carregar locais do municipio para o mapa base funcionar
          const { data } = await (supabase as any)
            .from("tse_locais_votacao")
            .select("id,nm_local,nm_municipio,latitude,longitude,qtd_secoes,nr_zona")
            .eq("sg_uf", uf)
            .ilike("nm_municipio", nmMunicipio)
            .not("latitude", "is", null);
          locaisDb = data || [];
        }

        if (locaisDb.length > 0) {
          setLocais(locaisDb.map((l: any) => {
            const score = scorePorZona.get(l.nr_zona) ?? null;
            return {
              id: l.id, 
              nome: l.nm_local, 
              bairro: l.nm_municipio,
              lat: Number(l.latitude), 
              lng: Number(l.longitude),
              nr_zona: l.nr_zona,
              eleitores: l.qtd_secoes ? l.qtd_secoes * 400 : 3000,
              ioc: score?.ioc ?? null, 
              iat: score?.iat ?? null, 
              cvp: score?.cvp ?? null,
              risco: score?.risco ?? null, 
              score: score?.score_prioridade ?? null,
              classificacao: score?.score_prioridade ? (score.classificacao?.toUpperCase() as any) : "NENHUM",
              status_score: score ? (score.modelo_versao === 'territorial_v0' ? 'legacy_unvalidated' : 'calculado') : 'not_calculated',
            };
          }));
          setError(null);
        } else {
          setLocais([]);
          setError("Não foi possivel encontrar locais de votação para esta campanha/município.");
        }
      } catch (e: any) {
        console.error("Erro useLocaisVotacao:", e);
        setError(e.message);
        setLocais([]);
      } finally {
        setLoading(false);
      }
    }

    fetchLocais();
  }, [campanhaId, sgUf, nmMunicipio]);

  return { locais, loading, error };
}

