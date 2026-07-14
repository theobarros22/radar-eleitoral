import { useState, useEffect } from "react";
import { ShieldCheck, ShieldAlert, X, Check, Loader2 } from "lucide-react";

interface SinalVerdeModalProps {
  isOpen: boolean;
  onClose: () => void;
  conteudo: string;
  tipo: string;
  tema: string;
  territorio: string;
  onSaveToLibrary: (result: {
    status_juridico: "Aprovado" | "Atenção" | "Risco" | "Reprovado";
    resultado_mockado: {
      resumo: string;
      pontos_atencao: string[];
      recomendacao: string;
      sugestao_ajuste: string;
    };
  }) => void;
}

const ETAPAS = [
  "Recebendo conteúdo para auditoria...",
  "Verificando risco eleitoral (TSE)...",
  "Verificando menções sensíveis e rejeições...",
  "Verificando promessas e afirmações factuais...",
  "Verificando uso de símbolos, marcas e linguagem...",
  "Gerando parecer de compliance simulado..."
];

export function SinalVerdeModal({
  isOpen,
  onClose,
  conteudo,
  tipo,
  tema,
  territorio,
  onSaveToLibrary
}: SinalVerdeModalProps) {
  const [etapaIndex, setEtapaIndex] = useState(0);
  const [analisando, setAnalisando] = useState(true);
  const [resultado, setResultado] = useState<any>(null);

  useEffect(() => {
    if (!isOpen) {
      setEtapaIndex(0);
      setAnalisando(true);
      setResultado(null);
      return;
    }

    let current = 0;
    const interval = setInterval(() => {
      if (current < ETAPAS.length - 1) {
        current++;
        setEtapaIndex(current);
      } else {
        clearInterval(interval);
        setAnalisando(false);
        generateMockResult();
      }
    }, 600);

    return () => clearInterval(interval);
  }, [isOpen]);

  const generateMockResult = () => {
    // Determine a random mock result based on content length or characteristics
    const hash = conteudo.length % 4;
    let status_juridico: "Aprovado" | "Atenção" | "Risco" | "Reprovado" = "Aprovado";
    let resumo = "";
    let pontos_atencao: string[] = [];
    let recomendacao = "";
    let sugestao_ajuste = "";

    if (hash === 0) {
      status_juridico = "Aprovado";
      resumo = "Nenhum risco de conformidade eleitoral detectado. O conteúdo respeita a legislação vigente e resoluções do TSE.";
      pontos_atencao = ["Nenhum termo sensível localizado.", "Ausência de promessas de campanha vedadas."];
      recomendacao = "Aprovado para publicação imediata.";
      sugestao_ajuste = "Nenhum ajuste necessário.";
    } else if (hash === 1) {
      status_juridico = "Atenção";
      resumo = "Atenção necessária: menção a metas ou recursos públicos sem indicação clara de fonte oficial.";
      pontos_atencao = [
        "Menção a gastos orçamentários sem fonte explícita.",
        "Possível interpretação de promessa antecipada."
      ];
      recomendacao = "Revisar a inserção da fonte oficial dos dados citados antes de publicar.";
      sugestao_ajuste = "Adicionar nota de rodapé ou rodapé do Reels informando a fonte oficial.";
    } else if (hash === 2) {
      status_juridico = "Risco";
      resumo = "Risco moderado: uso de termos assertivos que podem caracterizar propaganda eleitoral antecipada de forma indireta.";
      pontos_atencao = [
        "Uso de expressões imperativas de apelo ao voto.",
        "Linguagem de confronto ideológico acentuado."
      ];
      recomendacao = "Readequar termos imperativos para tons informativos/propositivos.";
      sugestao_ajuste = "Substituir chamados de ação diretos por 'Conheça nossos estudos territoriais'.";
    } else {
      status_juridico = "Reprovado";
      resumo = "Reprovado para publicação imediata. O texto contém acusações sem provas documentadas que violam regras de propaganda negativa do TSE.";
      pontos_atencao = [
        "Acusação direta a adversário sem comprovação citada.",
        "Risco de direito de resposta no Tribunal Regional Eleitoral."
      ];
      recomendacao = "Reescrever o trecho acusatório focando estritamente na proposição e crítica de gestão sem citar nomes de adversários.";
      sugestao_ajuste = "Remover a menção ao nome do adversário e substituir por 'as falhas de gestão verificadas na saúde local'.";
    }

    const res = { status_juridico, resultado_mockado: { resumo, pontos_atencao, recomendacao, sugestao_ajuste } };
    setResultado(res);
    onSaveToLibrary(res);
  };

  if (!isOpen) return null;

  const getStatusColor = (status: string) => {
    switch (status) {
      case "Aprovado": return "text-[#58FF3A] border-[#58FF3A]/30 bg-[#58FF3A]/5";
      case "Atenção": return "text-[#FFB800] border-[#FFB800]/30 bg-[#FFB800]/5";
      case "Risco": return "text-[#FF8C00] border-[#FF8C00]/30 bg-[#FF8C00]/5";
      case "Reprovado": return "text-[#FF5C5C] border-[#FF5C5C]/30 bg-[#FF5C5C]/5";
      default: return "text-outline border-surface-border";
    }
  };

  return (
    <div className="fixed inset-0 bg-[#050505]/95 flex items-center justify-center z-50 p-4 font-mono">
      <div 
        className="w-full max-w-xl bg-[#0E0E0E] border border-surface-border p-6 flex flex-col justify-between relative"
        style={{ boxShadow: "0 0 25px rgba(88, 255, 58, 0.1)" }}
      >
        <button 
          onClick={onClose}
          className="absolute top-4 right-4 text-on-surface-variant hover:text-primary transition-colors cursor-pointer border-0 bg-transparent"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header */}
        <div className="flex items-center gap-2 border-b border-surface-border pb-3 mb-4 shrink-0">
          <ShieldCheck className="w-5 h-5 text-primary animate-pulse" />
          <h2 className="text-sm font-bold text-primary uppercase tracking-wider">
            Validação de Conteúdo — Sinal Verde
          </h2>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-[300px] flex flex-col justify-center text-xs">
          {analisando ? (
            <div className="space-y-4 py-8">
              <div className="flex flex-col items-center justify-center gap-3">
                <Loader2 className="w-8 h-8 text-primary animate-spin" />
                <span className="text-[10px] text-outline uppercase tracking-wider font-bold">
                  Auditoria de Compliance Ativa
                </span>
              </div>
              <div className="space-y-2 max-w-md mx-auto">
                {ETAPAS.map((etapa, idx) => (
                  <div 
                    key={idx} 
                    className={`flex items-center gap-2 text-[10px] transition-opacity duration-300 ${
                      idx < etapaIndex 
                        ? "text-primary font-bold" 
                        : idx === etapaIndex 
                        ? "text-on-surface animate-pulse" 
                        : "text-outline/40"
                    }`}
                  >
                    {idx < etapaIndex ? <Check className="w-3.5 h-3.5 shrink-0" /> : <div className="w-3.5 h-3.5 rounded-full border border-surface-border shrink-0" />}
                    <span>{etapa}</span>
                  </div>
                ))}
              </div>
              <p className="text-[9px] text-outline text-center uppercase tracking-wider pt-4 border-t border-surface-border/30">
                Validação simulada para demonstração. A análise final deve ser revisada pela equipe jurídica responsável.
              </p>
            </div>
          ) : (
            resultado && (
              <div className="space-y-4">
                <div className={`p-4 border rounded-none ${getStatusColor(resultado.status_juridico)}`}>
                  <div className="flex justify-between items-center border-b border-current/20 pb-2 mb-2">
                    <span className="font-bold uppercase tracking-wider text-xs">
                      Parecer: {resultado?.status_juridico ? String(resultado.status_juridico).toUpperCase() : ""}
                    </span>
                    {resultado.status_juridico === "Aprovado" ? (
                      <ShieldCheck className="w-5 h-5" />
                    ) : (
                      <ShieldAlert className="w-5 h-5" />
                    )}
                  </div>
                  <p className="leading-relaxed font-sans">{resultado.resultado_mockado.resumo}</p>
                </div>

                <div className="space-y-3">
                  <div>
                    <span className="text-[10px] text-outline uppercase font-bold tracking-wider block mb-1">Pontos de Atenção</span>
                    <ul className="list-disc pl-4 space-y-1 text-on-surface-variant">
                      {resultado.resultado_mockado.pontos_atencao.map((pt: string, i: number) => (
                        <li key={i}>{pt}</li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <span className="text-[10px] text-outline uppercase font-bold tracking-wider block mb-1">Recomendação do Sistema</span>
                    <p className="text-on-surface leading-relaxed">{resultado.resultado_mockado.recomendacao}</p>
                  </div>

                  {resultado.status_juridico !== "Aprovado" && (
                    <div className="bg-[#050505] p-2.5 border border-surface-border">
                      <span className="text-[10px] text-primary font-bold uppercase tracking-wider block mb-1">Sugestão de Ajuste</span>
                      <p className="text-[#58FF3A] leading-relaxed italic">"{resultado.resultado_mockado.sugestao_ajuste}"</p>
                    </div>
                  )}
                </div>

                <div className="border-t border-surface-border/30 pt-3 text-[9px] text-outline leading-relaxed uppercase">
                  Este parecer é simulado para demonstração do fluxo. A validação final deve ser feita pela equipe jurídica responsável.
                </div>
              </div>
            )
          )}
        </div>

        {/* Footer */}
        {!analisando && (
          <div className="flex justify-end gap-2 border-t border-surface-border pt-4 mt-4 shrink-0">
            <button
              onClick={onClose}
              className="px-6 py-2 border border-primary text-primary hover:bg-primary hover:text-background transition-all font-bold text-xs uppercase"
            >
              Concluir Auditoria
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
