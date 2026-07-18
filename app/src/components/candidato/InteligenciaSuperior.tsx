import { useState } from "react";
import { BrainCircuit, Loader2, AlertTriangle, Send } from "lucide-react";
import { supabase } from "~/lib/supabase";
import { useSocioeconomico } from "~/hooks/useSocioeconomico";

export type ModoIa =
  | "diagnostico"
  | "mapa_oportunidades"
  | "meta_votos"
  | "plano"
  | "classificacao_territorios"
  | "pergunta_livre";

const TITULOS_BLOCOS: Record<string, string> = {
  prioridades: "Prioridades",
  territorios: "Territórios",
  metas: "Metas",
  riscos: "Riscos",
  proximos_passos: "Próximos passos",
};

/** A edge function retorna blocos como OBJETO {prioridades:[], territorios:[], ...}.
 *  Normaliza para array renderizável; itens não-string viram JSON legível. */
function normalizarBlocos(blocos: unknown): { titulo: string; itens: string[] }[] {
  if (!blocos || typeof blocos !== "object") return [];
  if (Array.isArray(blocos)) {
    return blocos
      .filter(Boolean)
      .map((b: any, i: number) => ({
        titulo: b?.titulo ?? `Bloco ${i + 1}`,
        itens: Array.isArray(b?.itens)
          ? b.itens.map(stringificarItem)
          : [stringificarItem(b?.conteudo ?? b)],
      }));
  }
  return Object.entries(blocos as Record<string, unknown>)
    .filter(([, v]) => Array.isArray(v) && (v as unknown[]).length > 0)
    .map(([k, v]) => ({
      titulo: TITULOS_BLOCOS[k] ?? k.replace(/_/g, " "),
      itens: (v as unknown[]).map(stringificarItem),
    }));
}

function stringificarItem(item: unknown): string {
  if (typeof item === "string") return item;
  if (item && typeof item === "object") {
    const o = item as Record<string, unknown>;
    const principais = [o.titulo, o.nome, o.municipio, o.descricao, o.acao, o.meta].filter(Boolean);
    if (principais.length > 0) return principais.join(" — ");
    return JSON.stringify(item);
  }
  return String(item ?? "");
}

const MODOS = [
  { id: "diagnostico", label: "DIAGNÓSTICO ELEITORAL" },
  { id: "mapa_oportunidades", label: "MAPA DE OPORTUNIDADES" },
  { id: "meta_votos", label: "META DE VOTOS" },
  { id: "plano", label: "PLANO ESTRATÉGICO" },
  { id: "classificacao_territorios", label: "CLASSIFICAÇÃO DE TERRITÓRIOS" },
];

export function InteligenciaSuperior({
  campanhaId,
  cdMunicipio,
  sgUf,
}: {
  campanhaId: string | null;
  cdMunicipio: string | null;
  sgUf?: string | null;
}) {
  const [modoAtivo, setModoAtivo] = useState<ModoIa>("diagnostico");
  const [pergunta, setPergunta] = useState("");
  const [loading, setLoading] = useState(false);
  const [resultado, setResultado] = useState<any>(null);
  const [erro, setErro] = useState<string | null>(null);

  const { data: socioData, loading: socioLoading } = useSocioeconomico(cdMunicipio, sgUf);

  const executarMotor = async (modo: ModoIa, textoPergunta?: string) => {
    if (!campanhaId) {
      setErro("Campanha não selecionada.");
      return;
    }
    
    setLoading(true);
    setErro(null);
    setResultado(null);
    setModoAtivo(modo);

    try {
      const { data, error } = await supabase.functions.invoke(
        "inteligencia-superior",
        {
          body: {
            campanha_id: campanhaId,
            modo,
            pergunta: textoPergunta || "",
          },
        }
      );

      if (error) {
        throw error;
      }

      setResultado(data);
    } catch (err: any) {
      // supabase-js v2: quando a edge function responde non-2xx, o "error" e' um
      // FunctionsHttpError cuja .message e' so' "Edge Function returned a non-2xx
      // status code" — a mensagem real ({error: "..."} que a funcao devolveu) fica
      // em error.context (Response). Sem isso, todo erro vira essa frase generica.
      let mensagemReal: string | undefined;
      try {
        if (err?.context?.json) {
          const body = await err.context.json();
          mensagemReal = body?.error;
        }
      } catch {
        // context pode ja ter sido consumido ou nao ser JSON; ignora e cai no fallback
      }
      console.error(err, mensagemReal);

      // Estado obrigatório: aviso claro se não configurado
      if (mensagemReal?.includes("GEMINI_API_KEY")) {
        setErro("MOTOR DE IA NÃO CONFIGURADO: Chave GEMINI_API_KEY ausente nas secrets.");
      } else if (err.message?.includes("Function not found") || err.status === 404) {
        setErro("MOTOR DE IA NÃO CONFIGURADO: A função edge 'inteligencia-superior' não foi deployada.");
      } else {
        setErro(mensagemReal || err.message || "Erro desconhecido ao consultar a Inteligência Superior.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handlePerguntaLivre = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pergunta.trim()) return;
    executarMotor("pergunta_livre", pergunta);
  };

  return (
    <div className="grid grid-cols-12 gap-4 h-full overflow-hidden p-4">
      {/* Coluna Principal (Modos + Output) */}
      <div className="col-span-12 lg:col-span-9 flex flex-col gap-4 border border-surface-border bg-[#0E0E0E] overflow-hidden">
        
        {/* Barra de Modos */}
        <div className="p-3 border-b border-surface-border bg-primary/5 flex flex-wrap gap-2">
          {MODOS.map((m) => (
            <button
              key={m.id}
              onClick={() => executarMotor(m.id as ModoIa)}
              disabled={loading}
              className={`px-3 py-1.5 text-[10px] font-mono tracking-widest transition-all font-bold disabled:opacity-50
                ${
                  modoAtivo === m.id && !loading && resultado
                    ? "bg-primary text-[#050505] border border-primary"
                    : "border border-surface-border text-on-surface hover:border-primary/50 hover:text-primary"
                }
              `}
            >
              {m.label}
            </button>
          ))}
        </div>

        {/* Pergunta Livre */}
        <div className="px-4 py-2 border-b border-surface-border">
          <form onSubmit={handlePerguntaLivre} className="flex gap-2">
            <input
              type="text"
              value={pergunta}
              onChange={(e) => setPergunta(e.target.value)}
              disabled={loading}
              placeholder="Pergunte ao Estrategista-Chefe..."
              className="flex-grow bg-[#050505] border border-surface-border px-3 py-2 text-sm font-mono text-on-surface focus:outline-none focus:border-primary transition-colors disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={loading || !pergunta.trim()}
              className="px-4 border border-surface-border hover:border-primary text-primary transition-all disabled:opacity-50 flex items-center justify-center"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>

        {/* Área de Resposta */}
        <div className="flex-grow p-6 overflow-y-auto font-mono">
          {loading ? (
            <div className="h-full flex flex-col items-center justify-center opacity-60">
              <BrainCircuit className="w-12 h-12 text-primary animate-pulse mb-4" />
              <div className="text-primary text-[10px] tracking-widest font-bold">PROCESSANDO ANÁLISE...</div>
              <div className="text-outline text-[10px] mt-2">Aguarde, os motores de IA estão consolidando dados.</div>
            </div>
          ) : erro ? (
            <div className="border border-critical bg-critical/10 p-4 text-critical max-w-2xl mx-auto flex gap-4">
              <AlertTriangle className="w-6 h-6 flex-shrink-0" />
              <div className="text-sm">{erro}</div>
            </div>
          ) : resultado ? (
            <div className="space-y-6 max-w-4xl mx-auto">
              <div className="text-[13px] text-on-surface leading-relaxed whitespace-pre-wrap">
                {resultado.resposta}
              </div>
              
              {normalizarBlocos(resultado.blocos_estruturados).length > 0 && (
                <div className="grid gap-4 mt-6">
                  {normalizarBlocos(resultado.blocos_estruturados).map((bloco, idx) => (
                    <div key={idx} className="border border-surface-border bg-surface-low p-4">
                      <div className="text-primary font-bold mb-2 border-b border-surface-border pb-2 uppercase text-[11px] tracking-widest">
                        {bloco.titulo}
                      </div>
                      <ul className="text-[12px] space-y-1.5">
                        {bloco.itens.map((item, i) => (
                          <li key={i} className="flex gap-2 group">
                            <span className="text-primary flex-shrink-0">▸</span>
                            <span className="whitespace-pre-wrap flex-grow">{item}</span>
                            <button 
                              onClick={async () => {
                                const { error } = await (supabase as any).from('tarefas').insert({
                                  campanha_id: campanhaId,
                                  titulo: item.length > 100 ? item.substring(0, 97) + '...' : item,
                                  descricao: item,
                                  origem: 'ia_recomendacao',
                                  dossie_hash: resultado?.dossie_hash || null,
                                  origem_ref: null,
                                });
                                if (error) console.error(error);
                                else alert('Tarefa criada com sucesso na aba Operação!');
                              }}
                              className="opacity-0 group-hover:opacity-100 text-[9px] uppercase border border-primary/50 text-primary hover:bg-primary/10 px-2 py-0.5 whitespace-nowrap transition-all self-start"
                            >
                              → virar tarefa
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="h-full flex flex-col items-center justify-center opacity-40">
              <BrainCircuit className="w-16 h-16 text-outline mb-4" />
              <div className="text-outline text-[10px] tracking-widest font-bold uppercase">
                Aguardando comando do usuário
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Coluna Lateral: Lacunas de Dados */}
      <div className="col-span-12 lg:col-span-3 flex flex-col gap-4">
        <div className="border border-amber-500/30 bg-[#0E0E0E] flex flex-col h-full">
          <div className="p-3 border-b border-amber-500/30 bg-amber-500/5 flex justify-between items-center">
            <span className="text-label-caps text-[10px] text-amber-500">LACUNAS DE DADOS</span>
            <AlertTriangle className="w-4 h-4 text-amber-500" />
          </div>
          <div className="p-4 flex-grow space-y-3 overflow-y-auto">
            {(!resultado || !resultado.lacunas || resultado.lacunas.length === 0) && (
              <div className="text-[10px] font-mono text-outline italic">
                ✓ Mapa de dados completo para este território.
              </div>
            )}
            
            {resultado?.lacunas?.map((lacuna: string) => {
              let cta = "Conectar fonte";
              if (lacuna === "social_analytics") cta = "Conectar redes sociais";
              if (lacuna === "pesquisas") cta = "Cadastrar pesquisa";
              if (lacuna === "reputation_mentions") cta = "Ativar monitoramento de reputação";
              if (lacuna === "trafego_pago") cta = "Conectar Ad Library";
              if (lacuna === "renda_irpf") cta = "Conectar Receita Federal";

              return (
                <div key={lacuna} className="border border-amber-500/20 bg-amber-500/5 p-3 font-mono">
                  <div className="text-[11px] text-amber-500 font-bold mb-1 uppercase">
                    {lacuna.replace(/_/g, " ")}
                  </div>
                  <button className="text-[9px] text-on-surface bg-surface-low border border-surface-border px-2 py-1 mt-2 hover:border-amber-500 hover:text-amber-500 transition-colors w-full text-left">
                    {cta} →
                  </button>
                </div>
              );
            })}
          </div>
        </div>
        
        {resultado?.fontes_usadas && (
          <div className="border border-surface-border bg-[#0E0E0E]">
            <div className="p-2 border-b border-surface-border bg-surface-low">
              <span className="text-[9px] text-outline font-mono uppercase tracking-widest">Fontes Ativas na Análise</span>
            </div>
            <div className="p-3 space-y-2">
              {resultado.fontes_usadas.map((f: any, idx: number) => (
                <div key={idx} className="flex justify-between text-[9px] font-mono">
                  <span className="text-primary">{f.fonte}</span>
                  <span className="text-outline">{f.linhas} linhas</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Card Socioeconômico */}
        <div className="border border-surface-border bg-[#0E0E0E]">
          <div className="p-2 border-b border-surface-border bg-surface-low">
            <span className="text-[9px] text-outline font-mono uppercase tracking-widest">Contexto Socioeconômico</span>
          </div>
          <div className="p-4 space-y-4">
            {socioLoading ? (
              <div className="flex justify-center py-4">
                <Loader2 className="w-5 h-5 text-primary animate-spin" />
              </div>
            ) : socioData ? (
              <>
                <div className="flex flex-col gap-1">
                  <span className="text-[10px] text-outline font-mono uppercase">População Estimada</span>
                  <span className="text-sm text-on-surface font-mono font-bold">
                    {socioData.populacao > 0 ? new Intl.NumberFormat("pt-BR").format(socioData.populacao) : "--"}
                  </span>
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-[10px] text-outline font-mono uppercase">PIB</span>
                  <span className="text-sm text-on-surface font-mono font-bold">
                    {socioData.renda_media > 0 ? new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(socioData.renda_media) : "--"}
                  </span>
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-[10px] text-outline font-mono uppercase">PIB per capita</span>
                  <span className="text-sm text-on-surface font-mono font-bold">
                    {socioData.pib_per_capita > 0 ? new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(socioData.pib_per_capita) : "--"}
                  </span>
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-[10px] text-outline font-mono uppercase">Classificação</span>
                  <span className="text-xs text-primary font-mono font-bold">
                    {socioData.faixa}
                  </span>
                </div>
              </>
            ) : (
              <div className="text-[10px] font-mono text-outline italic text-center">
                --
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
