import { createFileRoute } from "@tanstack/react-router";
import { startTransition, useEffect, useRef, useState } from "react";
import { ArrowRight, BrainCircuit, Send, Sparkles } from "lucide-react";
import { PlanGate } from "~/components/ui/PlanGate";
import {
  AIServiceUnavailableState,
  isAIUnavailableError,
} from "~/components/ui/AIServiceUnavailableState";
import { useCampanha } from "~/hooks/useCampanha";
import { getRadarCachedResponse, invokeRadarCommand } from "~/lib/radarCommand";

interface Message {
  role: "user" | "model";
  content: string;
}

function formatLegacyJsonResponse(payload: any): string {
  const lines: string[] = [];

  if (payload?.analise_redes) {
    lines.push("**Analise de Redes Sociais**");
    lines.push(String(payload.analise_redes));
    lines.push("");
  }

  if (Array.isArray(payload?.plano_sugerido) && payload.plano_sugerido.length > 0) {
    lines.push("**Plano Sugerido**");
    payload.plano_sugerido.forEach((item: any, index: number) => {
      const plataforma = item?.plataforma ?? "Plataforma nao informada";
      const acao = item?.acao ?? item?.recomendacao ?? "Acao nao informada";
      const frequencia = item?.frequencia ? ` | Frequencia: ${item.frequencia}` : "";
      lines.push(`${index + 1}. ${plataforma}: ${acao}${frequencia}`);
    });
    lines.push("");
  }

  if (payload?.recomendacao) {
    lines.push("**Recomendacao**");
    lines.push(String(payload.recomendacao));
    lines.push("");
  }

  if (payload?.resumo_executivo) {
    lines.push("**Resumo Executivo**");
    lines.push(String(payload.resumo_executivo));
    lines.push("");
  }

  if (Array.isArray(payload?.alertas) && payload.alertas.length > 0) {
    lines.push("**Alertas**");
    payload.alertas.forEach((item: string) => lines.push(`- ${item}`));
    lines.push("");
  }

  return lines.length > 0 ? lines.join("\n").trim() : JSON.stringify(payload, null, 2);
}

function normalizeAssistantContent(content: string): string {
  const trimmed = content.trim();
  if (!trimmed) return content;

  const jsonCandidate = trimmed.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
  if (jsonCandidate.startsWith("{") || jsonCandidate.startsWith("[")) {
    try {
      const parsed = JSON.parse(jsonCandidate);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return formatLegacyJsonResponse(parsed);
      }
    } catch {
      return content;
    }
  }

  return content;
}

const SUGGESTIONS = [
  {
    label: "Ranking historico por volume",
    text: "Quais municipios de SP tiveram maior volume historico do bloco de referencia para o cargo da campanha? Informe ano, cargo, fonte e limitacoes.",
  },
  {
    label: "Comparar Salto e Rio Claro",
    text: "Compare Salto/SP e Rio Claro/SP usando apenas o historico TSE validado para o cargo da campanha. Nao trate proxy como intencao de voto.",
  },
  {
    label: "Onde existe afinidade historica?",
    text: "Onde o bloco partidario de referencia teve maior share historico em SP para o cargo da campanha? Diferencie afinidade historica de votos atuais do candidato.",
  },
  {
    label: "Transformar noticias recentes em estrategia",
    text: "Com base nas ultimas noticias negativas de saude e infraestrutura dos bairros do Radar, qual a melhor estrategia de discurso politico e acoes praticas para a campanha?",
  },
  {
    label: "Auditar bases conectadas",
    text: "Audite agora quais bases reais estao conectadas, quantos registros podem ser usados, quando foram atualizadas e o que ainda esta faltando.",
  },
];

function renderMessage(content: string) {
  return (
    <div className="space-y-3 whitespace-pre-line text-[15px] leading-7 tracking-normal">
      {content.split("\n\n").map((paragraph, index) => {
        if (paragraph.startsWith("- ") || paragraph.startsWith("* ")) {
          return (
            <ul key={index} className="list-disc pl-5 space-y-2">
              {paragraph.split("\n").map((item, itemIndex) => (
                <li key={itemIndex} className="leading-7">
                  {item.replace(/^[-*]\s+/, "")}
                </li>
              ))}
            </ul>
          );
        }

        return (
          <p key={index} className="leading-7">
            {paragraph}
          </p>
        );
      })}
    </div>
  );
}

function CopilotPage() {
  const { campanha, loading: loadingCampanha, error: campaignError } = useCampanha();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [pendingMessage, setPendingMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [aiUnavailable, setAiUnavailable] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!campanha || messages.length > 0) return;

    setMessages([
      {
        role: "model",
        content: `**UPLINK DE INTELIGENCIA ATIVADO.**

O Radar responde apenas com bases encontradas no momento da consulta.
- **TSE:** historico eleitoral por cargo; nao representa votos atuais da campanha.
- **Noticias:** somente registros com fonte identificada.
- **Digital e reputacao:** usados apenas quando houver dados conectados.

Envie uma pergunta direta ou use um comando sugerido.`,
      },
    ]);
  }, [campanha, messages.length]);

  useEffect(() => {
    if (!campanha?.id) return;

    const warmupPrompt = "Onde estão os votos mais fortes da campanha em SP?";
    if (getRadarCachedResponse(campanha.id, warmupPrompt)) return;

    let alive = true;
    const timer = window.setTimeout(() => {
      void invokeRadarCommand({
        campaignId: campanha.id,
        message: warmupPrompt,
        conversation: [],
      }).catch(() => {
        if (!alive) return;
      });
    }, 1200);

    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [campanha?.id]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const handleSend = async (textToSend?: string) => {
    const promptText = textToSend || input;
    if (!promptText.trim()) return;

    if (!textToSend) setInput("");
    setMessages((prev) => [...prev, { role: "user", content: promptText }]);
    setLoading(true);
    setPendingMessage("Roteando a intencao e cruzando as bases reais do Radar...");
    setError(null);
    setAiUnavailable(false);

    try {
      if (!campanha?.id) {
        throw new Error("Campanha ativa nao encontrada para executar o comando.");
      }

      const cached = getRadarCachedResponse(campanha.id, promptText);
      if (cached) {
        startTransition(() => {
          setMessages((prev) => [...prev, { role: "model", content: cached }]);
        });
        return;
      }

      const aiResponse = await invokeRadarCommand({
        campaignId: campanha.id,
        message: promptText,
        conversation: messages.slice(-8),
      });

      startTransition(() => {
        setMessages((prev) => [
          ...prev,
          { role: "model", content: normalizeAssistantContent(aiResponse) },
        ]);
      });
    } catch (err: any) {
      console.error(err);
      if (isAIUnavailableError(err)) {
        setAiUnavailable(true);
      } else {
        setError(`Falha na resposta do Diretor Estrategico IA: ${err.message}`);
      }
    } finally {
      setLoading(false);
      setPendingMessage(null);
    }
  };

  if (loadingCampanha) {
    return (
      <div className="h-[calc(100vh-6rem)] bg-[#050505] flex flex-col items-center justify-center border border-surface-border">
        <div
          className="p-8 border border-primary/30 flex flex-col items-center max-w-sm w-full bg-[#0E0E0E]"
          style={{ boxShadow: "0 0 20px rgba(88, 255, 58, 0.15)" }}
        >
          <div className="w-12 h-12 border-2 border-primary border-t-transparent animate-spin mb-4" />
          <span className="text-label-caps text-primary tracking-widest text-sm animate-pulse">
            CARREGANDO MATRIZ DE CONTEXTO...
          </span>
          <span className="text-data-sm text-on-surface-variant opacity-60 mt-2 font-mono">
            SINCRONIZANDO CAMPANHA E BASES REAIS
          </span>
        </div>
      </div>
    );
  }

  if (!campanha) {
    return (
      <div className="h-[calc(100vh-6rem)] bg-[#050505] flex items-center justify-center border border-surface-border p-6">
        <div className="max-w-lg border border-warning/40 bg-[#0E0E0E] p-8 text-center">
          <BrainCircuit className="w-9 h-9 text-warning mx-auto mb-4" />
          <h1 className="text-sm font-bold text-warning uppercase tracking-wider">
            Campanha real obrigatoria
          </h1>
          <p className="text-xs text-on-surface-variant mt-3 leading-relaxed">
            {campaignError ?? "Nenhuma campanha ativa foi encontrada."} O Diretor IA nao usa campanha ficticia.
          </p>
          <a
            href="/config"
            className="inline-flex mt-5 border border-primary px-4 py-2 text-xs font-bold text-primary uppercase hover:bg-primary hover:text-background"
          >
            Configurar campanha
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 h-[calc(100vh-6rem)] overflow-hidden font-sans relative">
      <div className="absolute inset-0 pointer-events-none z-10 overflow-hidden">
        <div
          className="w-full h-[2px] bg-primary/5 absolute"
          style={{ animation: "scan 10s linear infinite" }}
        />
      </div>

      <header className="flex justify-between items-center bg-[#0E0E0E] border border-surface-border px-4 py-3 shrink-0">
        <div className="flex items-center gap-3">
          <BrainCircuit className="w-5 h-5 text-primary animate-pulse" />
          <h2 className="text-label-caps text-primary tracking-widest text-[14px] font-bold">
            COMANDO DE INTELIGENCIA IA // DIRETOR ESTRATEGICO IA
          </h2>
        </div>
        <div className="text-[12px] text-outline uppercase">
          Status: CONEXAO SEGURA UPLINK
        </div>
      </header>

      <div className="flex-grow flex gap-4 overflow-hidden min-h-0">
        <div className="flex-grow flex flex-col border border-surface-border bg-[#0E0E0E] p-5 min-w-0 justify-between">
          <div className="flex-grow overflow-y-auto space-y-5 pr-2 mb-4">
            {messages.map((message, index) => {
              const isUser = message.role === "user";

              return (
                <div
                  key={index}
                  className={`flex flex-col ${isUser ? "items-end" : "items-start"}`}
                >
                  <div className="flex items-center gap-1.5 mb-1 text-[9px] text-outline font-bold font-mono">
                    <span>{isUser ? "CANDIDATO" : "DIRETOR IA"}</span>
                    <span>&gt;</span>
                  </div>
                  <div
                    className={`max-w-[90%] p-4 border ${
                      isUser
                        ? "bg-primary/5 border-primary/30 text-primary"
                        : "bg-surface border-surface-border text-on-surface"
                    }`}
                    style={
                      isUser
                        ? { boxShadow: "0 0 5px rgba(88, 255, 58, 0.02)" }
                        : { boxShadow: "0 0 5px rgba(255, 255, 255, 0.01)" }
                    }
                  >
                    {renderMessage(message.content)}
                  </div>
                </div>
              );
            })}

            {(loading || pendingMessage) && (
              <div className="flex flex-col items-start animate-pulse">
                <span className="text-[11px] text-primary font-bold font-mono mb-1">
                  DIRETOR IA &gt; PROCESSANDO...
                </span>
                <div className="bg-primary/5 border border-primary/20 p-4 text-[14px] leading-7 text-primary max-w-md font-mono">
                  {pendingMessage ?? "Roteando a intencao, acionando o motor correto e cruzando as bases reais do Radar..."}
                </div>
              </div>
            )}

            {aiUnavailable && (
              <AIServiceUnavailableState detail="Diretor Estrategico IA indisponivel: roteador ou credenciais do backend nao responderam." />
            )}

            {error && !aiUnavailable && (
              <div className="border border-critical bg-critical/10 p-3 text-xs text-critical font-bold">
                {error}
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          <div className="border-t border-surface-border pt-4">
            <form
              onSubmit={(event) => {
                event.preventDefault();
                handleSend();
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={input}
                onChange={(event) => setInput(event.target.value)}
                disabled={loading}
                className="flex-grow bg-[#050505] border border-surface-border p-4 text-[14px] text-on-surface focus:outline-none focus:border-primary font-sans placeholder:opacity-30"
                placeholder="Pergunte ao Diretor Estrategico IA (Ex: Onde estao os votos mais fortes em SP?)..."
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                className="px-6 py-4 border border-primary text-primary hover:bg-primary hover:text-background transition-all font-bold text-[13px] uppercase flex items-center gap-2"
              >
                <span>Enviar</span>
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        </div>

        <div className="w-80 border border-surface-border bg-[#0E0E0E] p-4 shrink-0 flex flex-col gap-4">
          <div>
            <span className="text-[12px] text-primary uppercase font-bold tracking-wider mb-2 block border-b border-surface-border pb-1">
              Comandos e Perguntas Sugeridos
            </span>
            <div className="space-y-2 mt-2">
              {SUGGESTIONS.map((suggestion, index) => (
                <button
                  key={index}
                  onClick={() => handleSend(suggestion.text)}
                  disabled={loading}
                  className="w-full text-left p-3 border border-surface-border/60 bg-surface hover:border-primary text-[13px] hover:text-primary transition-all font-sans leading-6 group flex gap-2 items-start"
                >
                  <ArrowRight className="w-3 h-3 text-outline shrink-0 mt-0.5 group-hover:text-primary transition-colors" />
                  <span>{suggestion.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="flex-grow flex flex-col justify-end">
            <div className="border border-primary/20 bg-primary/5 p-3 flex gap-2 items-start">
              <Sparkles className="w-4 h-4 text-primary shrink-0 mt-0.5" />
              <div className="space-y-1">
                <span className="text-[11px] text-primary font-bold uppercase tracking-wider font-mono">
                  Motor de Resposta IA
                </span>
                <p className="text-[12px] text-outline/80 leading-6">
                  Responde com o roteador real do Radar cruzando base eleitoral, inteligencia territorial e camada digital conectada.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <style>{`@keyframes scan { 0% { top: 0; } 100% { top: 100%; } }`}</style>
    </div>
  );
}

function CopilotGated() {
  return (
    <PlanGate feature="copilot" message="Pergunte ao Radar disponivel no plano completo.">
      <CopilotPage />
    </PlanGate>
  );
}

export const Route = createFileRoute("/copilot/")({
  component: CopilotGated,
});
