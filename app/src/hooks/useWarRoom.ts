import { useState, useEffect, useCallback } from "react";
import { supabase } from "~/lib/supabase";
import { useCampanha } from "./useCampanha";
import { useScores } from "./useScores";

interface WarRoomKPI {
  label: string;
  value: string;
  delta: string;
  positive: boolean;
}

interface Alerta {
  id: string;
  severidade: "critico" | "alto" | "medio" | "info";
  titulo: string;
  tempo: string;
  tema: string;
}

interface WarRoomData {
  scoreVitoria: number;
  metaEleitoral: { total: number; atual: number; percentual: number };
  kpis: WarRoomKPI[];
  alertas: Alerta[];
  topTerritorios: Array<{
    municipio: string;
    uf: string;
    ioc: number;
    iat: number;
    cvp: number;
    prioridade: string;
  }>;
}

function numberValue(value: unknown, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function parseObject(value: unknown): Record<string, any> {
  if (!value) return {};
  if (typeof value === "object") return value as Record<string, any>;
  try {
    return JSON.parse(String(value)) as Record<string, any>;
  } catch {
    return {};
  }
}

export function useWarRoom() {
  const { campanha, loading: loadingCampanha, error: errorCampanha } = useCampanha();
  const { scores, medias, loading: loadingScores } = useScores({
    campanhaId: campanha?.id ?? null,
    limit: 20,
    orderBy: "score_prioridade",
  });
  const [resumo, setResumo] = useState<Record<string, any> | null>(null);
  const [alertas, setAlertas] = useState<Alerta[]>([]);
  const [territoryCount, setTerritoryCount] = useState(0);
  const [loadingResumo, setLoadingResumo] = useState(true);

  // Buscar resumo do município (materialized view)
  useEffect(() => {
    if (!campanha) {
      setResumo(null);
      setTerritoryCount(0);
      setLoadingResumo(false);
      return;
    }

    async function fetchResumo() {
      try {
        const campanhaAtual = campanha as NonNullable<typeof campanha>;
        const [
          { data: resumoRows },
          { count: scoreCount },
        ] = await Promise.all([
          supabase
            .from("mv_resumo_municipio")
            .select("*")
            .eq("sg_uf", campanhaAtual.sg_uf)
            .order("total_votos", { ascending: false })
            .limit(5),
          supabase
            .from("scores_territoriais")
            .select("id", { count: "exact", head: true })
            .eq("campanha_id", campanhaAtual.id),
        ]);

        const totais = (resumoRows ?? []).reduce(
          (acc: { eleitores: number; zonas: number; locais: number }, m: any) => ({
            eleitores: acc.eleitores + numberValue(m.total_votos),
            zonas: acc.zonas + numberValue(m.total_zonas),
            locais: acc.locais + numberValue(m.total_secoes),
          }),
          { eleitores: 0, zonas: 0, locais: 0 }
        );
        setResumo(totais);

        setTerritoryCount(scoreCount ?? 0);
      } catch (e) {
        console.error("Erro fetchResumo:", e);
      } finally {
        setLoadingResumo(false);
      }
    }
    fetchResumo();
  }, [campanha]);

  // Buscar alertas recentes (recomendações tipo=risco com prioridade alta)
  useEffect(() => {
    if (!campanha) return;

    async function fetchAlertas() {
      try {
        const { data } = await supabase
          .from("recomendacoes")
          .select("*")
          .eq("campanha_id", campanha!.id)
          .order("created_at", { ascending: false })
          .limit(5);

        if (data) {
          setAlertas(
            data.map((r: any) => {
              const priority = r.conteudo?.prioridade || "media";
              return {
                id: r.id,
                severidade: priority === "critica" ? "critico" : priority === "alta" ? "alto" : "medio",
                titulo: r.titulo ?? r.conteudo?.titulo ?? r.conteudo?.descricao?.substring(0, 80) ?? "Recomendação",
                tempo: tempoRelativo(r.created_at),
                tema: r.tipo?.toUpperCase() ?? "GERAL",
              };
            })
          );
        }
      } catch (e) {
        console.error("Erro fetchAlertas:", e);
      }
    }
    fetchAlertas();
  }, [campanha]);

  const [situacaoDiaria, setSituacaoDiaria] = useState<any>(null);
  const [decisoes, setDecisoes] = useState<any[]>([]);

  const loadWarRoomEntities = useCallback(async () => {
    if (!campanha) return;
    const [resSituacao, resDecisoes] = await Promise.all([
      (supabase as any).from("situacao_diaria").select("*").eq("campanha_id", campanha!.id).order("data", { ascending: false }).limit(1).single(),
      (supabase as any).from("decisoes").select("*").eq("campanha_id", campanha!.id).order("decidido_em", { ascending: false }).limit(20)
    ]);
    
    if (!resSituacao.error && resSituacao.data) {
      setSituacaoDiaria(resSituacao.data);
    }
    if (!resDecisoes.error && resDecisoes.data) {
      setDecisoes(resDecisoes.data);
    }
  }, [campanha]);

  useEffect(() => {
    loadWarRoomEntities();
  }, [loadWarRoomEntities]);

  // Construir payload consolidado
  const loading = loadingCampanha || loadingScores || loadingResumo;

  const topTerritorios = scores.slice(0, 8).map((s) => ({
    municipio:
      parseObject(s.explicacao).nm_municipio ||
      `Município ${s.cd_municipio}`,
    uf: s.sg_uf,
    ioc: s.ioc,
    iat: s.iat,
    cvp: s.cvp,
    prioridade: s.classificacao ?? "media",
  }));

  // Score de vitória = média ponderada dos top territórios
  const scoreVitoria = medias?.prioridade ?? 0;

  // Sem apuracao da campanha: nunca inferir votos atuais por orcamento ou score.
  const metaTotal = 0;
  const metaAtual = 0;

  const data: WarRoomData = {
    scoreVitoria,
    metaEleitoral: {
      total: metaTotal,
      atual: metaAtual,
      percentual: metaTotal > 0 ? (metaAtual / metaTotal) * 100 : 0,
    },
    kpis: buildKPIs(medias, resumo, alertas.length, territoryCount || scores.length),
    alertas,
    topTerritorios,
  };

  return { data, campanha, loading, error: errorCampanha, situacaoDiaria, decisoes, refreshData: loadWarRoomEntities };
}

function buildKPIs(
  medias: Record<string, number> | null,
  resumo: Record<string, number> | null,
  alertasAtivos: number,
  territoriosAtivos: number
): WarRoomKPI[] {
  return [
    {
      label: "ELEITORES ALCANCE",
      value: resumo ? formatCompact(resumo.eleitores) : "—",
      delta: "",
      positive: true,
    },
    {
      label: "TERRITÓRIOS ATIVOS",
      value: territoriosAtivos ? String(territoriosAtivos) : "—",
      delta: "",
      positive: true,
    },
    {
      label: "IOC MÉDIO",
      value: medias ? medias.ioc.toFixed(1) : "—",
      delta: "",
      positive: (medias?.ioc ?? 0) >= 60,
    },
    {
      label: "CVP MÉDIO",
      value: medias ? `R$ ${medias.cvp.toFixed(2)}` : "—",
      delta: "",
      positive: (medias?.cvp ?? 999) < 5,
    },
    {
      label: "RISCO MÉDIO",
      value: medias ? medias.risco.toFixed(1) : "—",
      delta: "",
      positive: (medias?.risco ?? 100) < 40,
    },
    {
      label: "ALERTAS ATIVOS",
      value: String(alertasAtivos),
      delta: "",
      positive: alertasAtivos === 0,
    },
  ];
}

function formatCompact(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}K`;
  return String(n);
}

function tempoRelativo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.floor(diff / 60000);
  if (min < 60) return `${min}min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h}h`;
  return `${Math.floor(h / 24)}d`;
}
