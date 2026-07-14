import { createFileRoute } from "@tanstack/react-router";
import { useState, useMemo, useEffect } from "react";
import {
  BookOpen,
  Search,
  Filter,
  FileText,
  Clock,
  MapPin,
  Tag,
  ShieldCheck,
  ShieldAlert,
  Download,
  Trash2,
  Calendar,
  Eye,
  AlertTriangle
} from "lucide-react";
import { useCampanha } from "~/hooks/useCampanha";
import { getBibliotecaItems, type BibliotecaItem } from "~/lib/biblioteca";

function BibliotecaPage() {
  const { campanha } = useCampanha();
  const [items, setItems] = useState<BibliotecaItem[]>([]);
  const [selectedItem, setSelectedItem] = useState<BibliotecaItem | null>(null);

  // Filtros
  const [search, setSearch] = useState("");
  const [filtroTipo, setFiltroTipo] = useState<string>("todos");
  const [filtroStatus, setFiltroStatus] = useState<string>("todos");
  const [filtroRisco, setFiltroRisco] = useState<string>("todos");
  const [filtroJuridico, setFiltroJuridico] = useState<string>("todos");

  useEffect(() => {
    if (campanha?.id) {
      setItems(getBibliotecaItems(campanha.id));
    }
  }, [campanha]);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const matchText =
        item.titulo.toLowerCase().includes(search.toLowerCase()) ||
        item.conteudo.toLowerCase().includes(search.toLowerCase()) ||
        item.tema.toLowerCase().includes(search.toLowerCase()) ||
        item.territorio.toLowerCase().includes(search.toLowerCase());

      const matchTipo = filtroTipo === "todos" || item.tipo === filtroTipo;
      const matchStatus = filtroStatus === "todos" || item.status === filtroStatus;
      const matchRisco = filtroRisco === "todos" || item.risco === filtroRisco;
      const matchJuridico = filtroJuridico === "todos" || item.status_juridico === filtroJuridico;

      return matchText && matchTipo && matchStatus && matchRisco && matchJuridico;
    });
  }, [items, search, filtroTipo, filtroStatus, filtroRisco, filtroJuridico]);

  const handleDeleteItem = (id: string) => {
    if (!campanha?.id) return;
    const key = `radar_biblioteca_${campanha.id}`;
    const updated = items.filter((x) => x.id !== id);
    localStorage.setItem(key, JSON.stringify(updated));
    setItems(updated);
    if (selectedItem?.id === id) {
      setSelectedItem(null);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "Aprovado":
      case "Publicado":
        return "text-[#58FF3A] border-[#58FF3A]/30 bg-[#58FF3A]/5";
      case "Atenção":
      case "Em validação":
        return "text-[#FFB800] border-[#FFB800]/30 bg-[#FFB800]/5";
      case "Risco":
      case "Revisar":
        return "text-[#FF8C00] border-[#FF8C00]/30 bg-[#FF8C00]/5";
      case "Reprovado":
        return "text-[#FF5C5C] border-[#FF5C5C]/30 bg-[#FF5C5C]/5";
      default:
        return "text-outline border-surface-border bg-surface-subtle";
    }
  };

  const getJuridicoIcon = (status: string) => {
    switch (status) {
      case "Aprovado":
        return <ShieldCheck className="w-4 h-4 text-[#58FF3A]" />;
      case "Reprovado":
      case "Risco":
        return <ShieldAlert className="w-4 h-4 text-[#FF5C5C]" />;
      default:
        return <ShieldAlert className="w-4 h-4 text-[#FFB800]" />;
    }
  };

  return (
    <div className="space-y-6 font-mono text-xs text-on-surface">
      <div className="flex justify-between items-center border-b border-surface-border pb-4">
        <div className="flex items-center gap-3">
          <BookOpen className="w-6 h-6 text-primary" />
          <div>
            <h1 className="text-headline-md font-bold text-on-surface uppercase tracking-tight">Biblioteca da Campanha</h1>
            <p className="text-[9px] text-outline uppercase mt-0.5">Repositório de ativos táticos e diretrizes de comunicação</p>
          </div>
        </div>
      </div>

      {/* Grid de Filtros */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-3 bg-[#0E0E0E] p-4 border border-surface-border">
        {/* Busca */}
        <div className="col-span-1 md:col-span-2 relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-outline" />
          <input
            type="text"
            placeholder="Buscar por termo, território, tema..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-[#050505] border border-surface-border pl-9 pr-3 py-2 text-on-surface outline-none focus:border-primary"
          />
        </div>

        {/* Tipo */}
        <div>
          <select
            value={filtroTipo}
            onChange={(e) => setFiltroTipo(e.target.value)}
            className="w-full bg-[#050505] border border-surface-border p-2 outline-none focus:border-primary"
          >
            <option value="todos">Tipo: Todos</option>
            <option value="Narrativa">Narrativas</option>
            <option value="Roteiro">Roteiros</option>
            <option value="Discurso">Discursos</option>
            <option value="Criativo">Criativos</option>
            <option value="Anúncio">Anúncios</option>
            <option value="Crise">Crises</option>
            <option value="Diagnóstico">Diagnósticos</option>
            <option value="Relatório">Relatórios</option>
          </select>
        </div>

        {/* Status */}
        <div>
          <select
            value={filtroStatus}
            onChange={(e) => setFiltroStatus(e.target.value)}
            className="w-full bg-[#050505] border border-surface-border p-2 outline-none focus:border-primary"
          >
            <option value="todos">Status: Todos</option>
            <option value="Aprovado">Aprovado</option>
            <option value="Atenção">Atenção</option>
            <option value="Risco">Risco</option>
            <option value="Rascunho">Rascunho</option>
            <option value="Publicado">Publicado</option>
          </select>
        </div>

        {/* Status Jurídico */}
        <div>
          <select
            value={filtroJuridico}
            onChange={(e) => setFiltroJuridico(e.target.value)}
            className="w-full bg-[#050505] border border-surface-border p-2 outline-none focus:border-primary"
          >
            <option value="todos">Jurídico: Todos</option>
            <option value="Aprovado">Aprovado</option>
            <option value="Atenção">Atenção</option>
            <option value="Risco">Risco</option>
            <option value="Reprovado">Reprovado</option>
            <option value="Sem validação">Sem Validação</option>
          </select>
        </div>
      </div>

      {/* Grid Principal */}
      <div className="grid grid-cols-12 gap-6">
        
        {/* Lista de Ativos */}
        <div className="col-span-12 lg:col-span-6 space-y-3">
          {filteredItems.length === 0 ? (
            <div className="p-8 border border-dashed border-surface-border text-center text-outline bg-surface-subtle/5">
              Nenhum ativo de campanha localizado com os filtros informados.
            </div>
          ) : (
            filteredItems.map((item) => (
              <div
                key={item.id}
                onClick={() => setSelectedItem(item)}
                className={`p-4 border transition-all cursor-pointer flex flex-col justify-between ${
                  selectedItem?.id === item.id
                    ? "border-primary bg-primary/5 shadow-[0_0_10px_rgba(88,255,58,0.1)]"
                    : "border-surface-border bg-[#0E0E0E] hover:border-primary/40"
                }`}
              >
                <div>
                  <div className="flex justify-between items-start gap-2 mb-2">
                    <span className="text-[9px] bg-primary/10 border border-primary/20 text-primary px-1.5 py-0.5 uppercase tracking-wider">
                      {item.tipo}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className={`text-[8px] font-bold px-1.5 py-0.5 border ${getStatusColor(item.status)}`}>
                        {(item.status ?? "SEM STATUS").toUpperCase()}
                      </span>
                      {getJuridicoIcon(item.status_juridico)}
                    </div>
                  </div>
                  <h3 className="font-bold text-on-surface text-sm mb-2 leading-tight">
                    {item.titulo}
                  </h3>
                  <p className="text-[11px] text-on-surface-variant line-clamp-2 leading-relaxed">
                    {item.conteudo}
                  </p>
                </div>

                <div className="flex justify-between items-center mt-3 pt-3 border-t border-surface-border/50 text-[9px] text-outline">
                  <div className="flex gap-3">
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3 h-3" /> {item.territorio}
                    </span>
                    <span className="flex items-center gap-1">
                      <Tag className="w-3 h-3" /> {item.tema}
                    </span>
                  </div>
                  <span className="flex items-center gap-1 font-mono">
                    <Calendar className="w-3 h-3" /> {new Date(item.data).toLocaleDateString("pt-BR")}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Detalhe do Ativo Selecionado */}
        <div className="col-span-12 lg:col-span-6 bg-[#0E0E0E] border border-surface-border p-6 flex flex-col justify-between h-fit sticky top-6 min-h-[450px]">
          {selectedItem ? (
            <div className="space-y-5 flex-1 flex flex-col justify-between">
              <div>
                <div className="flex justify-between items-start border-b border-surface-border pb-3 mb-4">
                  <div>
                    <span className="text-[9px] bg-primary/10 border border-primary/20 text-primary px-2 py-0.5 font-bold uppercase tracking-wider">
                      {selectedItem.tipo}
                    </span>
                    <h2 className="text-sm font-bold text-on-surface uppercase tracking-tight mt-2">{selectedItem.titulo}</h2>
                    <div className="flex gap-3 text-[9px] text-outline mt-1 uppercase font-mono">
                      <span>Origem: {selectedItem.origem}</span>
                      <span>Autor: {selectedItem.autor || "Sistema"}</span>
                    </div>
                  </div>
                  <button
                    onClick={() => handleDeleteItem(selectedItem.id)}
                    className="p-1.5 border border-surface-border text-critical hover:bg-critical hover:text-white transition-all bg-[#050505]"
                    title="Excluir ativo"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-4">
                  {/* Conteúdo Principal */}
                  <div className="space-y-1">
                    <span className="text-[9px] text-outline uppercase font-bold tracking-wider block">Conteúdo Gerado</span>
                    <p className="bg-[#050505] p-3.5 border border-surface-border text-on-surface font-sans leading-relaxed text-[11px] whitespace-pre-wrap select-all">
                      {selectedItem.conteudo}
                    </p>
                  </div>

                  {/* Parecer do Sinal Verde associado */}
                  {selectedItem.resultado_mockado && (
                    <div className={`p-4 border ${getStatusColor(selectedItem.status_juridico)}`}>
                      <div className="flex justify-between items-center border-b border-current/20 pb-2 mb-2">
                        <span className="font-bold uppercase tracking-wider text-[10px]">
                          PARECER SINAL VERDE: {(selectedItem.status_juridico ?? "PENDENTE").toUpperCase()}
                        </span>
                        {selectedItem.status_juridico === "Aprovado" ? (
                          <ShieldCheck className="w-5 h-5" />
                        ) : (
                          <ShieldAlert className="w-5 h-5" />
                        )}
                      </div>
                      <p className="leading-relaxed font-sans text-[11px] mb-2">{selectedItem.resultado_mockado.resumo}</p>
                      
                      {selectedItem.resultado_mockado.pontos_atencao?.length > 0 && (
                        <div className="mb-2">
                          <span className="text-[9px] font-bold block mb-1">Pontos de Atenção:</span>
                          <ul className="list-disc pl-4 text-[10px] space-y-0.5 text-on-surface-variant font-sans">
                            {selectedItem.resultado_mockado.pontos_atencao.map((pt: string, idx: number) => (
                              <li key={idx}>{pt}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {selectedItem.resultado_mockado.sugestao_ajuste && (
                        <p className="text-[#58FF3A] italic text-[10px] leading-relaxed mt-2 border-t border-current/10 pt-2">
                          Ajuste sugerido: "{selectedItem.resultado_mockado.sugestao_ajuste}"
                        </p>
                      )}

                      <span className="text-[8px] text-outline block mt-3 uppercase tracking-wider leading-relaxed">
                        Validação simulada para demonstração. A análise final deve ser revisada pela equipe jurídica responsável.
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <div className="border-t border-surface-border pt-4 mt-6 flex justify-end gap-2 text-[10px]">
                <button
                  onClick={() => {
                    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(selectedItem, null, 2));
                    const dl = document.createElement("a");
                    dl.setAttribute("href", dataStr);
                    dl.setAttribute("download", `ativo_radar_${selectedItem.id}.json`);
                    dl.click();
                  }}
                  className="px-4 py-2 border border-surface-border text-on-surface hover:border-primary hover:text-primary transition-all font-bold flex items-center gap-1.5 uppercase"
                >
                  <Download className="w-4 h-4" /> Exportar JSON
                </button>
              </div>
            </div>
          ) : (
            <div className="flex-grow flex flex-col items-center justify-center text-center text-outline">
              <Eye className="w-10 h-10 text-surface-border mb-3" />
              <span className="text-[10px] uppercase font-bold tracking-widest">Nenhum Ativo Selecionado</span>
              <p className="text-[10px] mt-1 max-w-xs leading-relaxed">Selecione uma peça ou narrativa na listagem à esquerda para visualizar sua análise detalhada e status de compliance.</p>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}

export const Route = createFileRoute("/biblioteca/")({
  component: BibliotecaPage,
});
