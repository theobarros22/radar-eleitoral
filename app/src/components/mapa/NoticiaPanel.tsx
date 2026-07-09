import { AlertTriangle, TrendingUp } from "lucide-react";
import { getTema } from "~/lib/temas";
import { SENTIMENTO_CORES } from "~/lib/temas";
import { type NoticiaLocal } from "~/hooks/useInteligencia";

export function NoticiaPanel({ noticia }: { noticia: NoticiaLocal }) {
  const tema = getTema(noticia.tema);

  return (
    <div className="space-y-4">
      <div className="p-3 border" style={{ borderColor: tema.cor + "40", background: tema.corBg }}>
        <div className="flex items-center gap-2 mb-2">
          <div className="w-4 h-4 rotate-45" style={{ background: tema.cor }} />
          <span className="text-label-caps tracking-widest" style={{ color: tema.cor, fontSize: "11px" }}>
            {tema.label.toUpperCase()}
          </span>
        </div>
        <p className="text-on-surface font-bold">{noticia.titulo}</p>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="bg-surface-subtle border border-surface-border p-2">
          <p className="text-[10px] text-on-surface-variant mb-0.5">SENTIMENTO</p>
          <p className="text-sm font-bold" style={{ color: SENTIMENTO_CORES[noticia.sentimento] }}>
            {noticia.sentimento === "negativo" ? "▼ NEGATIVO" : noticia.sentimento === "positivo" ? "▲ POSITIVO" : "● NEUTRO"}
          </p>
        </div>
        <div className="bg-surface-subtle border border-surface-border p-2">
          <p className="text-[10px] text-on-surface-variant mb-0.5">URGÊNCIA</p>
          <div className="flex items-center gap-1">
            <p className="text-sm font-bold font-mono" style={{ color: noticia.urgencia >= 8 ? "#FF5C5C" : noticia.urgencia >= 5 ? "#FFB800" : "#58FF3A" }}>
              {noticia.urgencia}/10
            </p>
            <div className="flex-1 h-1.5 bg-[#1A1A1A]">
              <div className="h-full" style={{
                width: `${noticia.urgencia * 10}%`,
                background: noticia.urgencia >= 8 ? "#FF5C5C" : noticia.urgencia >= 5 ? "#FFB800" : "#58FF3A"
              }} />
            </div>
          </div>
        </div>
      </div>

      <div className="bg-surface-subtle border border-surface-border p-3">
        <p className="text-[10px] text-on-surface-variant mb-1">RESUMO</p>
        <p className="text-sm text-on-surface">{noticia.resumo}</p>
      </div>

      <div className="space-y-2 text-sm">
        <div className="flex justify-between">
          <span className="text-on-surface-variant">Fonte</span>
          <span className="text-on-surface">{noticia.fonte}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-on-surface-variant">Bairro</span>
          <span className="text-on-surface">{noticia.bairro}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-on-surface-variant">Data</span>
          <span className="text-on-surface font-mono">{noticia.dataPublicacao}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-on-surface-variant">Coordenadas</span>
          <span className="text-on-surface font-mono text-xs">{noticia.lat.toFixed(4)}, {noticia.lng.toFixed(4)}</span>
        </div>
      </div>

      <div className="border p-3" style={{ borderColor: tema.cor + "30", boxShadow: `0 0 10px ${tema.corGlow}` }}>
        <p className="text-label-caps mb-2" style={{ color: tema.cor, fontSize: "10px" }}>AÇÃO RECOMENDADA</p>
        {noticia.sentimento === "negativo" ? (
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" style={{ color: tema.cor }} />
            <p className="text-sm text-on-surface">
              Dor detectada em <b>{noticia.bairro}</b>. Criar conteúdo de proposta para {tema.label.toLowerCase()} e direcionar tráfego pago segmentado para eleitores deste raio.
            </p>
          </div>
        ) : (
          <div className="flex items-start gap-2">
            <TrendingUp className="w-4 h-4 shrink-0 mt-0.5" style={{ color: tema.cor }} />
            <p className="text-sm text-on-surface">
              Oportunidade em <b>{noticia.bairro}</b>. Associar candidato ao avanço em {tema.label.toLowerCase()} — repost + presença local.
            </p>
          </div>
        )}
      </div>

      <button className="w-full border text-xs py-2 text-label-caps tracking-widest hover:bg-surface-high transition-all"
        style={{ borderColor: tema.cor + "60", color: tema.cor }}>
        CRIAR CONTEÚDO PARA ESTA DOR
      </button>
    </div>
  );
}
