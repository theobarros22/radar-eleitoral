import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Building2, MapPin, Newspaper, Search } from "lucide-react";
import { supabase } from "~/lib/supabase";
import { useCampanha } from "~/hooks/useCampanha";

type Municipio = { cd_municipio_tse: number; nm_municipio: string };
type Candidato = { nm_urna: string; sg_partido: string; cd_cargo: number; qt_votos_nominais: number; ds_sit_tot_turno: string };
type Partido = { sg_partido: string; espectro: string };

function DiligenciaPage() {
  const { campanha } = useCampanha();
  const [municipios, setMunicipios] = useState<Municipio[]>([]);
  const [codigo, setCodigo] = useState("");
  const [candidatos, setCandidatos] = useState<Candidato[]>([]);
  const [partidos, setPartidos] = useState<Partido[]>([]);
  const [noticias, setNoticias] = useState<any[]>([]);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => { if (!campanha?.sg_uf) return; void (async () => { const { data, error } = await (supabase as any).from("municipios_correspondencia").select("cd_municipio_tse,nm_municipio").eq("sg_uf", campanha.sg_uf).order("nm_municipio"); if (error) setErro(error.message); else setMunicipios(data ?? []); })(); }, [campanha?.sg_uf]);
  async function consultar() {
    if (!codigo || !campanha) return;
    setErro(null);
    const [cand, part, news] = await Promise.all([
      (supabase as any).from("tse_candidatos").select("nm_urna,sg_partido,cd_cargo,qt_votos_nominais,ds_sit_tot_turno").eq("sg_uf", campanha.sg_uf).eq("cd_municipio", Number(codigo)).eq("ano_eleicao", 2024).in("cd_cargo", [11, 13]).order("qt_votos_nominais", { ascending: false }),
      (supabase as any).from("partidos_espectro").select("sg_partido,espectro"),
      (supabase as any).from("inteligencia_territorial").select("id,titulo,resumo,tema,urgencia").eq("campanha_id", campanha.id).eq("cd_municipio", Number(codigo)).eq("ativo", true).order("urgencia", { ascending: false }).limit(8),
    ]);
    if (cand.error || part.error || news.error) setErro(cand.error?.message ?? part.error?.message ?? news.error?.message ?? "Falha na consulta");
    setCandidatos(cand.data ?? []); setPartidos(part.data ?? []); setNoticias(news.data ?? []);
  }
  const prefeito = candidatos.find((c) => c.cd_cargo === 11 && /ELEITO/i.test(c.ds_sit_tot_turno ?? ""));
  const vereadores = candidatos.filter((c) => c.cd_cargo === 13 && /ELEITO/i.test(c.ds_sit_tot_turno ?? ""));
  const espectro = new Map(partidos.map((p) => [p.sg_partido, p.espectro]));
  const blocos = ["esquerda", "centro-esquerda", "centro", "centro-direita", "direita"].map((nome) => ({ nome, itens: vereadores.filter((v) => espectro.get(v.sg_partido) === nome) }));
  return <div className="max-w-6xl mx-auto p-6 space-y-6"><header className="flex gap-3 items-center"><MapPin className="text-primary w-7 h-7" /><div><h1 className="text-lg font-bold">Dossiê de Diligência Municipal</h1><p className="text-xs text-outline">Leitura política e dores locais para deslocamento e reunião.</p></div></header><div className="flex gap-2"><select value={codigo} onChange={(e) => setCodigo(e.target.value)} className="flex-1 bg-surface border border-surface-border p-3"><option value="">Selecione a cidade</option>{municipios.map((m) => <option key={m.cd_municipio_tse} value={m.cd_municipio_tse}>{m.nm_municipio}</option>)}</select><button onClick={consultar} disabled={!codigo} className="border border-primary text-primary px-5"><Search className="inline w-4 h-4 mr-2" />GERAR DOSSIÊ</button></div>{erro && <p className="text-critical text-sm">{erro}</p>}{codigo && <div className="grid md:grid-cols-2 gap-4"><section className="border border-surface-border p-4"><h2 className="text-primary text-xs font-mono mb-3"><Building2 className="inline w-4 h-4 mr-2" />PODER MUNICIPAL — BASE TSE 2024</h2><p className="text-sm">Prefeito eleito: <b>{prefeito ? `${prefeito.nm_urna} · ${prefeito.sg_partido}` : "não identificado na base"}</b></p><div className="mt-4 grid grid-cols-2 gap-2">{blocos.map((b) => <div key={b.nome} className="border border-surface-border p-2"><p className="text-[10px] text-outline uppercase">{b.nome}</p><p className="text-xl text-primary">{b.itens.length}</p><p className="text-[10px]">{[...new Set(b.itens.map((i) => i.sg_partido))].join(", ") || "—"}</p></div>)}</div></section><section className="border border-surface-border p-4"><h2 className="text-primary text-xs font-mono mb-3"><Newspaper className="inline w-4 h-4 mr-2" />DORES E SINAIS LOCAIS</h2>{noticias.length ? noticias.map((n) => <div key={n.id} className="border-t border-surface-border py-3"><p className="text-sm font-bold">{n.titulo}</p><p className="text-xs text-outline">{n.tema} · urgência {n.urgencia}/10</p><p className="text-xs mt-1">{n.resumo}</p></div>) : <p className="text-sm text-outline">Sem notícias locais indexadas. Isso é lacuna de cobertura, não ausência de problemas.</p>}</section></div>}<p className="text-[10px] text-outline">Dados partidários e eleitorais são agregados e históricos; não permitem inferir opinião individual de eleitores.</p></div>;
}
export const Route = createFileRoute("/diligencia/")({ component: DiligenciaPage });
