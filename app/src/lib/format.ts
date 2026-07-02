// Formatacao numeros BR
export function formatNumber(n: number): string {
  return new Intl.NumberFormat("pt-BR").format(n);
}

export function formatCompact(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toString();
}

export function formatCurrency(n: number): string {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(n);
}

export function formatPercent(n: number, decimals = 1): string {
  return `${n.toFixed(decimals)}%`;
}

// Score color based on Kinetic Command design system
export function scoreColor(score: number): string {
  if (score >= 80) return "text-positive";      // #39D353 — alta
  if (score >= 60) return "text-primary";       // #58FF3A — media-alta
  if (score >= 40) return "text-warning";       // #FFD93D — observar
  return "text-critical";                        // #FF5C5C — baixa
}

export function scoreBg(score: number): string {
  if (score >= 80) return "chip-positive";
  if (score >= 60) return "chip-neutral";
  if (score >= 40) return "chip-warning";
  return "chip-critical";
}

export function scoreLabel(score: number): string {
  if (score >= 80) return "ALTA";
  if (score >= 60) return "MÉDIA";
  if (score >= 40) return "OBSERVAR";
  return "BAIXA";
}
