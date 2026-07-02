import { createFileRoute } from "@tanstack/react-router";
import { Clock } from "lucide-react";

function MemoriaEstrategicaPage() {
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Clock className="w-6 h-6 text-primary" />
        <h1 className="text-headline-md text-on-surface">MemoriaEstrategica</h1>
      </div>
      <div className="panel p-8 text-center">
        <Clock className="w-12 h-12 text-surface-border mx-auto mb-4" />
        <p className="text-on-surface-variant text-sm">Memória estratégica — histórico de decisões, aprendizados, padrões.</p>
        <p className="text-label-caps text-primary text-[10px] mt-2">SPRINT 2+</p>
      </div>
    </div>
  );
}

export const Route = createFileRoute("/memoria/")({
  component: MemoriaEstrategicaPage,
});
