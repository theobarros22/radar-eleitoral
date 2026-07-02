import { createFileRoute } from "@tanstack/react-router";
import { Users, Upload, TrendingUp, MapPin, AlertCircle, ExternalLink } from "lucide-react";
import SocialDataUpload from "~/components/radar/SocialDataUpload";
import { useCampaignContext } from "~/campaign/CampaignProvider";

const FONTES = [
  {
    plataforma: "Meta Business Suite (Facebook + Instagram)",
    icone: "📊",
    passos: [
      "Acesse business.facebook.com",
      "Vá em Insights → Visão Geral",
      "Clique em Exportar Dados",
      "Selecione: Audiência, Alcance, Dados demográficos",
      "Formato: CSV ou XLSX",
    ],
    url: "https://business.facebook.com",
    cor: "border-blue-500/30 bg-blue-500/5",
    badge: "bg-blue-500/20 text-blue-400",
  },
  {
    plataforma: "Instagram Insights",
    icone: "📸",
    passos: [
      "Abra o Instagram no celular",
      "Perfil → Insights de conteúdo",
      "Selecione período desejado",
      "Exporte via Meta Business Suite",
    ],
    url: "https://business.facebook.com",
    cor: "border-purple-500/30 bg-purple-500/5",
    badge: "bg-purple-500/20 text-purple-400",
  },
];

const CRUZAMENTOS = [
  { icone: "🗺️", titulo: "Localização dos seguidores × Zonas eleitorais", desc: "Identifica se sua audiência digital está nas zonas com maior potencial de voto" },
  { icone: "👥", titulo: "Faixa etária × Perfil do eleitorado", desc: "Compara se você está alcançando o grupo demográfico que mais vota na sua região" },
  { icone: "📈", titulo: "Crescimento de seguidores × Calendário eleitoral", desc: "Detecta picos de engajamento e correlaciona com eventos da campanha" },
  { icone: "🎯", titulo: "Engajamento × Territórios prioritários", desc: "Mostra quais bairros e zonas respondem mais ao seu conteúdo digital" },
];

function AudienciaPage() {
  const { campanha } = useCampaignContext();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Users className="w-6 h-6 text-primary" />
        <div>
          <h1 className="text-headline-md text-on-surface">Inteligência de Audiência</h1>
          <p className="text-xs text-on-surface-variant mt-0.5">
            Cruzamento de dados digitais com o eleitorado real do TSE
          </p>
        </div>
      </div>

      {/* Banner de aviso estratégico */}
      <div className="rounded-lg border border-yellow-500/40 bg-yellow-500/5 p-5">
        <div className="flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-yellow-400 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-yellow-300">
              Para análise completa, faça o upload dos seus Insights
            </p>
            <p className="text-xs text-yellow-200/70 mt-1 leading-relaxed">
              O Radar já monitora grupos públicos e dados do TSE — mas para cruzar com
              <strong className="text-yellow-300"> quem são seus seguidores, de onde vêm e qual faixa etária</strong>,
              precisamos dos Insights exportados do Meta Business Suite ou Instagram.
              Isso transforma análise em estratégia cirúrgica.
            </p>
          </div>
        </div>
      </div>

      {/* O que o cruzamento revela */}
      <div className="panel p-5">
        <div className="flex items-center gap-2 mb-4">
          <TrendingUp className="w-4 h-4 text-primary" />
          <h2 className="text-sm font-semibold text-on-surface">O que você vai descobrir com esse cruzamento</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {CRUZAMENTOS.map((item, i) => (
            <div key={i} className="rounded border border-surface-border bg-surface-subtle p-3">
              <div className="flex items-start gap-2">
                <span className="text-lg">{item.icone}</span>
                <div>
                  <p className="text-xs font-semibold text-on-surface">{item.titulo}</p>
                  <p className="text-xs text-on-surface-variant mt-0.5">{item.desc}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Como exportar */}
      <div className="panel p-5">
        <div className="flex items-center gap-2 mb-4">
          <MapPin className="w-4 h-4 text-primary" />
          <h2 className="text-sm font-semibold text-on-surface">Como exportar seus dados</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {FONTES.map((f, i) => (
            <div key={i} className={`rounded-lg border p-4 ${f.cor}`}>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <span className="text-xl">{f.icone}</span>
                  <span className="text-xs font-semibold text-on-surface">{f.plataforma}</span>
                </div>
                <a
                  href={f.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1 text-[10px] text-primary hover:underline"
                >
                  Abrir <ExternalLink className="w-2.5 h-2.5" />
                </a>
              </div>
              <ol className="space-y-1">
                {f.passos.map((p, j) => (
                  <li key={j} className="flex items-start gap-2 text-xs text-on-surface-variant">
                    <span className={`rounded px-1 py-0.5 text-[9px] font-bold shrink-0 ${f.badge}`}>{j + 1}</span>
                    {p}
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </div>
      </div>

      {/* Upload */}
      <div className="panel p-5">
        <div className="flex items-center gap-2 mb-4">
          <Upload className="w-4 h-4 text-primary" />
          <h2 className="text-sm font-semibold text-on-surface">Importar arquivo de Insights</h2>
        </div>
        {campanha ? (
          <SocialDataUpload
            campanhaId={campanha.id}
            onSucesso={() => window.location.reload()}
          />
        ) : (
          <div className="rounded border border-surface-border bg-surface-subtle p-6 text-center">
            <p className="text-xs text-on-surface-variant">
              Selecione uma campanha ativa para fazer o upload dos dados.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

export const Route = createFileRoute("/audiencia/")({
  component: AudienciaPage,
});
