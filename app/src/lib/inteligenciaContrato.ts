export interface MetaEleitoral {
  sobrevivencia: string;
  provavel: string;
  seguranca: string;
  pressupostos: string;
}

export interface Cenario {
  tipo: string;
  votos_estimados: string;
  pressuposto: string;
}

export interface ResultadoInteligencia {
  resposta?: string;
  lacunas?: string[];
  degradado?: boolean;
  fontes_usadas?: any[];
  dossie_hash?: string;
  blocos_estruturados?: {
    metas?: MetaEleitoral | MetaEleitoral[]; // Handle backward compat array or new object
    cenarios?: Cenario[];
    [key: string]: any;
  } | any[]; // Also handles the case where blocos_estruturados is an array (backward compat)
}
