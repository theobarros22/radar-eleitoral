import { useState, useEffect } from "react";
import { supabase } from "~/lib/supabase";
import { AlertTriangle, TrendingUp, Circle, CheckCircle2 } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";

export interface NoticiaMonitoramento {
  id: string;
  titulo: string;
  resumo: string | null;
  url: string;
  fonte: string;
  publicado_at: string;
  sentimento: "positivo" | "neutro" | "negativo" | "alerta";
  municipios_mencionados: string[];
}

export function FeedNoticias({ sg_uf }: { sg_uf: string }) {
  const [noticias, setNoticias] = useState<NoticiaMonitoramento[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    async function loadFeed() {
      setLoading(true);
      
      const { data } = await supabase
        .from("noticias_monitoramento")
        .select(`
          id, titulo, resumo, url, publicado_at, sentimento, municipios_mencionados,
          fontes_monitoramento(nome)
        `)
        .eq("sg_uf", sg_uf || "PR")
        .order("publicado_at", { ascending: false })
        .limit(20);

      if (data) {
        setNoticias(data.map((d: any) => ({
          id: d.id,
          titulo: d.titulo,
          resumo: d.resumo,
          url: d.url,
          fonte: d.fontes_monitoramento?.nome || "Desconhecida",
          publicado_at: d.publicado_at,
          sentimento: d.sentimento,
          municipios_mencionados: d.municipios_mencionados,
        })));
      }
      setLoading(false);
    }
    loadFeed();
  }, [sg_uf]);

  return (
    <div className="flex flex-col h-full bg-[#0E0E0E] border-l border-surface-border w-[360px]">
      <div className="p-4 border-b border-surface-border flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-primary animate-pulse" />
          <span className="text-label-caps text-primary" style={{ fontSize: "10px" }}>
            FEED DE NOTÍCIAS EM TEMPO REAL
          </span>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {loading ? (
          <div className="flex justify-center p-8">
            <div className="w-6 h-6 border-2 border-primary border-t-transparent animate-spin" />
          </div>
        ) : noticias.length === 0 ? (
          <p className="text-on-surface-variant text-sm text-center mt-8">Nenhuma notícia encontrada.</p>
        ) : (
          noticias.map((n) => (
            <a
              key={n.id}
              href={n.url}
              target="_blank"
              rel="noreferrer"
              className="block bg-[#050505] border border-surface-border p-3 hover:border-primary/50 transition-colors relative"
            >
              {n.sentimento === "alerta" || n.sentimento === "negativo" ? (
                <div className="absolute top-0 right-0 w-1 h-full bg-[#FF5C5C]" />
              ) : n.sentimento === "positivo" ? (
                <div className="absolute top-0 right-0 w-1 h-full bg-[#58FF3A]" />
              ) : (
                <div className="absolute top-0 right-0 w-1 h-full bg-[#A0A0A0]" />
              )}
              
              <div className="flex justify-between items-start mb-2">
                <span className="text-[10px] text-on-surface-variant font-mono">
                  {n.fonte}
                </span>
                <span className="text-[9px] text-on-surface-variant/70">
                  {n.publicado_at ? formatDistanceToNow(new Date(n.publicado_at), { addSuffix: true, locale: ptBR }) : "Agora"}
                </span>
              </div>
              <h3 className="text-sm text-on-surface font-bold leading-tight mb-2">
                {n.titulo}
              </h3>
              {n.municipios_mencionados.length > 0 && (
                <div className="flex flex-wrap gap-1 mb-2">
                  {n.municipios_mencionados.map((m) => (
                    <span key={m} className="px-1.5 py-0.5 text-[9px] bg-surface-subtle border border-surface-border text-on-surface-variant font-mono">
                      {m}
                    </span>
                  ))}
                </div>
              )}
              <div className="flex items-center gap-1.5">
                {n.sentimento === "alerta" || n.sentimento === "negativo" ? (
                  <AlertTriangle className="w-3 h-3 text-[#FF5C5C]" />
                ) : n.sentimento === "positivo" ? (
                  <TrendingUp className="w-3 h-3 text-[#58FF3A]" />
                ) : (
                  <Circle className="w-3 h-3 text-[#A0A0A0]" />
                )}
                <span className="text-[10px] font-bold font-mono" style={{ 
                  color: n.sentimento === "alerta" || n.sentimento === "negativo" ? "#FF5C5C" : 
                         n.sentimento === "positivo" ? "#58FF3A" : "#A0A0A0" 
                }}>
                  {n.sentimento.toUpperCase()}
                </span>
              </div>
            </a>
          ))
        )}
      </div>
    </div>
  );
}
