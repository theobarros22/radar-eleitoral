import { createFileRoute } from "@tanstack/react-router";
import { useCampanha } from "~/hooks/useCampanha";
import { useOperacao, Tarefa } from "~/hooks/useOperacao";
import { useTerritoriosReais } from "~/hooks/useTerritoriosReais";
import { InteligenciaSuperior } from "~/components/candidato/InteligenciaSuperior";
import { 
  ClipboardList, Calendar, Users, MapPinned,
  CheckCircle, Clock, AlertTriangle, ShieldAlert
} from "lucide-react";
import { format } from "date-fns";

export const Route = createFileRoute("/operacao/")({
  component: OperacaoDashboard,
});

function OperacaoDashboard() {
  const { campanha } = useCampanha();
  const { 
    tarefas, agendas, liderancas, 
    abandonados, eficiencia, semLideranca, 
    loading, updateTarefaStatus 
  } = useOperacao(campanha?.id);
  const { territorios, loading: loadingTerritorios } = useTerritoriosReais(12);

  if (!campanha) {
    return (
      <div className="p-8 text-center text-outline font-mono">
        Selecione uma campanha ativa para ver a operação.
      </div>
    );
  }

  if (loading) {
    return <div className="p-8 text-center text-on-surface animate-pulse">Carregando operação...</div>;
  }

  const maskPhone = (phone: string | null) => {
    if (!phone) return "N/D";
    return phone.replace(/(\d{2})\d{4,5}(\d{4})/, "($1) 9****-$2");
  };

  const tarefasPorStatus = {
    aberta: tarefas.filter(t => t.status === "aberta"),
    em_andamento: tarefas.filter(t => t.status === "em_andamento"),
    concluida: tarefas.filter(t => t.status === "concluida"),
  };

  return (
    <div className="max-w-7xl mx-auto p-6 space-y-8">
      {/* CABEÇALHO */}
      <div className="flex items-center gap-3 border-b border-surface-border pb-4">
        <ClipboardList className="w-8 h-8 text-primary" />
        <div>
          <h1 className="text-headline-md text-primary uppercase">Operação de Campanha</h1>
          <p className="text-data-sm text-outline">Gestão de tarefas, agendas e lideranças no território.</p>
        </div>
      </div>

      {/* MÉTRICAS (Views) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-surface border border-surface-border p-4">
          <div className="flex items-center gap-2 mb-2 text-warning">
            <AlertTriangle className="w-4 h-4" />
            <h3 className="text-label-caps">Territórios Abandonados</h3>
          </div>
          <p className="text-2xl text-on-surface font-bold">{abandonados.length}</p>
          <p className="text-xs text-outline mt-1 font-mono">Alta prioridade, s/ agenda há +21d</p>
        </div>
        <div className="bg-surface border border-surface-border p-4">
          <div className="flex items-center gap-2 mb-2 text-primary">
            <Calendar className="w-4 h-4" />
            <h3 className="text-label-caps">Eficiência de Agenda (30d)</h3>
          </div>
          <p className="text-2xl text-on-surface font-bold">
            {eficiencia?.pct_agendas_score_alto_30d !== undefined ? `${eficiencia.pct_agendas_score_alto_30d}%` : "N/D"}
          </p>
          <p className="text-xs text-outline mt-1 font-mono">Agendas em áreas de alto score</p>
        </div>
        <div className="bg-surface border border-surface-border p-4">
          <div className="flex items-center gap-2 mb-2 text-critical">
            <Users className="w-4 h-4" />
            <h3 className="text-label-caps">Prioridades sem Liderança</h3>
          </div>
          <p className="text-2xl text-on-surface font-bold">{semLideranca.length}</p>
          <p className="text-xs text-outline mt-1 font-mono">Alto score, zero líderes ativos</p>
        </div>
      </div>

      <section className="space-y-4">
        <div className="flex items-center gap-2 border-b border-surface-border pb-2"><MapPinned className="w-4 h-4 text-primary" /><div><h2 className="text-label-caps text-on-surface">Direcionamento de Rua</h2><p className="text-xs text-outline">Sinais agregados por território; não infere opinião de pessoas.</p></div></div>
        {loadingTerritorios ? <p className="text-xs text-outline">Calculando prioridades territoriais...</p> : <div className="grid grid-cols-1 md:grid-cols-3 gap-4">{territorios.slice(0, 6).map((t) => <div key={t.id} className="bg-surface border border-surface-border p-4"><p className="font-bold">{t.name}</p><p className="text-xs text-primary mt-1">{t.priorityLevel} prioridade · score {t.priorityScore.toFixed(1)}</p><p className="text-xs text-on-surface-variant mt-2">Histórico agregado: afinidade {t.iat.toFixed(1)} · risco {t.risk.toFixed(1)} · concorrência {t.competition.toFixed(1)}</p><p className="text-xs text-outline mt-2">Ação: {t.recommendedAction}</p><p className="text-[10px] text-outline mt-2">Confiança {t.confidenceLevel} · {t.dataNote}</p></div>)}</div>}
      </section>

      <section className="h-[620px] border border-surface-border bg-[#0E0E0E]">
        <InteligenciaSuperior campanhaId={campanha.id} cdMunicipio={campanha.nm_municipio ?? null} sgUf={campanha.sg_uf} />
      </section>

      {/* KANBAN DE TAREFAS */}
      <section className="space-y-4">
        <h2 className="text-label-caps text-on-surface border-b border-surface-border pb-2">Kanban de Tarefas</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Coluna: ABERTA */}
          <div className="bg-[#050505] border border-surface-border p-3 flex flex-col gap-3 min-h-[300px]">
            <h3 className="text-xs text-outline font-bold uppercase mb-2">A Fazer ({tarefasPorStatus.aberta.length})</h3>
            {tarefasPorStatus.aberta.map(t => (
              <TarefaCard key={t.id} tarefa={t} onMove={(s) => updateTarefaStatus(t.id, s)} />
            ))}
          </div>
          {/* Coluna: EM ANDAMENTO */}
          <div className="bg-[#050505] border border-surface-border p-3 flex flex-col gap-3 min-h-[300px]">
            <h3 className="text-xs text-primary font-bold uppercase mb-2">Em Andamento ({tarefasPorStatus.em_andamento.length})</h3>
            {tarefasPorStatus.em_andamento.map(t => (
              <TarefaCard key={t.id} tarefa={t} onMove={(s) => updateTarefaStatus(t.id, s)} />
            ))}
          </div>
          {/* Coluna: CONCLUIDA */}
          <div className="bg-[#050505] border border-surface-border p-3 flex flex-col gap-3 min-h-[300px]">
            <h3 className="text-xs text-outline font-bold uppercase mb-2 opacity-50">Concluído ({tarefasPorStatus.concluida.length})</h3>
            {tarefasPorStatus.concluida.map(t => (
              <TarefaCard key={t.id} tarefa={t} onMove={(s) => updateTarefaStatus(t.id, s)} />
            ))}
          </div>
        </div>
      </section>

      {/* AGENDAS E LIDERANÇAS */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <section className="space-y-4">
          <h2 className="text-label-caps text-on-surface border-b border-surface-border pb-2 flex items-center gap-2">
            <Calendar className="w-4 h-4" /> Próximas Agendas
          </h2>
          <div className="bg-surface border border-surface-border flex flex-col divide-y divide-surface-border">
            {agendas.length === 0 ? (
              <p className="p-4 text-outline font-mono text-xs">Nenhuma agenda encontrada.</p>
            ) : (
              agendas.map(a => (
                <div key={a.id} className="p-3 flex justify-between items-center hover:bg-surface-high transition-colors">
                  <div>
                    <p className="text-on-surface text-sm font-medium">{a.titulo}</p>
                    <p className="text-xs text-outline font-mono mt-1">
                      {format(new Date(a.data_hora), "dd/MM/yyyy HH:mm")} · {a.cd_municipio}
                    </p>
                  </div>
                  <span className={`text-[10px] uppercase px-2 py-0.5 border ${
                    a.status === 'planejada' ? 'border-primary/50 text-primary' : 
                    a.status === 'realizada' ? 'border-surface-border text-outline' : 'border-critical/50 text-critical'
                  }`}>
                    {a.status}
                  </span>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="text-label-caps text-on-surface border-b border-surface-border pb-2 flex items-center gap-2">
            <Users className="w-4 h-4" /> Lideranças Ativas
          </h2>
          <div className="bg-surface border border-surface-border flex flex-col divide-y divide-surface-border">
            {liderancas.length === 0 ? (
              <p className="p-4 text-outline font-mono text-xs">Nenhuma liderança cadastrada.</p>
            ) : (
              liderancas.map(l => (
                <div key={l.id} className="p-3 flex justify-between items-center hover:bg-surface-high transition-colors">
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-on-surface text-sm font-medium">{l.nome}</p>
                      {!l.consentimento_registrado && (
                        <div className="flex items-center gap-1 text-warning bg-warning/10 px-1 py-0.5 rounded text-[10px]" title="Sem consentimento registrado (LGPD)">
                          <ShieldAlert className="w-3 h-3" /> LGPD
                        </div>
                      )}
                    </div>
                    <p className="text-xs text-outline font-mono mt-1">
                      Mun: {l.cd_municipio} · Tel: {l.consentimento_registrado ? l.telefone : maskPhone(l.telefone)}
                    </p>
                  </div>
                  <span className={`text-[10px] uppercase px-2 py-0.5 border ${
                    l.status === 'ativa' ? 'border-primary/50 text-primary' : 
                    l.status === 'potencial' ? 'border-warning/50 text-warning' : 'border-surface-border text-outline'
                  }`}>
                    {l.status}
                  </span>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

    </div>
  );
}

function TarefaCard({ tarefa, onMove }: { tarefa: Tarefa, onMove: (s: Tarefa["status"]) => void }) {
  return (
    <div className={`p-3 border bg-surface flex flex-col gap-2 ${
      tarefa.status === 'concluida' ? 'opacity-50 border-surface-border' : 
      tarefa.prioridade === 'alta' ? 'border-critical/50' : 'border-surface-border'
    }`}>
      <div className="flex justify-between items-start gap-2">
        <p className="text-on-surface text-sm font-bold leading-tight">{tarefa.titulo}</p>
        <span className={`text-[9px] uppercase font-mono px-1 border ${
          tarefa.prioridade === 'alta' ? 'border-critical text-critical' : 'border-surface-border text-outline'
        }`}>{tarefa.prioridade}</span>
      </div>
      {tarefa.descricao && <p className="text-xs text-on-surface-variant line-clamp-2">{tarefa.descricao}</p>}
      <div className="flex items-center gap-2 text-[10px] text-outline font-mono mt-1">
        <span className="bg-surface-subtle px-1">{tarefa.origem.replace('_', ' ')}</span>
        {tarefa.dono && <span className="text-primary">@{tarefa.dono}</span>}
      </div>

      {tarefa.status !== 'concluida' && (
        <div className="flex gap-2 mt-2 pt-2 border-t border-surface-border/50">
          {tarefa.status === 'aberta' && (
            <button onClick={() => onMove("em_andamento")} className="text-[10px] uppercase text-primary hover:underline">
              Iniciar
            </button>
          )}
          {tarefa.status === 'em_andamento' && (
            <>
              <button onClick={() => onMove("concluida")} className="text-[10px] uppercase text-primary hover:underline">
                Concluir
              </button>
              <button onClick={() => onMove("aberta")} className="text-[10px] uppercase text-outline hover:underline">
                Voltar
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
