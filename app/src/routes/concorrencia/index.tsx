import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Crosshair, Database, RefreshCw } from "lucide-react";
import { useCampanha } from "~/hooks/useCampanha";
import { supabase } from "~/lib/supabase";

interface CompetitorTerm {
  id: string;
  term: string;
  is_active: boolean;
}

interface Mention {
  monitored_term_id: string | null;
  source_name: string;
  source_url: string;
  title: string;
  published_at: string | null;
  collected_at: string | null;
  reputational_risk: number;
}

function RadarConcorrenciaPage() {
  const { campanha, loading: loadingCampaign, error: campaignError } = useCampanha();
  const [terms, setTerms] = useState<CompetitorTerm[]>([]);
  const [mentions, setMentions] = useState<Mention[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!campanha?.id) {
      setTerms([]);
      setMentions([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const client = supabase as any;
      const [termResult, mentionResult] = await Promise.all([
        client
          .from("monitored_terms")
          .select("id,term,is_active")
          .eq("campaign_id", campanha.id)
          .eq("term_type", "concorrente")
          .order("term"),
        client
          .from("reputation_mentions")
          .select(
            "monitored_term_id,source_name,source_url,title,published_at,collected_at,reputational_risk",
          )
          .eq("campaign_id", campanha.id)
          .order("collected_at", { ascending: false })
          .limit(200),
      ]);

      if (termResult.error) throw termResult.error;
      if (mentionResult.error) throw mentionResult.error;
      setTerms(termResult.data ?? []);
      setMentions(mentionResult.data ?? []);
    } catch (cause: any) {
      setTerms([]);
      setMentions([]);
      setError(cause?.message ?? "Falha ao consultar monitoramento real de concorrentes.");
    } finally {
      setLoading(false);
    }
  }, [campanha?.id]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  if (loadingCampaign || loading) {
    return (
      <div className="h-[calc(100vh-6rem)] flex items-center justify-center">
        <RefreshCw className="w-7 h-7 text-primary animate-spin" />
      </div>
    );
  }

  if (!campanha) {
    return (
      <div className="border border-warning/40 bg-[#0E0E0E] p-8 text-center">
        <AlertTriangle className="w-8 h-8 text-warning mx-auto mb-3" />
        <h1 className="text-warning font-bold uppercase">Campanha real nao encontrada</h1>
        <p className="text-xs text-outline mt-2">{campaignError}</p>
      </div>
    );
  }

  const mentionsByTerm = new Map<string, Mention[]>();
  for (const mention of mentions) {
    if (!mention.monitored_term_id) continue;
    const current = mentionsByTerm.get(mention.monitored_term_id) ?? [];
    current.push(mention);
    mentionsByTerm.set(mention.monitored_term_id, current);
  }

  return (
    <div className="space-y-5">
      <header className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <Crosshair className="w-6 h-6 text-primary" />
          <div>
            <h1 className="text-headline-md text-on-surface uppercase">Radar de Concorrencia</h1>
            <p className="text-[10px] text-outline font-mono uppercase mt-1">
              Somente termos cadastrados e mencoes coletadas da campanha
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void refresh()}
          className="flex items-center gap-2 border border-primary px-4 py-2 text-xs font-bold text-primary uppercase hover:bg-primary hover:text-background"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Atualizar
        </button>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="border border-surface-border bg-[#0E0E0E] p-4">
          <p className="text-[10px] text-outline uppercase">Concorrentes cadastrados</p>
          <p className="text-2xl text-primary font-bold font-mono mt-1">{terms.length}</p>
        </div>
        <div className="border border-surface-border bg-[#0E0E0E] p-4">
          <p className="text-[10px] text-outline uppercase">Mencoes coletadas</p>
          <p className="text-2xl text-primary font-bold font-mono mt-1">{mentions.length}</p>
        </div>
        <div className="border border-surface-border bg-[#0E0E0E] p-4">
          <p className="text-[10px] text-outline uppercase">Fontes identificadas</p>
          <p className="text-2xl text-primary font-bold font-mono mt-1">
            {new Set(mentions.map((mention) => mention.source_name)).size}
          </p>
        </div>
      </div>

      {error && (
        <div className="border border-critical/50 bg-critical/10 p-4 text-xs text-critical">
          {error}
        </div>
      )}

      {terms.length === 0 ? (
        <div className="border border-warning/30 bg-[#0E0E0E] p-8 text-center">
          <Database className="w-8 h-8 text-warning mx-auto mb-3" />
          <h2 className="text-sm text-warning font-bold uppercase">Sem concorrentes monitorados</h2>
          <p className="text-xs text-outline mt-2">
            Cadastre termos do tipo concorrente e execute a coleta. Nenhum adversario ficticio sera exibido.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {terms.map((term) => {
            const termMentions = mentionsByTerm.get(term.id) ?? [];
            const latest = termMentions[0];
            const maxRisk = termMentions.reduce(
              (maximum, mention) => Math.max(maximum, Number(mention.reputational_risk ?? 0)),
              0,
            );

            return (
              <article key={term.id} className="border border-surface-border bg-[#0E0E0E] p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-sm text-on-surface font-bold">{term.term}</h2>
                    <p className="text-[10px] text-outline uppercase mt-1">
                      {term.is_active ? "Monitoramento ativo" : "Monitoramento pausado"}
                    </p>
                  </div>
                  <span className="border border-primary/30 px-2 py-1 text-[10px] text-primary font-mono">
                    {termMentions.length} mencoes
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 mt-4">
                  <div className="border border-surface-border p-3">
                    <p className="text-[9px] text-outline uppercase">Risco maximo coletado</p>
                    <p className="text-lg font-bold text-on-surface font-mono mt-1">{maxRisk}/10</p>
                  </div>
                  <div className="border border-surface-border p-3">
                    <p className="text-[9px] text-outline uppercase">Ultima coleta</p>
                    <p className="text-xs text-on-surface font-mono mt-2">
                      {latest?.collected_at
                        ? new Date(latest.collected_at).toLocaleString("pt-BR")
                        : "Sem coleta"}
                    </p>
                  </div>
                </div>

                {latest && (
                  <a
                    href={latest.source_url}
                    target="_blank"
                    rel="noreferrer"
                    className="block mt-4 border-l-2 border-primary pl-3 text-xs text-on-surface hover:text-primary"
                  >
                    <span className="block text-[9px] text-outline uppercase mb-1">
                      {latest.source_name}
                    </span>
                    {latest.title}
                  </a>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

export const Route = createFileRoute("/concorrencia/")({
  component: RadarConcorrenciaPage,
});
