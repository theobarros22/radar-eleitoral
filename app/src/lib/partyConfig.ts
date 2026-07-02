// Configuração oficial dos partidos brasileiros
// Cores e números conforme TSE / identidade visual oficial

export interface PartyConfig {
  sigla: string;
  nome: string;
  numero: number;
  cor: string;       // cor principal
  corTexto: string;  // cor do texto sobre o fundo
  corSecundaria?: string;
}

export const PARTY_CONFIG: Record<string, PartyConfig> = {
  PT:            { sigla: "PT",            nome: "Partido dos Trabalhadores",             numero: 13, cor: "#CC0000", corTexto: "#FFFFFF" },
  PL:            { sigla: "PL",            nome: "Partido Liberal",                        numero: 22, cor: "#003087", corTexto: "#FFD700" },
  "UNIÃO":       { sigla: "UNIÃO",         nome: "União Brasil",                           numero: 44, cor: "#1B4F8E", corTexto: "#FFFFFF" },
  UNIAO:         { sigla: "UNIÃO",         nome: "União Brasil",                           numero: 44, cor: "#1B4F8E", corTexto: "#FFFFFF" },
  PP:            { sigla: "PP",            nome: "Progressistas",                          numero: 11, cor: "#003087", corTexto: "#FFFFFF" },
  PSD:           { sigla: "PSD",           nome: "Partido Social Democrático",             numero: 55, cor: "#0066B3", corTexto: "#FFFFFF" },
  MDB:           { sigla: "MDB",           nome: "Movimento Democrático Brasileiro",       numero: 15, cor: "#F7941D", corTexto: "#FFFFFF" },
  REPUBLICANOS:  { sigla: "REP",           nome: "Republicanos",                           numero: 10, cor: "#FF6600", corTexto: "#FFFFFF" },
  PDT:           { sigla: "PDT",           nome: "Partido Democrático Trabalhista",        numero: 12, cor: "#E31E24", corTexto: "#FFFFFF" },
  PSDB:          { sigla: "PSDB",          nome: "Partido da Social Democracia Brasileira",numero: 45, cor: "#0066CC", corTexto: "#FFFFFF" },
  PSB:           { sigla: "PSB",           nome: "Partido Socialista Brasileiro",          numero: 40, cor: "#FF0000", corTexto: "#FFFF00" },
  PODE:          { sigla: "PODE",          nome: "Podemos",                                numero: 20, cor: "#0A2D82", corTexto: "#FFFFFF" },
  PSOL:          { sigla: "PSOL",          nome: "Partido Socialismo e Liberdade",         numero: 50, cor: "#FF0066", corTexto: "#FFFFFF" },
  SOLIDARIEDADE: { sigla: "SD",            nome: "Solidariedade",                          numero: 77, cor: "#FF6600", corTexto: "#FFFFFF", corSecundaria: "#009A44" },
  AVANTE:        { sigla: "AV",            nome: "Avante",                                 numero: 70, cor: "#006633", corTexto: "#FFFFFF" },
  CIDADANIA:     { sigla: "CID",           nome: "Cidadania",                              numero: 23, cor: "#FF6600", corTexto: "#FFFFFF" },
  PRD:           { sigla: "PRD",           nome: "Partido Renovação Democrática",          numero: 25, cor: "#003087", corTexto: "#FFFFFF" },
  PATRIOTA:      { sigla: "PAT",           nome: "Patriota",                               numero: 51, cor: "#009B3A", corTexto: "#FFFFFF" },
  AGIR:          { sigla: "AGIR",          nome: "Agir",                                   numero: 36, cor: "#CC0000", corTexto: "#FFFFFF" },
  PMB:           { sigla: "PMB",           nome: "Partido da Mulher Brasileira",           numero: 35, cor: "#FF1493", corTexto: "#FFFFFF" },
  PV:            { sigla: "PV",            nome: "Partido Verde",                          numero: 43, cor: "#009B3A", corTexto: "#FFFFFF" },
  REDE:          { sigla: "REDE",          nome: "Rede Sustentabilidade",                  numero: 18, cor: "#009B3A", corTexto: "#FFFFFF" },
  PCdoB:         { sigla: "PCdoB",         nome: "Partido Comunista do Brasil",            numero: 65, cor: "#CC0000", corTexto: "#FFFFFF" },
  PCDOB:         { sigla: "PCdoB",         nome: "Partido Comunista do Brasil",            numero: 65, cor: "#CC0000", corTexto: "#FFFFFF" },
  DC:            { sigla: "DC",            nome: "Democracia Cristã",                      numero: 27, cor: "#003087", corTexto: "#FFFFFF" },
  PMN:           { sigla: "PMN",           nome: "Partido da Mobilização Nacional",        numero: 33, cor: "#009B3A", corTexto: "#FFFFFF" },
  PTC:           { sigla: "PTC",           nome: "Partido Trabalhista Cristão",            numero: 36, cor: "#CC6600", corTexto: "#FFFFFF" },
  PTB:           { sigla: "PTB",           nome: "Partido Trabalhista Brasileiro",         numero: 14, cor: "#003087", corTexto: "#FFFFFF" },
  PROS:          { sigla: "PROS",          nome: "Partido Republicano da Ordem Social",    numero: 90, cor: "#FF6600", corTexto: "#FFFFFF" },
  PSC:           { sigla: "PSC",           nome: "Partido Social Cristão",                 numero: 20, cor: "#003087", corTexto: "#FFFFFF" },
};

export function getPartyConfig(sigla: string): PartyConfig {
  const key = sigla?.toUpperCase().replace(/\s/g, "");
  return (
    PARTY_CONFIG[sigla] ??
    PARTY_CONFIG[key] ??
    { sigla: sigla ?? "?", nome: sigla ?? "Desconhecido", numero: 0, cor: "#444444", corTexto: "#FFFFFF" }
  );
}
