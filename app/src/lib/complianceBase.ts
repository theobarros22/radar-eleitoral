/**
 * BASE JURÍDICA E CENTRAL DE COMPLIANCE ELEITORAL (Radar Eleitoral V6)
 * Centraliza as regras vigentes do TSE e as diretrizes da Meta Ads.
 */

export interface LawRule {
  id: string;
  categoria: "tse" | "meta" | "geral";
  titulo: string;
  descricao: string;
  impacto: string;
  restricoes: string[];
}

export const COMPLIANCE_VERSION = "2026.1";

export const TSE_RULES: LawRule[] = [
  {
    id: "tse-impulsionamento",
    categoria: "tse",
    titulo: "Impulsionamento de Conteúdo",
    descricao: "O impulsionamento de posts só é permitido para promover candidaturas e partidos, sendo vedado o uso de propaganda negativa ou difamatória contra adversários.",
    impacto: "Proibido qualquer tráfego pago que contenha ataques diretos ou desinformação. O impulsionamento deve ser contratado diretamente pelo candidato, partido ou coligação, com CNPJ próprio.",
    restricoes: [
      "Contratação direta pelo candidato/partido/coligação.",
      "Proibido impulsionar propaganda negativa.",
      "Obrigatória a identificação clara de 'Propaganda Eleitoral' no anúncio."
    ]
  },
  {
    id: "tse-ia-generativa",
    categoria: "tse",
    titulo: "Uso de Inteligência Artificial",
    descricao: "O uso de inteligência artificial generativa em campanhas eleitorais exige rotulagem explícita informando a utilização de conteúdo sintético.",
    impacto: "Qualquer criativo ou vídeo gerado ou alterado por IA deve conter a legenda visível 'Conteúdo gerado por Inteligência Artificial'. Proibido uso de deepfakes para personificar adversários ou o próprio candidato.",
    restricoes: [
      "Obrigatória a rotulagem de IA em vídeos, imagens e áudios.",
      "Proibição absoluta de Deepfakes.",
      "Responsabilidade solidária do candidato por conteúdos gerados por terceiros."
    ]
  },
  {
    id: "tse-prestacao-contas",
    categoria: "tse",
    titulo: "Prestação de Contas & Limites",
    descricao: "Todos os gastos com anúncios na internet (Meta Ads, Google Ads, etc.) devem ser reportados à Justiça Eleitoral e pagos com a conta bancária oficial de campanha.",
    impacto: "Os investimentos em anúncios digitais devem respeitar o limite global de gastos fixado para o cargo e estar documentados com nota fiscal emitida pelo veículo para o CNPJ da campanha.",
    restricoes: [
      "Pagamento exclusivo via conta bancária de campanha.",
      "Notas fiscais em nome do CNPJ da campanha.",
      "Proibido financiamento por pessoas jurídicas (empresas)."
    ]
  },
  {
    id: "tse-direito-resposta",
    categoria: "tse",
    titulo: "Direito de Resposta Rápida",
    descricao: "Propaganda que veicule fatos sabidamente inverídicos ou ofensivos pode gerar direito de resposta imediato ao ofendido no mesmo veículo e espaço.",
    impacto: "Estratégias de resposta rápida e contra-ataques devem focar estritamente em defesa institucional e fatos documentados para evitar processos por calúnia eleitoral e perda de tempo de rádio/TV ou redes.",
    restricoes: [
      "Cuidado extremo ao citar processos judiciais não transitados em julgado.",
      "Prazo curto para peticionar resposta jurídica (geralmente 48h)."
    ]
  }
];

export const META_RULES: LawRule[] = [
  {
    id: "meta-autorizacao",
    categoria: "meta",
    titulo: "Processo de Autorização para Anúncios Políticos",
    descricao: "Exigência de conclusão do processo de autorização da Meta para veicular anúncios sobre temas sociais, eleições ou política.",
    impacto: "A página do candidato e a conta de anúncios devem estar verificadas com o selo de identificação do anunciante ('Pago por...'). Anúncios sem o rótulo adequado serão bloqueados pela Meta e colocados na Biblioteca de Anúncios.",
    restricoes: [
      "Verificação de identidade do administrador com documento nacional.",
      "Criação e vinculação do rótulo 'Pago por [Nome/CNPJ da Campanha]'.",
      "Vínculo obrigatório com uma Conta de Anúncios ativa no Brasil."
    ]
  },
  {
    id: "meta-segmentacao",
    categoria: "meta",
    titulo: "Restrições de Segmentação Eleitoral",
    descricao: "A Meta proíbe a segmentação detalhada de anúncios políticos com base em interesses sensíveis (como orientação política, religião, sindicatos, etc.).",
    impacto: "As campanhas devem focar em segmentação geográfica (raio por geolocalização de CEP, bairro, cidade), faixa etária e gênero, em vez de afinidades de partido ou interesses ideológicos.",
    restricoes: [
      "Proibida segmentação por tags de interesse ideológico ou religioso.",
      "Permitida segmentação por idade, gênero e localização física (raio/município).",
      "Públicos personalizados (Lookalike ou listas de e-mails/WhatsApp) exigem declaração de consentimento prévio do eleitor."
    ]
  },
  {
    id: "meta-biblioteca",
    categoria: "meta",
    titulo: "Biblioteca de Anúncios Pública",
    descricao: "Todos os anúncios de cunho político ficam arquivados publicamente na Biblioteca de Anúncios da Meta por 7 anos.",
    impacto: "Qualquer eleitor ou adversário pode consultar o valor investido por post, número de impressões, perfil demográfico de quem visualizou e criativos ativos. Transparência total exigida.",
    restricoes: [
      "Exposição pública instantânea do criativo e do orçamento aproximado por post.",
      "Auditoria facilitada para órgãos fiscalizadores e concorrência."
    ]
  }
];

export const ALL_COMPLIANCE_RULES: LawRule[] = [...TSE_RULES, ...META_RULES];

/**
 * Validador básico de tática eleitoral baseado nas regras vigentes.
 * Retorna uma lista de verificações e o nível de risco.
 */
export function analisarConformidadeTatica(tatica: {
  canal: string;
  objetivo: string;
  orcamento: number;
  usaIA?: boolean;
  mensagemPropagada: string;
}) {
  const alertas: string[] = [];
  let risco: "BAIXO" | "MEDIO" | "ALTO" = "BAIXO";

  // Verificação de IA
  if (tatica.usaIA) {
    alertas.push("[TSE-IA] Obrigatória a inserção do rótulo visível: 'Conteúdo gerado por Inteligência Artificial'.");
    risco = "MEDIO";
  }

  // Verificação de Canais Digitais
  if (["meta", "facebook", "instagram", "tiktok", "youtube", "google"].includes(tatica.canal.toLowerCase())) {
    alertas.push(`[META/GOOGLE] Conta de anúncios deve estar vinculada ao CNPJ oficial da campanha com rótulo de identificação ativo.`);
    alertas.push(`[TSE-IMPULSIONAMENTO] Proibido o direcionamento de anúncios contendo conteúdo ofensivo ou ataques diretos.`);
  }

  // Verificação de Meta Ads especificamente
  if (tatica.canal.toLowerCase() === "meta" || tatica.canal.toLowerCase() === "instagram") {
    alertas.push("[META] Atenção: A segmentação por interesses ideológicos ou religiosos está desativada pela Meta. Use segmentação geográfica e por idade.");
  }

  // Verificação de mensagem
  const palavrasCriticas = ["roubo", "fraude", "corrupto", "ladrão", "mentira", "fake"];
  if (palavrasCriticas.some(palavra => tatica.mensagemPropagada.toLowerCase().includes(palavra))) {
    alertas.push("[TSE-COMPLIANCE] Risco alto de Direito de Resposta e sanções por propaganda irregular ou difamação.");
    risco = "ALTO";
  }

  // Verificação de Orçamento
  if (tatica.orcamento > 50000) {
    alertas.push("[FINANCEIRO] Valor expressivo de investimento em canal digital único. Verificar se o gasto está balanceado com o limite de gastos geral da zona.");
    if (risco !== "ALTO") risco = "MEDIO";
  }

  return {
    risco,
    alertas,
    necessitaSinalVerde: risco !== "BAIXO",
    justificativa: risco === "ALTO" 
      ? "Presença de palavras de ataque ou infrações graves às diretrizes de propaganda negativa." 
      : risco === "MEDIO" 
      ? "Utilização de IA ou investimento elevado que exige validação jurídica de rotulagem e prestação de contas."
      : "Ação de tráfego informativo e de engajamento padrão com baixo risco de impugnação."
  };
}
