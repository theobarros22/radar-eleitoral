import { createFileRoute } from "@tanstack/react-router";
import { AlertTriangle, CheckCircle2, ExternalLink, Eye, ShieldCheck, Sparkles } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { useCampanha } from "~/hooks/useCampanha";
import { useInteligencia, type NoticiaLocal } from "~/hooks/useInteligencia";
import { supabase } from "~/lib/supabase";

export const Route = createFileRoute("/incidentes/")({ component: RadarIncidentesPage });

type Incident = {
  id: string;
  tema: string;
  bairro: string;
  sentimento: NoticiaLocal["sentimento"];
  urgencia: number;
  evidencias: NoticiaLocal[];
};

function labelSentimento(sentimento: Incident["sentimento"]) {
  return sentimento === "negativo" ? "RISCO" : sentimento === "positivo" ? "OPORTUNIDADE" : "EM OBSERVAÇÃO";
}

function RadarIncidentesPage() {
  const { campanha, loading: loadingCampanha } = useCampanha();
  const { noticias, loading, error } = useInteligencia(campanha?.id ?? null, campanha?.sg_uf ?? null);
  const [registrando, setRegistrando] = useState<string | null>(null);
  const [registrados, setRegistrados] = useState<Set<string>>(() => new Set());
  const [feedback, setFeedback] = useState<string | null>(null);

  const incidents = useMemo<Incident[]>(() => {
    const grouped = new Map<string, Incident>();
    for (const noticia of noticias) {
      const key = [noticia.tema, noticia.bairro, noticia.sentimento].map((value) => value.toLowerCase().trim()).join("|");
      const current = grouped.get(key);
      if (current) {
        current.evidencias.push(noticia);
        current.urgencia = Math.max(current.urgencia, noticia.urgencia);
      } else {
        grouped.set(key, { id: key, tema: noticia.tema, bairro: noticia.bairro, sentimento: noticia.sentimento, urgencia: noticia.urgencia, evidencias: [noticia] });
      }
    }
    return [...grouped.values()].sort((a, b) => b.urgencia - a.urgencia || b.evidencias.length - a.evidencias.length);
  }, [noticias]);

  const critical = incidents.filter((item) => item.urgencia >= 8 || item.sentimento === "negativo").length;

  async function registrarIncidente(incident: Incident) {
    if (!campanha?.id || registrando) return;
    setRegistrando(incident.id);
    setFeedback(null);
    try {
      const base = incident.evidencias[0];
      const { data: criado, error: incidenteError } = await (supabase as any)
        .from("incidentes")
        .insert({
          campanha_id: campanha.id,
          titulo: base.titulo,
          resumo: base.resumo,
          tema: incident.tema,
          bairro: incident.bairro,
          municipio: campanha.nm_municipio ?? null,
          sg_uf: campanha.sg_uf ?? null,
          classificacao: incident.sentimento === "negativo" ? "risco" : incident.sentimento === "positivo" ? "oportunidade" : "observacao",
          prioridade: incident.urgencia,
          status: "triagem",
        })
        .select("id")
        .single();
      if (incidenteError) throw incidenteError;

      const evidencias = incident.evidencias.map((evidence) => ({
        incidente_id: criado.id,
        inteligencia_territorial_id: evidence.id,
        titulo: evidence.titulo,
        url_fonte: evidence.url === "#" ? null : evidence.url,
        fonte: evidence.fonte,
        confianca: 0.8,
      }));
      const { error: evidenciaError } = await (supabase as any).from("incidente_evidencias").insert(evidencias);
      if (evidenciaError) throw evidenciaError;

      const { error: decisaoError } = await (supabase as any).from("incidente_decisoes").insert({
        incidente_id: criado.id,
        decisao: "criado",
        justificativa: "Registrado manualmente a partir de sinais públicos agrupados.",
      });
      if (decisaoError) throw decisaoError;

      setRegistrados((current) => new Set(current).add(incident.id));
      setFeedback("Incidente registrado em triagem. Revise as evidências antes de aprovar qualquer resposta.");
    } catch (cause: any) {
      setFeedback(`Não foi possível registrar o incidente: ${cause?.message ?? "erro desconhecido"}`);
    } finally {
      setRegistrando(null);
    }
  }

  if (loadingCampanha || loading) {
    return <div className="min-h-[60vh] flex items-center justify-center text-primary font-mono text-xs tracking-widest">ORGANIZANDO SINAIS PÚBLICOS…</div>;
  }

  return (
    <main id="tour-incidentes" className="max-w-7xl mx-auto p-4 md:p-6 space-y-6 font-mono">
      <header className="border-b border-surface-border pb-5 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-primary text-[10px] tracking-[0.2em]">DETECTAR → VERIFICAR → DECIDIR</p>
          <h1 className="text-on-surface text-xl font-bold mt-1">Radar de Incidentes e Oportunidades</h1>
          <p className="text-on-surface-variant text-xs mt-2 max-w-2xl">Agrupamento determinístico de sinais públicos da campanha. Um sinal não é fato confirmado e não autoriza publicação ou impulsionamento.</p>
        </div>
        <span className="border border-warning/40 text-warning px-3 py-2 text-[10px]">APROVAÇÃO HUMANA OBRIGATÓRIA</span>
      </header>

      {error ? <div className="border border-critical/50 bg-critical/10 p-4 text-critical text-xs">Não foi possível carregar sinais: {error}</div> : null}
      {feedback ? <div className="border border-primary/40 bg-primary/5 p-4 text-primary text-xs">{feedback}</div> : null}

      <section className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Metric label="SINAIS CAPTURADOS" value={noticias.length} />
        <Metric label="INCIDENTES AGRUPADOS" value={incidents.length} />
        <Metric label="PRIORIDADE ALTA" value={critical} tone="text-warning" />
        <Metric label="AÇÃO PÚBLICA" value="0" tone="text-on-surface-variant" />
      </section>

      {incidents.length === 0 ? (
        <section className="border border-dashed border-surface-border p-10 text-center text-on-surface-variant text-sm">
          Nenhum sinal territorial ativo. Execute a varredura de notícias antes de abrir um incidente.
        </section>
      ) : (
        <section className="grid gap-4">
          {incidents.map((incident) => (
            <article key={incident.id} className="border border-surface-border bg-surface-low p-4 md:p-5">
              <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                <div>
                  <div className="flex flex-wrap gap-2 items-center text-[10px] tracking-wider">
                    <span className={incident.sentimento === "negativo" ? "text-critical" : incident.sentimento === "positivo" ? "text-primary" : "text-on-surface-variant"}>{labelSentimento(incident.sentimento)}</span>
                    <span className="text-outline">{incident.tema.replace("_", " ").toUpperCase()} · {incident.bairro.toUpperCase()}</span>
                  </div>
                  <h2 className="text-on-surface font-bold mt-2 text-sm">{incident.evidencias[0]?.titulo}</h2>
                  <p className="text-on-surface-variant text-xs leading-relaxed mt-2">{incident.evidencias[0]?.resumo || "Sinal público sem resumo disponível."}</p>
                </div>
                <div className="flex gap-2 shrink-0 text-[10px]">
                  <Badge icon={<Eye className="w-3 h-3" />} text={`PRIORIDADE ${incident.urgencia}/10`} />
                  <Badge icon={<ShieldCheck className="w-3 h-3" />} text="AGUARDA REVISÃO" />
                </div>
              </div>

              <div className="mt-4 pt-4 border-t border-surface-border grid gap-3 md:grid-cols-[1fr_auto] md:items-center">
                <div className="text-[11px] text-on-surface-variant">
                  <strong className="text-on-surface">Evidências:</strong> {incident.evidencias.length} sinal(is) agrupado(s). Confirme fonte, data, contexto e risco jurídico antes de criar resposta.
                </div>
                <div className="flex gap-2 flex-wrap">
                  {incident.evidencias.slice(0, 3).map((evidence) => evidence.url !== "#" ? (
                    <a key={evidence.id} href={evidence.url} target="_blank" rel="noreferrer" className="border border-surface-border hover:border-primary text-on-surface-variant hover:text-primary px-2 py-1 text-[10px] inline-flex items-center gap-1">
                      FONTE <ExternalLink className="w-3 h-3" />
                    </a>
                  ) : null)}
                  <button
                    type="button"
                    onClick={() => registrarIncidente(incident)}
                    disabled={registrando !== null || registrados.has(incident.id)}
                    className="border border-primary/50 hover:bg-primary hover:text-black text-primary px-2 py-1 text-[10px] disabled:opacity-50 disabled:hover:bg-transparent disabled:hover:text-primary"
                  >
                    {registrados.has(incident.id) ? "EM TRIAGEM" : registrando === incident.id ? "REGISTRANDO…" : "REGISTRAR INCIDENTE"}
                  </button>
                </div>
              </div>
              <div className="mt-3 text-[10px] text-outline flex items-center gap-2"><Sparkles className="w-3 h-3" /> Próxima ação sugerida: revisar evidências e decidir entre monitorar, informar, vistoriar ou propor.</div>
            </article>
          ))}
        </section>
      )}
      <footer className="border border-primary/20 bg-primary/5 p-4 text-[11px] text-on-surface-variant flex gap-3"><CheckCircle2 className="text-primary w-4 h-4 shrink-0" /> Mídia paga, publicação e acusações não são automatizadas por este módulo. A persistência de veredito, plano e aprovação será adicionada após a migration com RLS.</footer>
    </main>
  );
}

function Metric({ label, value, tone = "text-primary" }: { label: string; value: string | number; tone?: string }) {
  return <div className="border border-surface-border bg-surface-low p-4"><p className="text-outline text-[9px] tracking-wider">{label}</p><p className={`text-2xl font-bold mt-2 ${tone}`}>{value}</p></div>;
}

function Badge({ icon, text }: { icon: ReactNode; text: string }) {
  return <span className="border border-surface-border text-on-surface-variant px-2 py-1 inline-flex items-center gap-1">{icon}{text}</span>;
}
