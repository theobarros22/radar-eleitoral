import { useCallback, useEffect, useState } from "react";
import { supabase } from "~/lib/supabase";
import { useCampanha } from "~/hooks/useCampanha";
import {
  calcConfidenceScore,
  type FactorItem,
  type PriorityLevel,
  type TerritoryScore,
} from "~/lib/scores";
import { DATA_SOURCES, type DataSource } from "~/lib/dataQuality";

type JsonObject = Record<string, any>;

export interface TerritorioReal extends TerritoryScore {
  scoreId: string;
  campaignId: string;
  municipalityCode: number;
  zone: number | null;
  ioc: number;
  iat: number;
  cvp: number;
  risk: number;
  competition: number;
  classification: string;
  votes: number;
  voters: number;
  population: number | null;
  explanation: JsonObject;
  dataSources: DataSource[];
  localIssues: Array<{
    id: string;
    theme: string;
    title: string;
    summary: string;
    urgency: number;
    sentiment: string;
    neighborhood: string | null;
  }>;
  recommendations: Array<{ id: string; title: string; action: string; type: string }>;
}

function numberValue(value: unknown, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function parseObject(value: unknown): JsonObject {
  if (!value) return {};
  if (typeof value === "object") return value as JsonObject;
  try {
    return JSON.parse(String(value)) as JsonObject;
  } catch {
    return {};
  }
}

function priorityLevel(score: number): PriorityLevel {
  if (score >= 80) return "Alta";
  if (score >= 60) return "Média";
  return "Baixa";
}

function recommendedAction(level: PriorityLevel, name: string) {
  if (level === "Alta") return `Priorizar ${name} com presença territorial e mídia segmentada.`;
  if (level === "Média") return `Testar mensagem e mídia em ${name} antes de ampliar investimento.`;
  return `Monitorar ${name} e preservar orçamento até novos sinais de oportunidade.`;
}

function sourceList(hasVerifiedTse: boolean, hasIbge: boolean, hasIssues: boolean): DataSource[] {
  const sources: DataSource[] = [];
  if (hasVerifiedTse) sources.push(DATA_SOURCES.tse);
  if (hasIbge) sources.push(DATA_SOURCES.ibge);
  if (hasIssues) sources.push(DATA_SOURCES.midiaLocal);
  return sources;
}

function factors(
  score: { ioc: number; iat: number; risco: number; concorrencia: number; prioridade: number },
  explanation: JsonObject
): { opportunity: FactorItem[]; risk: FactorItem[] } {
  return {
    opportunity: [
      {
        label: "Oportunidade de comunicação",
        value: score.ioc,
        weight: 0.35,
        description: "Índice calculado pelo motor territorial.",
      },
      {
        label: "Afinidade territorial",
        value: score.iat,
        weight: 0.3,
        description: "Compatibilidade entre campanha e território.",
      },
      {
        label: "Histórico eleitoral",
        value: numberValue(explanation.taxaPartido, score.iat),
        weight: 0.2,
        description: "Força eleitoral observada nos dados disponíveis.",
      },
      {
        label: "Prioridade consolidada",
        value: score.prioridade,
        weight: 0.15,
        description: "Resultado consolidado do motor de scores.",
      },
    ],
    risk: [
      {
        label: "Risco territorial",
        value: score.risco,
        weight: 0.45,
        description: "Risco consolidado calculado para o território.",
      },
      {
        label: "Concorrência observável",
        value: score.concorrencia,
        weight: 0.35,
        description: "Pressão estimada de concorrentes no território.",
      },
      {
        label: "Custo por voto potencial",
        value: Math.min(100, numberValue(explanation.cvp_normalizado, 50)),
        weight: 0.2,
        description: "Eficiência financeira estimada pelo motor.",
      },
    ],
  };
}

export function useTerritoriosReais(limit = 100) {
  const { campanha, loading: loadingCampaign, error: campaignError } = useCampanha();
  const [territorios, setTerritorios] = useState<TerritorioReal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!campanha?.id) {
      setTerritorios([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const client = supabase as any;
      const [scoresResult, campaignTerritoriesResult, ibgeResult, issuesResult, recommendationsResult, correspondenceResult] =
        await Promise.all([
          client
            .from("scores_territoriais")
            .select("*")
            .eq("campanha_id", campanha.id)
            .order("score_prioridade", { ascending: false })
            .limit(limit),
          client.from("campanha_territorios").select("*").eq("campanha_id", campanha.id),
          client.from("ibge_municipios").select("*").eq("sg_uf", campanha.sg_uf),
          client
            .from("inteligencia_territorial")
            .select("*")
            .eq("campanha_id", campanha.id)
            .order("urgencia", { ascending: false }),
          client
            .from("recomendacoes")
            .select("*")
            .eq("campanha_id", campanha.id)
            .order("created_at", { ascending: false }),
          client
            .from("municipios_correspondencia")
            .select("cd_municipio_tse, cd_municipio_ibge, nm_municipio")
            .eq("sg_uf", campanha.sg_uf),
        ]);

      if (scoresResult.error) throw scoresResult.error;

      const campaignTerritories = campaignTerritoriesResult.data ?? [];
      const municipalities = ibgeResult.data ?? [];
      const issues = issuesResult.data ?? [];
      const recommendations = recommendationsResult.data ?? [];
      const correspondences = correspondenceResult?.data ?? [];

      const names = new Map<string, string>();
      const populations = new Map<string, number>();
      const tseToIbge = new Map<string, string>();

      // Populate names and TSE-IBGE mapping using municipios_correspondencia (authoritative)
      correspondences.forEach((row: any) => {
        const tse = row.cd_municipio_tse ? String(row.cd_municipio_tse) : null;
        const ibge = row.cd_municipio_ibge ? String(row.cd_municipio_ibge) : null;
        if (tse && row.nm_municipio) {
          names.set(tse, row.nm_municipio);
        }
        if (tse && ibge) {
          tseToIbge.set(tse, ibge);
        }
      });

      // Maintain legacy population mapping using IBGE code
      municipalities.forEach((row: any) => {
        const code = String(row.cd_municipio_ibge ?? row.cd_municipio ?? row.id);
        const population = numberValue(row.populacao ?? row.populacao_estimada, 0);
        if (population) populations.set(code, population);
      });

      const enriched = (scoresResult.data ?? [])
        // Score sem fonte eleitoral oficial declarada não pode ser apresentado como real.
        .filter((row: any) => {
          const source = String(parseObject(row.explicacao).fonte ?? parseObject(row.explicacao).source ?? "").toLowerCase();
          return source.includes("tse") && !source.includes("proxy");
        })
        .map((row: any): TerritorioReal => {
        const explanation = parseObject(row.explicacao);
        const code = String(row.cd_municipio);
        const municipality = names.get(code) ?? explanation.nm_municipio ?? `Município ${code}`;
        const zone = row.nr_zona == null ? null : numberValue(row.nr_zona);
        const name = zone ? `${municipality} - Zona ${zone}` : municipality;
        const localIssues: TerritorioReal["localIssues"] = issues
          .filter((issue: any) => {
            const issueCode = issue.cd_municipio == null ? null : String(issue.cd_municipio);
            return issueCode ? issueCode === code : issue.municipio === municipality;
          })
          .map((issue: any) => ({
            id: String(issue.id),
            theme: String(issue.tema ?? "território"),
            title: String(issue.titulo ?? "Sinal territorial"),
            summary: String(issue.resumo ?? ""),
            urgency: numberValue(issue.urgencia),
            sentiment: String(issue.sentimento ?? "neutro"),
            neighborhood: issue.bairro ?? null,
          }));
        const localRecommendations = recommendations
          .filter((item: any) => !item.cd_municipio || String(item.cd_municipio) === code)
          .map((item: any) => ({
            id: String(item.id),
            title: String(item.titulo ?? item.tipo ?? "Recomendação"),
            action: String(item.acao_recomendada ?? item.descricao ?? item.recomendacao ?? ""),
            type: String(item.tipo ?? "estratégica"),
          }));

        const ioc = numberValue(row.ioc);
        const iat = numberValue(row.iat);
        const risk = numberValue(row.risco);
        const competition = numberValue(row.concorrencia);
        const priority = numberValue(row.score_prioridade);
        const level = priorityLevel(priority);
        const declaredSource = String(explanation.fonte ?? explanation.source ?? "").toLowerCase();
        const hasVerifiedTse = declaredSource.includes("tse") && !declaredSource.includes("proxy");

        // Population checks via mapped IBGE code
        const ibgeCode = tseToIbge.get(code);
        const hasPopulation = ibgeCode ? populations.has(ibgeCode) : false;
        const popValue = ibgeCode ? (populations.get(ibgeCode) ?? null) : null;

        const sources = sourceList(hasVerifiedTse, hasPopulation, localIssues.length > 0);
        const confidence = calcConfidenceScore({
          sourceCount: sources.length,
          dataRecency: localIssues.length ? 85 : 65,
          sourceQuality: 85,
          sourceConsistency: 75,
          coverageCompleteness: hasPopulation ? 80 : 55,
          hasRealData: hasVerifiedTse,
        });
        const scoreFactors = factors({ ioc, iat, risco: risk, concorrencia: competition, prioridade: priority }, explanation);
        const themes = [...new Set<string>(localIssues.map((issue) => issue.theme))];
        const primaryTheme = themes[0] ?? explanation.tema_principal ?? "A definir por inteligência territorial";

        return {
          id: String(row.id),
          scoreId: String(row.id),
          campaignId: campanha.id,
          municipalityCode: numberValue(row.cd_municipio),
          zone,
          name,
          state: String(row.sg_uf ?? campanha.sg_uf),
          municipality,
          region: zone ? `Zona ${zone}` : "Municipal",
          ioc,
          iat,
          cvp: numberValue(row.cvp),
          risk,
          competition,
          classification: String(row.classificacao ?? "observar").toUpperCase(),
          votes: hasVerifiedTse ? numberValue(explanation.votos_total) : 0,
          voters: hasVerifiedTse ? numberValue(explanation.total_eleitores) : 0,
          population: popValue,
          explanation,
          opportunityScore: ioc,
          riskScore: risk,
          thematicAffinityScore: iat,
          competitorScore: competition,
          executionScore: numberValue(explanation.score_execucao, priority),
          priorityScore: priority,
          priorityLevel: level,
          confidenceScore: confidence.confidenceScore,
          confidenceLevel: confidence.confidenceLevel,
          primaryTheme,
          secondaryThemes: themes.slice(1, 4),
          recommendedAction: localRecommendations[0]?.action || recommendedAction(level, name),
          topCompetitor: undefined,
          sources: sources.map((source) => source.name),
          dataSources: sources,
          lastUpdated: row.calculado_em
            ? new Date(row.calculado_em).toLocaleDateString("pt-BR")
            : "Não informado",
          dataNote: hasVerifiedTse
            ? "Score analitico com historico TSE declarado; nao representa previsao eleitoral."
            : "Score/proxy sem fonte TSE validada; nao usar como dado factual de votos.",
          opportunityFactors: scoreFactors.opportunity,
          riskFactors: scoreFactors.risk,
          localIssues,
          recommendations: localRecommendations,
        };
      });

      setTerritorios(enriched);
    } catch (cause: any) {
      setTerritorios([]);
      setError(cause?.message ?? "Erro ao carregar territórios reais");
    } finally {
      setLoading(false);
    }
  }, [campanha?.id, campanha?.sg_uf, limit]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return {
    campanha,
    territorios,
    topTerritory: territorios[0] ?? null,
    loading: loadingCampaign || loading,
    error: campaignError || error,
    refresh,
  };
}
