import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  Banknote,
  BarChart3,
  Building2,
  ChevronRight,
  Info,
  SlidersHorizontal,
  Target,
} from "lucide-react";
import { PlanGate } from "~/components/ui/PlanGate";
import { useTerritoriosReais } from "~/hooks/useTerritoriosReais";
import {
  CVP_MODEL_VERSION,
  CVP_PARAMS_HIPOTESE,
  buildCvpSimulation,
  projectCvpScenario,
  type CvpScenarioName,
  type CvpTerritoryInput,
} from "~/lib/cvp";

function formatCurrency(value: number) {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function formatInteger(value: number) {
  return Math.round(value).toLocaleString("pt-BR");
}

function scenarioLabel(name: CvpScenarioName) {
  if (name === "otimista") return "Otimista";
  if (name === "conservador") return "Conservador";
  return "Central";
}

function scenarioTone(name: CvpScenarioName) {
  if (name === "otimista") return "text-positive border-positive/30 bg-positive/5";
  if (name === "conservador") return "text-critical border-critical/30 bg-critical/5";
  return "text-primary border-primary/30 bg-primary/5";
}

function Field({
  label,
  value,
  onChange,
  suffix,
  type = "number",
  min,
  max,
  step,
}: {
  label: string;
  value: number | string;
  onChange: (value: string) => void;
  suffix?: string;
  type?: "number" | "text";
  min?: number;
  max?: number;
  step?: number;
}) {
  return (
    <label className="space-y-1">
      <span className="block text-[10px] font-bold uppercase tracking-[0.24em] text-outline">{label}</span>
      <div className="flex items-center gap-2 border border-surface-border bg-[#050505] px-3 py-2 focus-within:border-primary">
        <input
          value={value}
          onChange={(event) => onChange(event.target.value)}
          type={type}
          min={min}
          max={max}
          step={step}
          className="w-full bg-transparent text-on-surface outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
        />
        {suffix ? <span className="text-[10px] uppercase tracking-[0.2em] text-outline">{suffix}</span> : null}
      </div>
    </label>
  );
}

function ScenarioCard({
  name,
  value,
}: {
  name: CvpScenarioName;
  value: ReturnType<typeof projectCvpScenario>;
}) {
  return (
    <article className={`rounded-xl border p-4 ${scenarioTone(name)}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.22em] opacity-80">{scenarioLabel(name)}</p>
          <h3 className="mt-1 text-lg font-semibold text-on-surface">
            {formatCurrency(value.cvp)} por voto projetado
          </h3>
        </div>
        <ArrowUpRight className="h-4 w-4 shrink-0 opacity-70" />
      </div>
      <div className="mt-4 grid grid-cols-3 gap-2 text-xs">
        <div className="rounded-lg border border-surface-border bg-[#0B0B0B] p-2">
          <span className="block text-[9px] uppercase tracking-[0.2em] text-outline">Impressões</span>
          <strong className="mt-1 block font-mono text-on-surface">{formatInteger(value.impressions)}</strong>
        </div>
        <div className="rounded-lg border border-surface-border bg-[#0B0B0B] p-2">
          <span className="block text-[9px] uppercase tracking-[0.2em] text-outline">Alcance</span>
          <strong className="mt-1 block font-mono text-on-surface">{formatInteger(value.reach)}</strong>
        </div>
        <div className="rounded-lg border border-surface-border bg-[#0B0B0B] p-2">
          <span className="block text-[9px] uppercase tracking-[0.2em] text-outline">Votos</span>
          <strong className="mt-1 block font-mono text-on-surface">{formatInteger(value.support)}</strong>
        </div>
      </div>
      <p className="mt-3 text-[11px] leading-relaxed text-on-surface-variant">
        {value.summary}
      </p>
    </article>
  );
}

function AllocationRow({
  territory,
  share,
}: {
  territory: ReturnType<typeof buildCvpSimulation>["territories"][number];
  share: number;
}) {
  return (
    <tr className="border-t border-surface-border">
      <td className="px-3 py-3">
        <div className="flex flex-col">
          <span className="font-medium text-on-surface">{territory.name}</span>
          <span className="text-[10px] uppercase tracking-[0.18em] text-outline">
            {territory.state} {territory.municipalityCode}
          </span>
        </div>
      </td>
      <td className="px-3 py-3 font-mono text-right text-on-surface">{territory.ioc.toFixed(1)}</td>
      <td className="px-3 py-3 font-mono text-right text-on-surface">{formatInteger(territory.voters)}</td>
      <td className="px-3 py-3 font-mono text-right text-primary">{formatCurrency(territory.allocatedBudget)}</td>
      <td className="px-3 py-3 font-mono text-right text-on-surface">{formatInteger(territory.central.support)}</td>
      <td className="px-3 py-3 font-mono text-right text-on-surface-variant">{(share * 100).toFixed(1)}%</td>
    </tr>
  );
}

function SimuladorPage() {
  const { campanha, territorios, loading, error } = useTerritoriosReais(12);
  const [budget, setBudget] = useState(50000);
  const [uf, setUf] = useState("RJ");
  const [cargo, setCargo] = useState("vereador");
  const [targetCount, setTargetCount] = useState(5);
  const [budgetTouched, setBudgetTouched] = useState(false);
  const [ufTouched, setUfTouched] = useState(false);
  const [cargoTouched, setCargoTouched] = useState(false);

  useEffect(() => {
    if (!budgetTouched && campanha?.orcamento != null) setBudget(campanha.orcamento);
  }, [budgetTouched, campanha?.orcamento]);

  useEffect(() => {
    if (!ufTouched && campanha?.sg_uf) setUf(campanha.sg_uf.toUpperCase());
  }, [campanha?.sg_uf, ufTouched]);

  useEffect(() => {
    if (!cargoTouched && campanha?.cargo) setCargo(campanha.cargo);
  }, [campanha?.cargo, cargoTouched]);

  const territoryInputs = useMemo<CvpTerritoryInput[]>(() => {
    const filtered = territorios
      .filter((territorio) => territorio.state.toUpperCase() === uf.trim().toUpperCase())
      .sort((a, b) => b.ioc - a.ioc)
      .slice(0, targetCount);

    return filtered.map((territorio) => ({
      id: territorio.id,
      name: territorio.name,
      municipalityCode: territorio.municipalityCode,
      state: territorio.state.toUpperCase(),
      ioc: territorio.ioc,
      voters: territorio.voters > 0 ? territorio.voters : territorio.population ?? 0,
    }));
  }, [territorios, targetCount, uf]);

  const simulation = useMemo(
    () =>
      buildCvpSimulation({
        budget: Math.max(0, Number(budget) || 0),
        territories: territoryInputs,
      }),
    [budget, territoryInputs],
  );

  const scenarioCards = useMemo(
    () =>
      (["conservador", "central", "otimista"] as const).map((name) => ({
        name,
        value: projectCvpScenario(Math.max(0, Number(budget) || 0), name),
      })),
    [budget],
  );

  const central = scenarioCards.find((item) => item.name === "central")?.value ?? scenarioCards[1].value;
  const allocationRows = simulation.territories;
  const totalWeight = allocationRows.reduce((sum, item) => sum + item.weight, 0);

  if (loading) {
    return (
      <div className="flex h-[calc(100vh-6rem)] items-center justify-center border border-surface-border bg-[#050505]">
        <div className="h-12 w-12 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <Target className="h-6 w-6 text-primary" />
            <div>
              <h1 className="text-headline-md uppercase tracking-tight text-on-surface">Simulador CVP</h1>
              <p className="text-[10px] uppercase tracking-[0.24em] text-outline">
                Orçamento {"->"} custo por voto projetado
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[10px] uppercase tracking-[0.2em]">
            <span className="rounded-full border border-primary/20 bg-primary/5 px-2 py-1 text-primary">
              {CVP_MODEL_VERSION}
            </span>
            <span className="rounded-full border border-warning/20 bg-warning/5 px-2 py-1 text-warning">
              Estimativa de baixa confiança
            </span>
            <span className="rounded-full border border-surface-border bg-surface px-2 py-1 text-outline">
              {campanha?.nome_candidato ?? "Campanha ativa"}
            </span>
          </div>
        </div>
        <div className="grid gap-2 text-right text-[10px] uppercase tracking-[0.2em] text-outline">
          <span>UF: {uf}</span>
          <span>Cargo: {cargo}</span>
          <span>Alvos: {Math.max(territoryInputs.length, 0)}</span>
        </div>
      </header>

      {error ? (
        <div className="flex items-start gap-3 border border-warning/30 bg-warning/5 p-4 text-warning">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <p className="text-xs">{error}</p>
        </div>
      ) : null}

      <section className="grid gap-6 xl:grid-cols-[1.05fr_1fr]">
        <div className="space-y-6">
          <div className="grid gap-4 rounded-2xl border border-surface-border bg-[#0E0E0E] p-4 md:grid-cols-2">
            <Field
              label="Orçamento"
              value={budget}
              onChange={(value) => {
                setBudgetTouched(true);
                setBudget(Number(value) || 0);
              }}
              suffix="BRL"
              min={0}
              step={1000}
            />
            <Field
              label="UF"
              value={uf}
              onChange={(value) => {
                setUfTouched(true);
                setUf(value.toUpperCase().slice(0, 2));
              }}
              type="text"
            />
            <Field
              label="Cargo"
              value={cargo}
              onChange={(value) => {
                setCargoTouched(true);
                setCargo(value);
              }}
              type="text"
            />
            <Field
              label="Top municípios"
              value={targetCount}
              onChange={(value) => setTargetCount(Math.max(1, Math.min(10, Number(value) || 1)))}
              min={1}
              max={10}
              step={1}
            />
          </div>

          <div className="rounded-2xl border border-primary/20 bg-primary/5 p-4">
            <div className="flex items-center gap-2 text-primary">
              <Info className="h-4 w-4" />
              <p className="text-[10px] font-bold uppercase tracking-[0.24em]">
                Base real + hipótese versionada
              </p>
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-on-surface-variant">
              O simulador usa os territórios da campanha com maior IOC dentro da UF selecionada.
              Quando a base real não cobre um território, a simulação continua, mas marca a leitura
              como hipotética.
            </p>
          </div>

          <div className="rounded-2xl border border-surface-border bg-[#0E0E0E] p-4">
            <div className="flex items-center justify-between gap-3 border-b border-surface-border pb-3">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-primary" />
                <h2 className="text-label-caps text-primary">Parâmetros hipotéticos</h2>
              </div>
              <span className="text-[10px] uppercase tracking-[0.2em] text-outline">
                Central como referência
              </span>
            </div>
            <div className="mt-4 grid gap-2 md:grid-cols-2">
              <div className="rounded-lg border border-surface-border bg-[#050505] p-3 text-xs">
                <span className="block text-[9px] uppercase tracking-[0.2em] text-outline">CPM base</span>
                <strong className="mt-1 block font-mono text-on-surface">
                  {formatCurrency(CVP_PARAMS_HIPOTESE.central.cpm)}
                </strong>
              </div>
              <div className="rounded-lg border border-surface-border bg-[#050505] p-3 text-xs">
                <span className="block text-[9px] uppercase tracking-[0.2em] text-outline">Frequência</span>
                <strong className="mt-1 block font-mono text-on-surface">
                  x{CVP_PARAMS_HIPOTESE.central.fatorFrequencia.toFixed(2)}
                </strong>
              </div>
              <div className="rounded-lg border border-surface-border bg-[#050505] p-3 text-xs">
                <span className="block text-[9px] uppercase tracking-[0.2em] text-outline">Engajamento</span>
                <strong className="mt-1 block font-mono text-on-surface">
                  {(CVP_PARAMS_HIPOTESE.central.taxaEngajamento * 100).toFixed(1)}%
                </strong>
              </div>
              <div className="rounded-lg border border-surface-border bg-[#050505] p-3 text-xs">
                <span className="block text-[9px] uppercase tracking-[0.2em] text-outline">Conversão</span>
                <strong className="mt-1 block font-mono text-on-surface">
                  {(CVP_PARAMS_HIPOTESE.central.taxaConversao * 100).toFixed(1)}%
                </strong>
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-4 rounded-2xl border border-surface-border bg-[#0E0E0E] p-4">
          <div className="flex items-center gap-2 border-b border-surface-border pb-3">
            <Banknote className="h-4 w-4 text-primary" />
            <h2 className="text-label-caps text-primary">Cenários</h2>
          </div>
          <div className="grid gap-3">
            {scenarioCards.map((scenario) => (
              <ScenarioCard key={scenario.name} name={scenario.name} value={scenario.value} />
            ))}
          </div>

          <div className="grid gap-3 rounded-xl border border-primary/20 bg-primary/5 p-4 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase tracking-[0.2em] text-outline">Faixa projetada</span>
              <span className="text-[10px] uppercase tracking-[0.2em] text-outline">Central</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-lg border border-surface-border bg-[#050505] p-2">
                <span className="block text-[9px] uppercase tracking-[0.2em] text-outline">Pior caso</span>
                <strong className="mt-1 block font-mono text-critical">{formatInteger((scenarioCards[0]?.value.support ?? 0))}</strong>
              </div>
              <div className="rounded-lg border border-surface-border bg-[#050505] p-2">
                <span className="block text-[9px] uppercase tracking-[0.2em] text-outline">Central</span>
                <strong className="mt-1 block font-mono text-primary">{formatInteger(central.support)}</strong>
              </div>
              <div className="rounded-lg border border-surface-border bg-[#050505] p-2">
                <span className="block text-[9px] uppercase tracking-[0.2em] text-outline">Melhor caso</span>
                <strong className="mt-1 block font-mono text-positive">{formatInteger((scenarioCards[2]?.value.support ?? 0))}</strong>
              </div>
            </div>
            <p className="text-[11px] leading-relaxed text-on-surface-variant">
              O range acima é calculado com os parâmetros conservador, central e otimista.
              Não é previsão eleitoral.
            </p>
          </div>
        </div>
      </section>

      <section className="grid gap-6 xl:grid-cols-[1.05fr_0.95fr]">
        <div className="rounded-2xl border border-surface-border bg-[#0E0E0E] p-4">
          <div className="flex items-center justify-between gap-3 border-b border-surface-border pb-3">
            <div className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-primary" />
              <h2 className="text-label-caps text-primary">Municípios-alvo</h2>
            </div>
            <span className="text-[10px] uppercase tracking-[0.2em] text-outline">
              Peso IOC x base eleitoral
            </span>
          </div>

          {allocationRows.length ? (
            <div className="mt-4 overflow-x-auto">
              <table className="min-w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-surface-border text-[10px] uppercase tracking-[0.18em] text-outline">
                    <th className="px-3 py-2">Município</th>
                    <th className="px-3 py-2 text-right">IOC</th>
                    <th className="px-3 py-2 text-right">Base</th>
                    <th className="px-3 py-2 text-right">Verba</th>
                    <th className="px-3 py-2 text-right">Votos</th>
                    <th className="px-3 py-2 text-right">Peso</th>
                  </tr>
                </thead>
                <tbody>
                  {allocationRows.map((territory) => (
                    <AllocationRow
                      key={territory.id}
                      territory={territory}
                      share={totalWeight > 0 ? territory.weight / totalWeight : 0}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="mt-4 rounded-xl border border-warning/20 bg-warning/5 p-4 text-[11px] leading-relaxed text-warning">
              Nenhum território da base atual bate com a UF selecionada. Ajuste a UF ou aguarde a base real.
            </div>
          )}
        </div>

        <div className="space-y-4 rounded-2xl border border-surface-border bg-[#0E0E0E] p-4">
          <div className="flex items-center gap-2 border-b border-surface-border pb-3">
            <BarChart3 className="h-4 w-4 text-primary" />
            <h2 className="text-label-caps text-primary">Resumo operacional</h2>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <div className="rounded-xl border border-surface-border bg-[#050505] p-3">
              <span className="block text-[9px] uppercase tracking-[0.2em] text-outline">Verba total</span>
              <strong className="mt-1 block text-lg font-semibold text-on-surface">{formatCurrency(Math.max(0, Number(budget) || 0))}</strong>
            </div>
            <div className="rounded-xl border border-surface-border bg-[#050505] p-3">
              <span className="block text-[9px] uppercase tracking-[0.2em] text-outline">Votos projetados</span>
              <strong className="mt-1 block text-lg font-semibold text-primary">{formatInteger(central.support)}</strong>
            </div>
            <div className="rounded-xl border border-surface-border bg-[#050505] p-3">
              <span className="block text-[9px] uppercase tracking-[0.2em] text-outline">CVP central</span>
              <strong className="mt-1 block text-lg font-semibold text-on-surface">{formatCurrency(central.cvp)}</strong>
            </div>
            <div className="rounded-xl border border-surface-border bg-[#050505] p-3">
              <span className="block text-[9px] uppercase tracking-[0.2em] text-outline">Territórios</span>
              <strong className="mt-1 block text-lg font-semibold text-on-surface">{allocationRows.length}</strong>
            </div>
          </div>

          <div className="rounded-xl border border-primary/20 bg-primary/5 p-3">
            <div className="flex items-center gap-2 text-primary">
              <Info className="h-4 w-4" />
              <p className="text-[10px] font-bold uppercase tracking-[0.22em]">Leitura do radar</p>
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-on-surface-variant">
              A distribuição prioriza territórios com IOC maior e base eleitoral mais robusta.
              Se o orçamento subir sem ampliar a base, o CVP tende a piorar.
            </p>
          </div>
        </div>
      </section>

      {!territoryInputs.length && !loading ? (
        <div className="flex items-start gap-3 border border-warning/30 bg-warning/5 p-4 text-warning">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <p className="text-xs">
            A base real desta campanha ainda não trouxe territórios compatíveis com a UF atual.
            A simulação segue aberta, mas sem alocação territorial.
          </p>
        </div>
      ) : null}

      <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.2em] text-outline">
        <ChevronRight className="h-3 w-3" />
        <span>Integração T2.3 ativa na rota simulador</span>
      </div>
    </div>
  );
}

function SimuladorGated() {
  return (
    <PlanGate feature="simulador_cenarios" message="Simulador CVP disponivel no plano completo.">
      <SimuladorPage />
    </PlanGate>
  );
}

export const Route = createFileRoute("/simulador/")({
  component: SimuladorGated,
});
