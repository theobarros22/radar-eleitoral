import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useCampanha } from "~/hooks/useCampanha";
import { supabase } from "~/lib/supabase";
import { Target, AlertTriangle, CheckCircle, BrainCircuit } from "lucide-react";

export const Route = createFileRoute("/meta/")({
  component: MetaWizard,
});

function MetaWizard() {
  const { campanha } = useCampanha();
  const [votos, setVotos] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [viabilidade, setViabilidade] = useState<any>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [motivoErro, setMotivoErro] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleVerificar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!campanha?.id || !votos) return;

    setLoading(true);
    setViabilidade(null);
    setErrorMsg(null);
    setMotivoErro(null);
    setSuccess(false);

    try {
      const { data, error } = await (supabase as any).rpc("fn_viabilidade_meta", {
        p_campanha_id: campanha.id,
        p_votos: parseInt(votos, 10),
      });

      if (error) throw error;

      if (data && data.erro) {
        setErrorMsg(data.erro);
        setMotivoErro(data.motivo || data.acao);
      } else {
        setViabilidade(data);
      }
    } catch (err: any) {
      console.error(err);
      setErrorMsg("Erro ao consultar a viabilidade da meta.");
    } finally {
      setLoading(false);
    }
  };

  const handleAceitar = async () => {
    if (!campanha?.id || !votos) return;
    setLoading(true);

    try {
      // 1. Inserir ou atualizar na metas_campanha
      const { error: errCampanha } = await (supabase as any)
        .from("metas_campanha")
        .upsert(
          {
            campanha_id: campanha.id,
            cenario: "provavel",
            votos_meta: parseInt(votos, 10),
            viabilidade: viabilidade?.viabilidade || "viavel",
            teto_historico: viabilidade?.teto_historico,
            piso_historico: viabilidade?.piso_estimado,
          },
          { onConflict: "campanha_id,cenario" }
        );

      if (errCampanha) throw errCampanha;

      // 2. Chamar decomposicao
      const { data: decomposicao, error: errDecomp } = await (supabase as any).rpc("fn_decompor_meta", {
        p_campanha_id: campanha.id,
        p_votos_total: parseInt(votos, 10),
      });

      if (errDecomp) throw errDecomp;

      // 3. Gravar na metas_territorio
      if (decomposicao && decomposicao.length > 0) {
        const inserts = decomposicao.map((item: any) => ({
          campanha_id: campanha.id,
          cd_municipio: item.cd_municipio,
          nr_zona: null,
          votos_meta: item.votos_meta,
          origem: "automatica",
        }));

        // Decomposicao automatica substitui a anterior (nao ha constraint unica
        // compativel com ON CONFLICT em (campanha_id, cd_municipio, nr_zona) —
        // o indice ux_metas_territorio usa COALESCE e o PostgREST nao o enxerga).
        const { error: errLimpa } = await (supabase as any)
          .from("metas_territorio")
          .delete()
          .eq("campanha_id", campanha.id)
          .eq("origem", "automatica");

        if (errLimpa) throw errLimpa;

        const { error: errTerritorio } = await (supabase as any)
          .from("metas_territorio")
          .insert(inserts);

        if (errTerritorio) throw errTerritorio;
      }

      setSuccess(true);
    } catch (err: any) {
      console.error(err);
      setErrorMsg("Erro ao salvar e decompor a meta.");
    } finally {
      setLoading(false);
    }
  };

  if (!campanha) {
    return (
      <div className="p-8 text-center text-outline font-mono">
        Selecione uma campanha ativa para definir metas.
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-6">
      <div className="flex items-center gap-3 border-b border-surface-border pb-4">
        <Target className="w-8 h-8 text-primary" />
        <div>
          <h1 className="text-headline-md text-primary uppercase">Planejador de Meta</h1>
          <p className="text-data-sm text-outline">Defina seu alvo eleitoral e o motor calculará a viabilidade.</p>
        </div>
      </div>

      {!success && (
        <form onSubmit={handleVerificar} className="bg-surface p-6 border border-surface-border flex flex-col gap-4">
          <div>
            <label className="text-label-caps text-on-surface-variant block mb-2">
              VOTOS-ALVO (Mínimo Estimado)
            </label>
            <input
              type="number"
              className="w-full bg-[#050505] border border-surface-border p-3 text-on-surface font-mono text-lg focus:border-primary outline-none"
              value={votos}
              onChange={(e) => setVotos(e.target.value)}
              placeholder="Ex: 45000"
              required
              min="1"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="bg-primary text-background font-bold uppercase tracking-wider py-3 hover:bg-primary/80 transition-colors disabled:opacity-50"
          >
            {loading ? "Calculando..." : "Verificar Viabilidade"}
          </button>
        </form>
      )}

      {errorMsg && (
        <div className="bg-critical/10 border border-critical p-6 flex flex-col gap-3">
          <div className="flex items-center gap-2 text-critical">
            <AlertTriangle className="w-6 h-6" />
            <h2 className="font-bold uppercase text-lg">Indisponível</h2>
          </div>
          <p className="text-on-surface">{errorMsg}</p>
          {motivoErro && (
            <p className="text-outline text-sm font-mono mt-2 p-3 bg-[#050505] border border-critical/30">
              {motivoErro}
            </p>
          )}
        </div>
      )}

      {viabilidade && !success && (
        <div className="bg-[#0E0E0E] border border-primary/30 p-6 space-y-6">
          <div className="flex items-center gap-2 border-b border-surface-border pb-3">
            <BrainCircuit className="w-5 h-5 text-primary" />
            <h2 className="text-label-caps text-primary">Análise de Viabilidade</h2>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="bg-surface border border-surface-border p-4">
              <span className="text-outline text-xs block mb-1">CLASSIFICAÇÃO</span>
              <span className={`text-xl font-bold uppercase ${
                viabilidade.viabilidade === 'viavel' ? 'text-primary' :
                viabilidade.viabilidade === 'apertada' ? 'text-warning' : 'text-critical'
              }`}>
                {viabilidade.viabilidade}
              </span>
            </div>
            <div className="bg-surface border border-surface-border p-4 relative group cursor-help">
              <span className="text-outline text-xs block mb-1">TETO HISTÓRICO DA UF</span>
              <span className="text-xl font-bold text-on-surface">{viabilidade.teto_historico?.toLocaleString("pt-BR")}</span>
              
              <div className="absolute left-0 top-full mt-2 hidden group-hover:block w-48 bg-[#050505] border border-surface-border p-2 z-10 text-[10px] text-outline font-mono">
                estimativa baseada em eleições anteriores, não é previsão de resultado
              </div>
            </div>
            <div className="bg-surface border border-surface-border p-4 relative group cursor-help">
              <span className="text-outline text-xs block mb-1">PISO ESTIMADO (CORTE)</span>
              <span className="text-xl font-bold text-on-surface">{viabilidade.piso_estimado?.toLocaleString("pt-BR")}</span>

              <div className="absolute left-0 top-full mt-2 hidden group-hover:block w-48 bg-[#050505] border border-surface-border p-2 z-10 text-[10px] text-outline font-mono">
                estimativa baseada em eleições anteriores, não é previsão de resultado
              </div>
            </div>
            <div className="bg-surface border border-surface-border p-4">
              <span className="text-outline text-xs block mb-1">VAGAS NO CARGO</span>
              <span className="text-xl font-bold text-on-surface">{viabilidade.vagas}</span>
            </div>
          </div>

          <div className="text-xs text-outline font-mono border-l-2 border-surface-border pl-3">
            {viabilidade.metodologia}
          </div>

          <div className="pt-4 flex gap-4">
            <button
              onClick={handleAceitar}
              disabled={loading}
              className="flex-1 bg-primary text-background font-bold uppercase tracking-wider py-3 hover:bg-primary/80 transition-colors disabled:opacity-50"
            >
              {loading ? "Gravando..." : "Aceitar e Decompor Territórios"}
            </button>
            <button
              onClick={() => { setViabilidade(null); setVotos(""); }}
              disabled={loading}
              className="px-6 border border-surface-border text-outline uppercase font-bold hover:bg-surface-high transition-colors"
            >
              Descartar
            </button>
          </div>
        </div>
      )}

      {success && (
        <div className="bg-primary/10 border border-primary p-8 text-center space-y-4">
          <CheckCircle className="w-12 h-12 text-primary mx-auto" />
          <h2 className="text-xl text-primary font-bold uppercase">Meta Estratégica Definida</h2>
          <p className="text-on-surface">
            O alvo de <strong className="text-primary">{parseInt(votos, 10).toLocaleString("pt-BR")} votos</strong> foi distribuído proporcionalmente aos municípios com base no potencial cruzado (IOC × Eleitorado).
          </p>
          <div className="pt-4">
            <button
              onClick={() => {
                setSuccess(false);
                setViabilidade(null);
                setVotos("");
              }}
              className="border border-primary text-primary px-6 py-2 uppercase font-bold text-sm hover:bg-primary hover:text-background transition-colors"
            >
              Revisar Meta
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
