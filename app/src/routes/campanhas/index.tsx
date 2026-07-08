import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Plus, MapPin, Calendar, ArrowRight, Radio } from "lucide-react";
import { useCampaignContext, type Campanha } from "~/campaign/CampaignProvider";
import { PartyLogo } from "~/components/PartyLogo";

export const Route = createFileRoute("/campanhas/")({
  component: CampanhasPage,
});

const STATUS_LABEL: Record<string, { label: string; className: string }> = {
  ativa: { label: "ATIVA", className: "text-primary border-primary/40 bg-primary/5" },
  inativa: { label: "PAUSADA", className: "text-outline border-surface-border bg-surface-subtle" },
  arquivada: { label: "ARQUIVADA", className: "text-outline/60 border-surface-border bg-surface-subtle" },
};

function statusBadge(status: string) {
  return STATUS_LABEL[status] ?? { label: status.toUpperCase(), className: "text-outline border-surface-border" };
}

function CampanhasPage() {
  const { campanhas, campanha: campanhaAtiva, loading, error, selectCampanha } = useCampaignContext();
  const navigate = useNavigate();

  function entrar(item: Campanha) {
    selectCampanha(item.id);
    navigate({ to: "/warroom/" });
  }

  return (
    <div className="space-y-6">
      <header className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-headline-md font-bold text-on-surface uppercase tracking-tight">
            Minhas Campanhas
          </h1>
          <p className="text-data-sm text-on-surface-variant mt-1">
            Selecione uma campanha para entrar no Radar dela, ou cadastre uma nova.
          </p>
        </div>
        <button
          onClick={() => navigate({ to: "/onboarding/" })}
          className="flex items-center gap-2 border border-primary text-primary px-4 py-2 text-label-caps tracking-widest hover:bg-primary hover:text-[#050505] transition-colors"
        >
          <Plus className="w-4 h-4" /> NOVA CAMPANHA
        </button>
      </header>

      {loading && (
        <div className="border border-surface-border bg-[#0E0E0E] p-8 text-center text-on-surface-variant text-sm">
          Carregando campanhas...
        </div>
      )}

      {!loading && error && (
        <div className="border border-warning/40 bg-[#0E0E0E] p-6 text-warning text-sm">
          Erro ao carregar campanhas: {error}
        </div>
      )}

      {!loading && !error && campanhas.length === 0 && (
        <div className="border border-surface-border bg-[#0E0E0E] p-10 text-center">
          <p className="text-on-surface font-medium">Nenhuma campanha cadastrada ainda.</p>
          <p className="text-data-sm text-on-surface-variant mt-1 mb-4">
            Cadastre a primeira campanha para começar a comandar o Radar.
          </p>
          <button
            onClick={() => navigate({ to: "/onboarding/" })}
            className="inline-flex items-center gap-2 border border-primary text-primary px-4 py-2 text-label-caps tracking-widest hover:bg-primary hover:text-[#050505] transition-colors"
          >
            <Plus className="w-4 h-4" /> CADASTRAR CAMPANHA
          </button>
        </div>
      )}

      {!loading && campanhas.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {campanhas.map((item) => {
            const badge = statusBadge(item.status);
            const isAtiva = campanhaAtiva?.id === item.id;
            return (
              <button
                key={item.id}
                onClick={() => entrar(item)}
                className={`group text-left border bg-[#0E0E0E] p-5 flex flex-col gap-4 transition-all hover:border-primary/60 hover:shadow-[0_0_20px_rgba(88,255,58,0.08)] ${
                  isAtiva ? "border-primary/50" : "border-surface-border"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <PartyLogo sigla={item.sg_partido ?? ""} size="md" />
                    <div className="min-w-0">
                      <p className="text-on-surface font-bold truncate">
                        {item.nome_candidato} {item.nr_candidato ? `#${item.nr_candidato}` : ""}
                      </p>
                      <p className="text-data-sm text-on-surface-variant">
                        {item.sg_partido} · {item.sg_uf} · {item.cargo}
                      </p>
                    </div>
                  </div>
                  {isAtiva && (
                    <span title="Campanha em foco agora">
                      <Radio className="w-4 h-4 text-primary shrink-0 animate-pulse" />
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-4 text-data-sm text-on-surface-variant">
                  {item.nm_municipio && (
                    <span className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5" /> {item.nm_municipio}
                    </span>
                  )}
                  <span className="flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5" />
                    {new Date(item.created_at).toLocaleDateString("pt-BR")}
                  </span>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-surface-border">
                  <span className={`text-[10px] tracking-widest font-bold px-2 py-1 border ${badge.className}`}>
                    {badge.label}
                  </span>
                  <span className="flex items-center gap-1 text-primary text-label-caps tracking-widest opacity-0 group-hover:opacity-100 transition-opacity">
                    ENTRAR NO RADAR <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
