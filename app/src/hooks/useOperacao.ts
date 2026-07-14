import { useEffect, useState } from "react";
import { supabase } from "~/lib/supabase";

export interface Tarefa {
  id: string;
  titulo: string;
  descricao: string | null;
  origem: string;
  status: "aberta" | "em_andamento" | "concluida" | "cancelada";
  prioridade: "alta" | "media" | "baixa";
  dono: string | null;
  prazo: string | null;
  dossie_hash: string | null;
  criado_em: string;
}

export interface Agenda {
  id: string;
  titulo: string;
  tipo: string;
  cd_municipio: string;
  data_hora: string;
  status: "planejada" | "realizada" | "cancelada";
}

export interface Lideranca {
  id: string;
  nome: string;
  cd_municipio: string;
  telefone: string | null;
  status: "ativa" | "inativa" | "potencial";
  consentimento_registrado: boolean;
}

export function useOperacao(campanha_id: string | null | undefined) {
  const [tarefas, setTarefas] = useState<Tarefa[]>([]);
  const [agendas, setAgendas] = useState<Agenda[]>([]);
  const [liderancas, setLiderancas] = useState<Lideranca[]>([]);
  const [loading, setLoading] = useState(true);

  // Views Data
  const [abandonados, setAbandonados] = useState<any[]>([]);
  const [eficiencia, setEficiencia] = useState<any>(null);
  const [semLideranca, setSemLideranca] = useState<any[]>([]);

  useEffect(() => {
    async function loadData() {
      if (!campanha_id) {
        setTarefas([]);
        setAgendas([]);
        setLiderancas([]);
        setAbandonados([]);
        setEficiencia(null);
        setSemLideranca([]);
        setLoading(false);
        return;
      }

      setLoading(true);
      try {
        const [
          resTarefas,
          resAgendas,
          resLiderancas,
          resAbandonados,
          resEficiencia,
          resSemLideranca
        ] = await Promise.all([
          supabase.from("tarefas").select("*").eq("campanha_id", campanha_id).order("criado_em", { ascending: false }),
          supabase.from("agendas").select("*").eq("campanha_id", campanha_id).order("data_hora", { ascending: true }),
          supabase.from("liderancas").select("*").eq("campanha_id", campanha_id).order("criado_em", { ascending: false }),
          supabase.from("vw_territorio_abandonado").select("*").eq("campanha_id", campanha_id),
          supabase.from("vw_eficiencia_agenda").select("*").eq("campanha_id", campanha_id).maybeSingle(),
          supabase.from("vw_cobertura_lideranca").select("*").eq("campanha_id", campanha_id)
        ]);

        if (!resTarefas.error) setTarefas(resTarefas.data || []);
        if (!resAgendas.error) setAgendas(resAgendas.data || []);
        if (!resLiderancas.error) setLiderancas(resLiderancas.data || []);
        
        if (!resAbandonados.error) setAbandonados(resAbandonados.data || []);
        if (!resEficiencia.error) setEficiencia(resEficiencia.data || null);
        if (!resSemLideranca.error) setSemLideranca(resSemLideranca.data || []);

      } catch (err) {
        console.error("Erro ao carregar operação:", err);
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, [campanha_id]);

  const updateTarefaStatus = async (id: string, novoStatus: Tarefa["status"]) => {
    const { error } = await (supabase as any).from("tarefas").update({ status: novoStatus }).eq("id", id);
    if (!error) {
      setTarefas((prev) => prev.map((t) => (t.id === id ? { ...t, status: novoStatus } : t)));
    }
  };

  return { 
    tarefas, agendas, liderancas, 
    abandonados, eficiencia, semLideranca, 
    loading, updateTarefaStatus 
  };
}
