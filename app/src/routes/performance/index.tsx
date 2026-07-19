import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { AlertTriangle, BarChart3, Database, DollarSign, Eye, Loader2, Target, Upload } from "lucide-react";
import { supabase } from "~/lib/supabase";
import { invokeEdgeFunction } from "~/lib/edgeHelpers";
import { useCampanha } from "~/hooks/useCampanha";
import { useSocialAnalytics } from "~/hooks/useSocialAnalytics";
import SocialDataUpload from "~/components/radar/SocialDataUpload";

type Aba = "plano" | "dados";
type PlanoMidia = {
  plan_id: string;
  version: number;
  iqm: number;
  lacunas: string[];
  allocations: Array<Record<string, unknown>>;
  budget: Record<string, unknown>;
  compliance: Record<string, unknown>;
};

const hoje = new Date().toISOString().slice(0, 10);
const emTrintaDias = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
const moeda = (value: unknown) => `R$ ${Number(value ?? 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`;
const texto = (value: unknown) => value == null || value === "" ? "—" : String(value);

function PerformanceMidiaPage() {
  const { campanha, loading: loadingCampanha } = useCampanha();
  const { dados: dadosSociais, contexto: contextoSocial, recarregar } = useSocialAnalytics(campanha?.id ?? null);
  const [aba, setAba] = useState<Aba>("plano");
  const [gerando, setGerando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [plano, setPlano] = useState<PlanoMidia | null>(null);
  const [form, setForm] = useState({ orcamento_total: "", data_inicio: hoje, data_fim: emTrintaDias, fase: "reconhecimento", objetivo: "Alcance e reconhecimento", territorios_obrigatorios: "" });

  const atualizar = (campo: keyof typeof form, valor: string) => setForm((atual) => ({ ...atual, [campo]: valor }));

  async function gerarPlano(event: React.FormEvent) {
    event.preventDefault();
    if (!campanha?.id) return;
    setGerando(true);
    setErro(null);
    try {
      const territorios = form.territorios_obrigatorios.split(",").map((item) => item.trim()).filter(Boolean);
      const { data, error } = await invokeEdgeFunction("gerar-plano-midia", {
        body: {
          campanha_id: campanha.id,
          orcamento_total: Number(form.orcamento_total),
          data_inicio: form.data_inicio,
          data_fim: form.data_fim,
          fase: form.fase,
          objetivo: form.objetivo,
          ...(territorios.length ? { territorios_obrigatorios: territorios } : {}),
        },
      });
      if (error) throw error;
      if (!data?.plan_id) throw new Error(data?.error ?? "Plano não retornado");
      setPlano(data as PlanoMidia);
    } catch (error) {
      setErro(error instanceof Error ? error.message : "Erro ao gerar plano");
    } finally {
      setGerando(false);
    }
  }

  if (loadingCampanha) return <div className="h-[calc(100vh-6rem)] grid place-items-center text-primary font-mono">CARREGANDO CAMPANHA...</div>;

  return <div className="h-[calc(100vh-6rem)] overflow-y-auto p-6 space-y-6">
    <header className="flex items-center justify-between">
      <div className="flex items-center gap-3"><BarChart3 className="w-6 h-6 text-primary" /><div><h1 className="text-lg font-bold">Radar de Mídia Eleitoral</h1><p className="text-xs text-on-surface-variant">{campanha?.nome_candidato} · {campanha?.cargo} · {campanha?.sg_uf}</p></div></div>
      {plano && <span className="text-[10px] border border-primary/40 text-primary px-3 py-1">PLANO v{plano.version}</span>}
    </header>

    {contextoSocial && <div className="bg-primary/5 border border-primary/20 p-4 flex gap-3"><Database className="w-4 h-4 text-primary shrink-0" /><p className="text-xs text-on-surface-variant">Dados autorizados ativos: CPM {moeda(contextoSocial.cpmMedio)} · CPC {moeda(contextoSocial.cpcMedio)} · engajamento {(contextoSocial.taxaEngajamentoMedia * 100).toFixed(2)}%.</p></div>}

    <nav className="flex border-b border-surface-border">
      {(["plano", "dados"] as Aba[]).map((item) => <button key={item} onClick={() => setAba(item)} className={`px-5 py-2.5 text-sm font-mono tracking-widest ${aba === item ? "border-b-2 border-primary text-primary" : "text-on-surface-variant"}`}>{item === "plano" ? <><Eye className="inline w-3 h-3 mr-2" />PLANO</> : <><Upload className="inline w-3 h-3 mr-2" />DADOS DE MÍDIA ({dadosSociais.length})</>}</button>)}
    </nav>

    {aba === "plano" && <>
      <form onSubmit={gerarPlano} className="bg-surface-low border border-surface-border p-6 grid grid-cols-1 md:grid-cols-3 gap-4">
        <label className="text-xs">Orçamento total (R$)<input required min="1" type="number" value={form.orcamento_total} onChange={(e) => atualizar("orcamento_total", e.target.value)} className="mt-1 w-full bg-surface border border-surface-border p-2" /></label>
        <label className="text-xs">Início<input required type="date" value={form.data_inicio} onChange={(e) => atualizar("data_inicio", e.target.value)} className="mt-1 w-full bg-surface border border-surface-border p-2" /></label>
        <label className="text-xs">Fim<input required type="date" min={form.data_inicio} value={form.data_fim} onChange={(e) => atualizar("data_fim", e.target.value)} className="mt-1 w-full bg-surface border border-surface-border p-2" /></label>
        <label className="text-xs">Fase<select value={form.fase} onChange={(e) => atualizar("fase", e.target.value)} className="mt-1 w-full bg-surface border border-surface-border p-2"><option value="reconhecimento">reconhecimento</option><option value="autoridade">autoridade</option><option value="mobilizacao">mobilização</option><option value="reta_final">reta final</option></select></label>
        <label className="text-xs">Objetivo<input required value={form.objetivo} onChange={(e) => atualizar("objetivo", e.target.value)} className="mt-1 w-full bg-surface border border-surface-border p-2" /></label>
        <label className="text-xs">Territórios obrigatórios <span className="text-outline">(opcional, separados por vírgula)</span><input value={form.territorios_obrigatorios} onChange={(e) => atualizar("territorios_obrigatorios", e.target.value)} className="mt-1 w-full bg-surface border border-surface-border p-2" /></label>
        <div className="md:col-span-3 flex justify-end"><button disabled={gerando || !campanha} className="flex items-center gap-2 bg-primary text-[#050505] px-5 py-2.5 text-sm font-bold disabled:opacity-50">{gerando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Target className="w-4 h-4" />}{gerando ? "GERANDO PLANO..." : "GERAR PLANO"}</button></div>
      </form>
      {erro && <div className="bg-critical/10 border border-critical/30 p-4 flex gap-3 text-critical"><AlertTriangle className="w-5 h-5 shrink-0" />{erro}</div>}
      {!plano && !erro && <div className="bg-surface-low border border-surface-border p-10 text-center text-on-surface-variant">Informe orçamento, período e fase para gerar um plano territorial auditável.</div>}
      {plano && <section className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4"><div className="bg-surface-low border border-primary/30 p-4"><p className="text-[10px] text-outline">IQM</p><p className="text-3xl font-mono font-bold text-primary">{plano.iqm}/100</p></div><div className="md:col-span-2 bg-surface-low border border-surface-border p-4"><p className="text-[10px] text-outline mb-2">LACUNAS DECLARADAS</p><p className="text-sm">{plano.lacunas?.length ? plano.lacunas.join(" · ") : "Nenhuma lacuna declarada."}</p></div></div>
        <div className="bg-surface-low border border-surface-border p-6"><h2 className="text-[10px] text-outline mb-4 flex items-center gap-2"><DollarSign className="w-3 h-3" />ORÇAMENTO</h2><div className="grid grid-cols-2 md:grid-cols-4 gap-3">{Object.entries(plano.budget ?? {}).map(([chave, valor]) => <div key={chave} className="border border-surface-border p-3"><p className="text-[10px] text-outline uppercase">{chave.replaceAll("_", " ")}</p><p className="font-mono text-primary">{typeof valor === "number" ? moeda(valor) : texto(valor)}</p></div>)}</div></div>
        <div className="bg-surface-low border border-surface-border overflow-x-auto"><table className="w-full text-xs"><thead className="text-outline"><tr><th className="p-3 text-left">TERRITÓRIO</th><th className="p-3 text-left">IPM</th><th className="p-3 text-left">CLASSE</th><th className="p-3 text-left">FCT</th><th className="p-3 text-left">ORÇAMENTO</th><th className="p-3 text-left">JUSTIFICATIVA</th></tr></thead><tbody>{(plano.allocations ?? []).map((item, index) => <tr key={String(item.id ?? index)} className="border-t border-surface-border"><td className="p-3">{texto(item.cd_municipio ?? item.territorio ?? item.nome ?? item.municipio)}</td><td className="p-3 font-mono text-primary">{texto(item.ipm)}</td><td className="p-3">{texto(item.classificacao ?? item.classe)}</td><td className="p-3">{texto(item.fct)}</td><td className="p-3 font-mono">{moeda(item.orcamento_sugerido ?? item.orcamento)}</td><td className="p-3 text-on-surface-variant">{texto((item.justificativa as Record<string, unknown> | undefined)?.motivo ?? item.justificativa)}</td></tr>)}</tbody></table></div>
        <div className="bg-surface-low border border-surface-border p-4 text-xs text-on-surface-variant">Compliance: {texto(plano.compliance?.status ?? plano.compliance?.mensagem ?? "validação pendente")}</div>
      </section>}
    </>}

    {aba === "dados" && <div className="space-y-6"><div className="bg-surface-low border border-surface-border p-6"><h2 className="text-[10px] text-primary tracking-widest font-bold mb-3">IMPORTAR DADOS DE MÍDIA</h2><p className="text-xs text-on-surface-variant mb-5">Importe relatórios autorizados para elevar a qualidade do plano. A ausência de dados não é preenchida com estimativas.</p>{campanha?.id && <SocialDataUpload campanhaId={campanha.id} onSucesso={recarregar} />}</div>{dadosSociais.length > 0 && <div className="bg-surface-low border border-surface-border p-6 space-y-2"><h2 className="text-[10px] text-outline">IMPORTAÇÕES SALVAS ({dadosSociais.length})</h2>{dadosSociais.map((d) => <div key={d.id} className="border border-surface-border p-3 text-xs">{d.arquivo_nome} · {d.plataforma} · {d.periodo_inicio} → {d.periodo_fim}</div>)}</div>}</div>}
  </div>;
}

export const Route = createFileRoute("/performance/")({ component: PerformanceMidiaPage });
