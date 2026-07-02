import { useState, useEffect } from "react";
import { supabase } from "~/lib/supabase";

export interface LocalVotacaoEnriquecido {
  id: string | number;
  nome: string;
  bairro: string;
  lat: number;
  lng: number;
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

export function useLocaisVotacao(campanhaId: string | null, sgUf: string | null) {
  const [locais, setLocais] = useState<LocalVotacaoEnriquecido[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchLocais() {
      try {
        setLoading(true);
        const uf = sgUf ?? "SP";

        // 1) Se tem campanha, tentar scores reais
        if (campanhaId) {
          const { data: scores } = await (supabase as any)
            .from("scores_territoriais")
            .select("*")
            .eq("campanha_id", campanhaId)
            .order("score_prioridade", { ascending: false });

          if (scores?.length) {
            const zonas = [...new Set((scores as any[]).map((s: any) => s.nr_zona).filter(Boolean))];
            // Indexa scores por zona (O(1) por local) em vez de .find() O(n) por local.
            const scorePorZona = new Map<any, any>();
            for (const s of scores as any[]) {
              if (!scorePorZona.has(s.nr_zona)) scorePorZona.set(s.nr_zona, s);
            }
            if (zonas.length > 0) {
              const { data: locaisDb } = await (supabase as any)
                .from("tse_locais_votacao")
                .select("id,nm_local,nm_municipio,latitude,longitude,qtd_secoes,nr_zona")
                .eq("sg_uf", uf)
                .in("nr_zona", zonas)
                .not("latitude", "is", null);

              if (locaisDb?.length) {
                setLocais((locaisDb as any[]).map((l: any) => {
                  const score = scorePorZona.get(l.nr_zona) ?? scores[0];
                  return {
                    id: l.id, nome: l.nm_local, bairro: l.nm_municipio,
                    lat: Number(l.latitude), lng: Number(l.longitude),
                    eleitores: l.qtd_secoes ? l.qtd_secoes * 400 : 3000,
                    ioc: score.ioc ?? null, iat: score.iat ?? null, cvp: score.cvp ?? null,
                    risco: score.risco ?? null, score: score.score_prioridade ?? null,
                    classificacao: score.score_prioridade ? (score.classificacao?.toUpperCase() as any) : "NENHUM",
                    status_score: score.modelo_versao === 'territorial_v0' ? 'legacy_unvalidated' : 'calculado',
                  };
                }));
                return;
              }
            }

            setLocais([]);
            setError("A campanha tem scores territoriais, mas ainda nao ha zonas eleitorais validas para exibir.");
            return;
          }

          setLocais([]);
          setError("Nenhum score territorial encontrado para esta campanha.");
          return;
        }

        setLocais([]);
        setError("Nenhuma campanha ativa encontrada para carregar locais de votacao.");
      } catch (e: any) {
        console.error("Erro useLocaisVotacao:", e);
        setError(e.message);
        setLocais([]);
      } finally {
        setLoading(false);
      }
    }

    fetchLocais();
  }, [campanhaId, sgUf]);

  return { locais, loading, error };
}
