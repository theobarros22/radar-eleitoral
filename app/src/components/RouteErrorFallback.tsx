import type { ErrorComponentProps } from "@tanstack/react-router";

export function RouteErrorFallback({ error, reset }: ErrorComponentProps) {
  const message = error instanceof Error ? error.message : "Erro inesperado";

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#0A0F0A] p-8 text-center">
      <span className="text-sm font-semibold uppercase tracking-widest text-[#58FF3A]">
        Radar Eleitoral
      </span>
      <h1 className="text-xl font-bold text-white">Algo deu errado nesta tela</h1>
      <p className="max-w-md text-sm text-gray-400">{message}</p>
      <div className="flex gap-3">
        <button
          type="button"
          onClick={() => reset()}
          className="rounded-md border border-[#58FF3A] px-4 py-2 text-sm font-semibold text-[#58FF3A] hover:bg-[#58FF3A]/10"
        >
          Tentar novamente
        </button>
        <button
          type="button"
          onClick={() => window.location.assign("/dashboard/")}
          className="rounded-md bg-[#58FF3A] px-4 py-2 text-sm font-semibold text-black hover:bg-[#4be332]"
        >
          Ir para o Dashboard
        </button>
      </div>
    </div>
  );
}
