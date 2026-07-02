import { AlertTriangle } from "lucide-react";

/**
 * Estado amigavel para quando o servico de IA nao esta configurado ou respondeu com erro.
 * Nunca reintroduzir fallback com resposta simulada.
 */
export function AIServiceUnavailableState({
  detail,
  technical,
}: {
  detail?: string;
  technical?: unknown;
}) {
  if (technical) console.error("[AIServiceUnavailable]", technical);

  return (
    <div className="h-full flex flex-col items-center justify-center text-center space-y-3 py-16 px-6">
      <AlertTriangle className="w-12 h-12 text-warning/70" />
      <div className="max-w-md space-y-2">
        <p className="text-on-surface font-bold text-sm uppercase tracking-wide">
          Servico de IA temporariamente indisponivel
        </p>
        <p className="text-on-surface-variant text-[12px] leading-relaxed">
          Esta funcionalidade depende do roteador real do Radar e das bases conectadas.
          Nenhuma resposta simulada sera exibida.
        </p>
        {detail && (
          <p className="text-outline text-[10px] font-mono mt-2">{detail}</p>
        )}
      </div>
    </div>
  );
}

export function isAIUnavailableError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? "");
  return /ia nao configurada|gateway de ia|vite_ai_backend_url|resposta vazia|edge function|functionshttperror|backend nao configurado|roteador do radar|nao responderam/i.test(msg);
}
