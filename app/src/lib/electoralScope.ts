// ============================================================
// ELECTORAL SCOPE — UF_LOCK
// Regra-mãe do Radar Eleitoral: cargo define escopo territorial
// Nenhum score, ranking, narrativa, concorrente ou plano de ação
// pode usar território fora do escopo eleitoral da campanha.
// ============================================================

export type CargoEleitoral =
  | "vereador"
  | "prefeito"
  | "deputado_estadual"
  | "deputado_federal"
  | "senador"
  | "governador"
  | "presidente";

export type TerritorioRelacao =
  | "base_eleitoral"
  | "expansao"
  | "defesa"
  | "oportunidade_emergente"
  | "fora_do_escopo";

export type ScopeLevel = "municipio" | "uf" | "nacional";

export interface CampaignScope {
  cargo: CargoEleitoral;
  sg_uf: string;
  cd_municipio_base?: number | null;
  nm_municipio_base?: string | null;
  uf_lock?: string | null;
  municipio_lock?: number | null;
}

export interface Territory {
  cd_municipio?: number | null;
  sg_uf: string;
  nm_municipio?: string | null;
}

export interface ScopeResult {
  level: ScopeLevel;
  allowed_uf: string[] | null; // null = todos (presidente)
  allowed_municipio: number | null; // null = todos da UF (ou todos)
  label: string;
}

// ============================================================
// CORE: Determinar escopo permitido por cargo
// ============================================================

const CARGO_MAP: Record<CargoEleitoral, ScopeLevel> = {
  vereador: "municipio",
  prefeito: "municipio",
  deputado_estadual: "uf",
  deputado_federal: "uf",
  senador: "uf",
  governador: "uf",
  presidente: "nacional",
};

const CARGO_LABELS: Record<CargoEleitoral, string> = {
  vereador: "Vereador(a)",
  prefeito: "Prefeito(a)",
  deputado_estadual: "Deputado(a) Estadual",
  deputado_federal: "Deputado(a) Federal",
  senador: "Senador(a)",
  governador: "Governador(a)",
  presidente: "Presidente",
};

// ============================================================
// getAllowedScope
// Retorna o escopo territorial permitido para a campanha
// ============================================================

export function getAllowedScope(campaign: CampaignScope): ScopeResult {
  const level = CARGO_MAP[campaign.cargo] ?? "uf";
  const uf = campaign.uf_lock ?? campaign.sg_uf;

  switch (level) {
    case "municipio":
      return {
        level: "municipio",
        allowed_uf: [uf],
        allowed_municipio: campaign.municipio_lock ?? campaign.cd_municipio_base ?? null,
        label: `${CARGO_LABELS[campaign.cargo]} — ${campaign.nm_municipio_base ?? uf}`,
      };

    case "uf":
      return {
        level: "uf",
        allowed_uf: [uf],
        allowed_municipio: null,
        label: `${CARGO_LABELS[campaign.cargo]} — ${uf}`,
      };

    case "nacional":
      return {
        level: "nacional",
        allowed_uf: null,
        allowed_municipio: null,
        label: `${CARGO_LABELS[campaign.cargo]} — Brasil`,
      };
  }
}

// ============================================================
// validateTerritoryScope
// Retorna true se o território está dentro do escopo permitido
// ============================================================

export function validateTerritoryScope(
  campaign: CampaignScope,
  territory: Territory
): boolean {
  const scope = getAllowedScope(campaign);

  // Nacional: tudo permitido
  if (scope.level === "nacional") return true;

  // UF: território deve ser da mesma UF
  if (scope.level === "uf") {
    if (!scope.allowed_uf) return true;
    return scope.allowed_uf.includes(territory.sg_uf);
  }

  // Município: território deve ser do mesmo município
  if (scope.level === "municipio") {
    if (!scope.allowed_uf?.includes(territory.sg_uf)) return false;
    if (scope.allowed_municipio && territory.cd_municipio) {
      return territory.cd_municipio === scope.allowed_municipio;
    }
    return true;
  }

  return false;
}

// ============================================================
// filterTerritoriesByScope
// Filtra array de territórios, retornando apenas os permitidos
// ============================================================

export function filterTerritoriesByScope<T extends Territory>(
  campaign: CampaignScope,
  territories: T[]
): T[] {
  return territories.filter((t) => validateTerritoryScope(campaign, t));
}

// ============================================================
// classifyTerritoryRelation
// Classifica a relação do território com a campanha
// ============================================================

export function classifyTerritoryRelation(
  campaign: CampaignScope,
  territory: Territory,
  options?: {
    territorios_base?: number[];
    territorios_expansao?: number[];
    territorios_defesa?: number[];
  }
): TerritorioRelacao {
  // Primeiro: está dentro do escopo?
  if (!validateTerritoryScope(campaign, territory)) {
    return "fora_do_escopo";
  }

  const cdMun = territory.cd_municipio;
  if (!cdMun) return "oportunidade_emergente";

  // Base eleitoral
  if (campaign.cd_municipio_base === cdMun) return "base_eleitoral";
  if (options?.territorios_base?.includes(cdMun)) return "base_eleitoral";

  // Expansão
  if (options?.territorios_expansao?.includes(cdMun)) return "expansao";

  // Defesa
  if (options?.territorios_defesa?.includes(cdMun)) return "defesa";

  // Dentro do escopo mas sem classificação específica
  return "oportunidade_emergente";
}

// ============================================================
// getScopeLevel — helper rápido
// ============================================================

export function getScopeLevel(cargo: CargoEleitoral): ScopeLevel {
  return CARGO_MAP[cargo] ?? "uf";
}

// ============================================================
// getCargoLabel — label legível do cargo
// ============================================================

export function getCargoLabel(cargo: CargoEleitoral): string {
  return CARGO_LABELS[cargo] ?? cargo;
}

// ============================================================
// buildScopeFilter — gera filtro para queries Supabase
// Retorna objeto com os campos para .eq() / .in()
// ============================================================

export function buildScopeFilter(campaign: CampaignScope): {
  sg_uf?: string;
  cd_municipio?: number;
} {
  const scope = getAllowedScope(campaign);

  if (scope.level === "nacional") return {};

  const filter: { sg_uf?: string; cd_municipio?: number } = {};

  if (scope.allowed_uf?.length === 1) {
    filter.sg_uf = scope.allowed_uf[0];
  }

  if (scope.allowed_municipio) {
    filter.cd_municipio = scope.allowed_municipio;
  }

  return filter;
}

// ============================================================
// assertScope — throw se território fora do escopo
// Usar em Edge Functions para bloquear requests inválidos
// ============================================================

export function assertScope(
  campaign: CampaignScope,
  territory: Territory
): void {
  if (!validateTerritoryScope(campaign, territory)) {
    const scope = getAllowedScope(campaign);
    throw new Error(
      `ESCOPO_VIOLADO: Território ${territory.nm_municipio ?? territory.cd_municipio} (${territory.sg_uf}) ` +
      `está fora do escopo permitido para ${scope.label}. ` +
      `UF permitida: ${scope.allowed_uf?.join(", ") ?? "todas"}. ` +
      `Município permitido: ${scope.allowed_municipio ?? "todos da UF"}.`
    );
  }
}
