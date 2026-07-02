import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { Activity, AlertTriangle, Database, RefreshCw, Search } from "lucide-react";
import { useCampanha } from "~/hooks/useCampanha";
import { supabase } from "~/lib/supabase";

interface AuditQuery {
  id: string;
  created_at: string;
  user_message: string;
  primary_intent: string;
  answer_mode: string;
}

interface AuditResponse {
  query_id: string;
  executor_key: string;
  response_markdown: string;
  created_at: string;
}

function AuditoriaPage() {
  const { campanha, loading: campaignLoading, error: campaignError } = useCampanha();
  const [queries, setQueries] = useState<AuditQuery[]>([]);
  const [responses, setResponses] = useState<Record<string, AuditResponse>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const refresh = useCallback(async () => {
    if (!campanha?.id) {
      setQueries([]);
      setResponses({});
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const client = supabase as any;
      const queryResult = await client
        .from("diretor_ia_queries")
        .select("id,created_at,user_message,primary_intent,answer_mode")
        .eq("campanha_id", campanha.id)
        .order("created_at", { ascending: false })
        .limit(100);
      if (queryResult.error) throw queryResult.error;

      const queryRows = queryResult.data ?? [];
      setQueries(queryRows);
      if (!queryRows.length) {
        setResponses({});
        return;
      }

      const responseResult = await client
        .from("diretor_ia_responses")
        .select("query_id,executor_key,response_markdown,created_at")
        .in("query_id", queryRows.map((row: AuditQuery) => row.id));
      if (responseResult.error) throw responseResult.error;

      const byQuery: Record<string, AuditResponse> = {};
      for (const response of responseResult.data ?? []) byQuery[response.query_id] = response;
      setResponses(byQuery);
    } catch (cause: any) {
      setQueries([]);
      setResponses({});
      setError(cause?.message ?? "Falha ao carregar auditoria real.");
    } finally {
      setLoading(false);
    }
  }, [campanha?.id]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const filtered = queries.filter((query) => {
    const term = search.trim().toLowerCase();
    if (!term) return true;
    return [query.user_message, query.primary_intent, query.answer_mode]
      .some((value) => String(value ?? "").toLowerCase().includes(term));
  });

  if (campaignLoading || loading) {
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

  return (
    <div className="space-y-5">
      <header className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <Activity className="w-6 h-6 text-primary" />
          <div>
            <h1 className="text-headline-md text-on-surface uppercase">Auditoria do Diretor IA</h1>
            <p className="text-[10px] text-outline font-mono uppercase mt-1">
              Registros persistidos no Supabase, sem telemetria simulada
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
          <p className="text-[10px] text-outline uppercase">Consultas registradas</p>
          <p className="text-2xl text-primary font-bold font-mono mt-1">{queries.length}</p>
        </div>
        <div className="border border-surface-border bg-[#0E0E0E] p-4">
          <p className="text-[10px] text-outline uppercase">Respostas auditadas</p>
          <p className="text-2xl text-primary font-bold font-mono mt-1">{Object.keys(responses).length}</p>
        </div>
        <div className="border border-surface-border bg-[#0E0E0E] p-4">
          <p className="text-[10px] text-outline uppercase">Executores usados</p>
          <p className="text-2xl text-primary font-bold font-mono mt-1">
            {new Set(queries.map((query) => query.answer_mode)).size}
          </p>
        </div>
      </div>

      <label className="flex items-center gap-2 border border-surface-border bg-[#050505] px-3 py-2">
        <Search className="w-4 h-4 text-outline" />
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Filtrar pergunta, intencao ou executor"
          className="flex-1 bg-transparent text-xs text-on-surface outline-none"
        />
      </label>

      {error && <div className="border border-critical/50 bg-critical/10 p-4 text-xs text-critical">{error}</div>}

      {filtered.length === 0 ? (
        <div className="border border-surface-border bg-[#0E0E0E] p-8 text-center">
          <Database className="w-8 h-8 text-outline mx-auto mb-3" />
          <p className="text-xs text-outline">Nenhuma consulta auditada para este filtro.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((query) => {
            const response = responses[query.id];
            return (
              <article key={query.id} className="border border-surface-border bg-[#0E0E0E] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-2 text-[9px] font-mono uppercase">
                    <span className="border border-primary/30 px-2 py-1 text-primary">{query.primary_intent}</span>
                    <span className="border border-surface-border px-2 py-1 text-outline">{query.answer_mode}</span>
                  </div>
                  <time className="text-[9px] text-outline font-mono">
                    {new Date(query.created_at).toLocaleString("pt-BR")}
                  </time>
                </div>
                <p className="text-xs text-on-surface font-bold mt-3">{query.user_message}</p>
                <p className="text-[10px] text-outline mt-3 whitespace-pre-line line-clamp-6">
                  {response?.response_markdown ?? "Resposta nao registrada."}
                </p>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

export const Route = createFileRoute("/auditoria/")({
  component: AuditoriaPage,
});
