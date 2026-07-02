// ============================================
// MOCK DATA — RADAR ELEITORAL MVP
// Dados mockados realistas para demonstração.
// NENHUM dado pessoal real. Candidatos e concorrentes fictícios.
// ============================================

// ── TERRITÓRIOS ──
export interface TerritorioMock {
  id: string;
  nome: string;
  estado: string;
  cidade: string;
  scoreOportunidade: number;
  scoreRisco: number;
  historicoEleitoral: string;
  potencialCrescimento: number;
  afinidadeTematica: string;
  prioridade: "alta" | "media" | "baixa";
  acaoSugerida: string;
  populacao: number;
  eleitores: number;
  perfilDemografico: {
    jovens18_29: number;
    adultos30_49: number;
    maduros50_64: number;
    idosos65: number;
    generoFeminino: number;
    generoMasculino: number;
    rendaMedia: number;
    escolaridadeSuperior: number;
  };
  doresLocais: Array<{ tema: string; urgencia: number; descricao: string }>;
  temasFortes: string[];
  riscosPoliticos: string[];
  concorrentesRelevantes: string[];
  sugestaoNarrativa: string;
  sugestaoAcaoRua: string;
  sugestaoTrafego: string;
  sugestaoConteudo: string;
  resultadoAnterior: { partido: string; percentual: number; posicao: number };
}

export const TERRITORIOS_MOCK: TerritorioMock[] = [
  {
    id: "t-indaiatuba",
    nome: "Indaiatuba",
    estado: "SP",
    cidade: "Indaiatuba",
    scoreOportunidade: 87,
    scoreRisco: 22,
    historicoEleitoral: "Região com alta volatilidade: 40% dos eleitores mudaram de voto nas últimas 2 eleições",
    potencialCrescimento: 91,
    afinidadeTematica: "Segurança e Saúde",
    prioridade: "alta",
    acaoSugerida: "Intensificar corpo a corpo em bairros da zona sul e campanha digital focada em segurança",
    populacao: 264818,
    eleitores: 188400,
    perfilDemografico: {
      jovens18_29: 24, adultos30_49: 38, maduros50_64: 22, idosos65: 16,
      generoFeminino: 52, generoMasculino: 48, rendaMedia: 3200, escolaridadeSuperior: 28,
    },
    doresLocais: [
      { tema: "Segurança", urgencia: 9, descricao: "Aumento de furtos e roubos na região central e bairros residenciais" },
      { tema: "Saúde", urgencia: 8, descricao: "Fila de espera de 6+ meses para especialistas na UBS do Jardim Morada" },
      { tema: "Mobilidade", urgencia: 7, descricao: "Trânsito congestionado na Av. Francisco de Paula Leite nos horários de pico" },
    ],
    temasFortes: ["Segurança Pública", "Saúde Familiar", "Emprego e Renda"],
    riscosPoliticos: ["Base eleitoral do adversário na zona industrial", "Rejeição ao partido na classe média alta"],
    concorrentesRelevantes: ["Roberto Silveira (PSD)", "Ana Clara Mendes (MDB)"],
    sugestaoNarrativa: "Compromisso com segurança integrada: mais policiamento, mais iluminação, mais tecnologia contra o crime.",
    sugestaoAcaoRua: "Caminhada no Jardim Morada com equipe de saúde. Escuta ativa dos moradores sobre filas na UBS.",
    sugestaoTrafego: "Campanha geolocalizada no raio de 5km da UBS do Jardim Morada, público 25-55 anos, interesse em saúde e família.",
    sugestaoConteudo: "Reels mostrando problemas reais de infraestrutura com proposta de solução objetiva. Tom empático e propositivo.",
    resultadoAnterior: { partido: "SOLIDARIEDADE", percentual: 4.2, posicao: 8 },
  },
  {
    id: "t-campinas-centro",
    nome: "Campinas — Centro",
    estado: "SP",
    cidade: "Campinas",
    scoreOportunidade: 72,
    scoreRisco: 35,
    historicoEleitoral: "Região urbana consolidada com forte presença de partidos tradicionais",
    potencialCrescimento: 65,
    afinidadeTematica: "Juventude e Emprego",
    prioridade: "media",
    acaoSugerida: "Foco em juventude e emprego com eventos em universidades e conteúdo digital",
    populacao: 1223237,
    eleitores: 870000,
    perfilDemografico: {
      jovens18_29: 31, adultos30_49: 35, maduros50_64: 20, idosos65: 14,
      generoFeminino: 53, generoMasculino: 47, rendaMedia: 3800, escolaridadeSuperior: 35,
    },
    doresLocais: [
      { tema: "Emprego", urgencia: 9, descricao: "Taxa de desemprego juvenil acima de 25% na faixa 18-24 anos" },
      { tema: "Educação", urgencia: 7, descricao: "Falta de vagas em creches municipais, lista de espera com 3.000+ crianças" },
      { tema: "Mobilidade", urgencia: 8, descricao: "Sistema de transporte público defasado, ônibus lotados e com atrasos frequentes" },
    ],
    temasFortes: ["Emprego Jovem", "Educação Tecnológica", "Inovação"],
    riscosPoliticos: ["Eleitorado universitário fragmentado", "Forte presença de candidaturas de esquerda"],
    concorrentesRelevantes: ["Carlos Eduardo Martins (PT)", "Fernanda Lima (PSOL)"],
    sugestaoNarrativa: "Primeiro emprego com dignidade: capacitação tecnológica e parceria com empresas locais para estágio garantido.",
    sugestaoAcaoRua: "Participação em feiras de emprego nas universidades. Parceria com centros de capacitação local.",
    sugestaoTrafego: "Campanhas no Instagram e TikTok focadas em público 18-30, geolocalizado em universidades e centros empresariais.",
    sugestaoConteudo: "Série de vídeos com jovens contando suas dificuldades de emprego. Candidato apresenta soluções práticas.",
    resultadoAnterior: { partido: "SOLIDARIEDADE", percentual: 2.8, posicao: 12 },
  },
  {
    id: "t-sp-zona-leste",
    nome: "São Paulo — Zona Leste",
    estado: "SP",
    cidade: "São Paulo",
    scoreOportunidade: 82,
    scoreRisco: 40,
    historicoEleitoral: "Alta densidade eleitoral. Região com forte demanda por serviços públicos",
    potencialCrescimento: 78,
    afinidadeTematica: "Mobilidade e Serviços Públicos",
    prioridade: "alta",
    acaoSugerida: "Foco em mobilidade e serviços públicos com presença constante na região",
    populacao: 4300000,
    eleitores: 3100000,
    perfilDemografico: {
      jovens18_29: 28, adultos30_49: 36, maduros50_64: 21, idosos65: 15,
      generoFeminino: 54, generoMasculino: 46, rendaMedia: 2100, escolaridadeSuperior: 15,
    },
    doresLocais: [
      { tema: "Mobilidade", urgencia: 10, descricao: "Tempo médio de deslocamento casa-trabalho de 2h30. Trens lotados e ônibus insuficientes" },
      { tema: "Saúde", urgencia: 9, descricao: "UPAs superlotadas com espera de 8+ horas para atendimento de urgência" },
      { tema: "Segurança", urgencia: 8, descricao: "Índice de criminalidade 40% acima da média municipal em bairros periféricos" },
    ],
    temasFortes: ["Transporte Público", "Saúde Pública", "Habitação"],
    riscosPoliticos: ["Região historicamente de esquerda", "Baixa penetração digital do público-alvo"],
    concorrentesRelevantes: ["Marcos Antônio Reis (PT)", "Juliana Santos (PSDB)"],
    sugestaoNarrativa: "Mobilidade como direito: menos tempo no trânsito, mais tempo com a família. Transporte digno para quem constrói São Paulo.",
    sugestaoAcaoRua: "Ação em terminais de ônibus e estações de metrô durante horário de pico. Distribuir panfletos com propostas.",
    sugestaoTrafego: "Geotargeting em estações de metrô e corredores de ônibus. Horários: 6h-9h e 17h-20h. Público 25-55 anos.",
    sugestaoConteudo: "Documentário curto mostrando o dia a dia de moradores da ZL. Tempo perdido no transporte como tema central.",
    resultadoAnterior: { partido: "SOLIDARIEDADE", percentual: 1.9, posicao: 15 },
  },
  {
    id: "t-marica",
    nome: "Maricá",
    estado: "RJ",
    cidade: "Maricá",
    scoreOportunidade: 79,
    scoreRisco: 28,
    historicoEleitoral: "Cidade em forte crescimento. Base governista consolidada, mas com abertura para novas lideranças",
    potencialCrescimento: 83,
    afinidadeTematica: "Saúde e Educação",
    prioridade: "alta",
    acaoSugerida: "Explorar insatisfação com saúde pública local e propor soluções concretas de infraestrutura",
    populacao: 164504,
    eleitores: 115000,
    perfilDemografico: {
      jovens18_29: 26, adultos30_49: 37, maduros50_64: 23, idosos65: 14,
      generoFeminino: 51, generoMasculino: 49, rendaMedia: 2800, escolaridadeSuperior: 18,
    },
    doresLocais: [
      { tema: "Saúde", urgencia: 9, descricao: "Falta de médicos especialistas nas UPAs de Itaipuaçu e Centro" },
      { tema: "Educação", urgencia: 7, descricao: "Escolas municipais com infraestrutura deficiente e falta de professores" },
      { tema: "Meio Ambiente", urgencia: 6, descricao: "Poluição das lagoas e falta de saneamento em bairros periféricos" },
    ],
    temasFortes: ["Saúde Mental", "Família", "Educação Emocional"],
    riscosPoliticos: ["Forte máquina governista local", "Candidato governista com alta visibilidade"],
    concorrentesRelevantes: ["Pedro Almeida (PP)", "Luciana Ferreira (PL)"],
    sugestaoNarrativa: "Saúde de verdade: mais médicos, mais especialistas, menos filas. Maricá merece atendimento digno.",
    sugestaoAcaoRua: "Caminhada em Itaipuaçu com foco em moradores que dependem da UPA. Ouvir relatos e registrar em vídeo.",
    sugestaoTrafego: "Campanha no Facebook e Instagram, público 30-60, geolocalizado em Maricá. Interesse: saúde, família.",
    sugestaoConteudo: "Carrossel comparando tempo de espera na UPA vs. padrão ideal. Dados visuais e linguagem simples.",
    resultadoAnterior: { partido: "PL", percentual: 6.5, posicao: 5 },
  },
  {
    id: "t-niteroi",
    nome: "Niterói",
    estado: "RJ",
    cidade: "Niterói",
    scoreOportunidade: 68,
    scoreRisco: 30,
    historicoEleitoral: "Cidade com eleitorado de renda média-alta e forte presença de partidos de centro-esquerda",
    potencialCrescimento: 55,
    afinidadeTematica: "Meio Ambiente e Educação",
    prioridade: "media",
    acaoSugerida: "Focar em meio ambiente e qualidade de vida como diferenciais de campanha",
    populacao: 515317,
    eleitores: 370000,
    perfilDemografico: {
      jovens18_29: 25, adultos30_49: 34, maduros50_64: 24, idosos65: 17,
      generoFeminino: 55, generoMasculino: 45, rendaMedia: 4200, escolaridadeSuperior: 42,
    },
    doresLocais: [
      { tema: "Meio Ambiente", urgencia: 8, descricao: "Deslizamentos em encostas durante período de chuvas e falta de contenção" },
      { tema: "Mobilidade", urgencia: 7, descricao: "Barcas com atrasos frequentes e ponte lotada nos horários de pico" },
    ],
    temasFortes: ["Sustentabilidade", "Cultura", "Educação de Qualidade"],
    riscosPoliticos: ["Eleitorado ideologicamente posicionado", "Baixa afinidade com candidaturas de direita"],
    concorrentesRelevantes: ["Daniela Souza (PDT)", "Ricardo Mello (PSOL)"],
    sugestaoNarrativa: "Cidade sustentável: proteger as encostas, modernizar o transporte, valorizar a cultura local.",
    sugestaoAcaoRua: "Eventos em praças e centros culturais. Debates abertos sobre sustentabilidade urbana.",
    sugestaoTrafego: "Instagram Stories e YouTube Shorts. Público 25-45, interesse em sustentabilidade e urbanismo.",
    sugestaoConteudo: "Mini-documentários sobre problemas ambientais locais com propostas de solução baseadas em dados.",
    resultadoAnterior: { partido: "SOLIDARIEDADE", percentual: 3.1, posicao: 10 },
  },
  {
    id: "t-sorocaba",
    nome: "Sorocaba",
    estado: "SP",
    cidade: "Sorocaba",
    scoreOportunidade: 64,
    scoreRisco: 45,
    historicoEleitoral: "Base conservadora forte, mas com crescimento de pautas progressistas na juventude",
    potencialCrescimento: 58,
    afinidadeTematica: "Emprego e Segurança",
    prioridade: "media",
    acaoSugerida: "Posicionamento como alternativa moderna e pragmática para o desenvolvimento local",
    populacao: 695328,
    eleitores: 490000,
    perfilDemografico: {
      jovens18_29: 27, adultos30_49: 36, maduros50_64: 22, idosos65: 15,
      generoFeminino: 52, generoMasculino: 48, rendaMedia: 3000, escolaridadeSuperior: 25,
    },
    doresLocais: [
      { tema: "Emprego", urgencia: 8, descricao: "Fechamento de fábricas na zona industrial gerando desemprego em massa" },
      { tema: "Segurança", urgencia: 7, descricao: "Crescimento de furtos no centro comercial" },
    ],
    temasFortes: ["Desenvolvimento Industrial", "Segurança", "Infraestrutura"],
    riscosPoliticos: ["Forte presença de candidatos tradicionais", "Eleitorado fiel a lideranças locais"],
    concorrentesRelevantes: ["Henrique Costa (PP)", "Mariana Vieira (PSDB)"],
    sugestaoNarrativa: "Mais empregos com qualidade: atrair novas indústrias, capacitar trabalhadores, proteger quem produz.",
    sugestaoAcaoRua: "Visita a fábricas e centros de capacitação. Conversa com trabalhadores desempregados.",
    sugestaoTrafego: "Facebook Ads segmentado por interesse em emprego e indústria. Raio de 10km da zona industrial.",
    sugestaoConteudo: "Vídeos de depoimentos de trabalhadores e propostas concretas de atração de investimentos.",
    resultadoAnterior: { partido: "SOLIDARIEDADE", percentual: 2.3, posicao: 14 },
  },
];

// ── CONCORRENTES ──
export interface ConcorrenteMock {
  id: string;
  nome: string;
  partido: string;
  cargo: string;
  cidadeRegiao: string;
  instagram: string;
  facebook: string;
  tiktok: string;
  site: string;
  temasFortes: string[];
  pontosFortes: string[];
  pontosFracos: string[];
  riscosParaCampanha: string[];
  oportunidadesContra: string[];
  scoreAmeaca: number;
  tendencia: "crescendo" | "estavel" | "caindo";
  seguidoresTotal: number;
  engajamentoMedio: number;
}

export const CONCORRENTES_MOCK: ConcorrenteMock[] = [
  {
    id: "c-roberto-silveira",
    nome: "Roberto Silveira",
    partido: "PSD",
    cargo: "Deputado Federal",
    cidadeRegiao: "Indaiatuba / SP",
    instagram: "@robertosilveira_sp",
    facebook: "robertosilveiraoficial",
    tiktok: "@robertosilveira",
    site: "www.robertosilveira.com.br",
    temasFortes: ["Segurança Pública", "Infraestrutura", "Agronegócio"],
    pontosFortes: [
      "Mandato anterior com alta visibilidade",
      "Forte presença no rádio local",
      "Apoio de lideranças empresariais",
    ],
    pontosFracos: [
      "Baixa presença digital — Instagram com poucos seguidores",
      "Discurso repetitivo sem inovação",
      "Envolvimento em polêmica sobre licitações",
    ],
    riscosParaCampanha: [
      "Pode dominar a pauta de segurança antes da nossa campanha",
      "Tem verba significativa para mídia tradicional",
    ],
    oportunidadesContra: [
      "Explorar a baixa presença digital — ele não alcança o público jovem",
      "Questionar transparência nas licitações sem atacar diretamente",
    ],
    scoreAmeaca: 78,
    tendencia: "estavel",
    seguidoresTotal: 45000,
    engajamentoMedio: 1.8,
  },
  {
    id: "c-ana-clara",
    nome: "Ana Clara Mendes",
    partido: "MDB",
    cargo: "Deputada Federal",
    cidadeRegiao: "Campinas / SP",
    instagram: "@anaclaramendes",
    facebook: "anaclaramendesoficial",
    tiktok: "@anaclaramendes",
    site: "www.anaclaramendes.com.br",
    temasFortes: ["Saúde", "Mulheres", "Educação"],
    pontosFortes: [
      "Forte apelo popular — linguagem simples e direta",
      "Grande engajamento no TikTok com público feminino",
      "Apoio de movimentos de mulheres",
    ],
    pontosFracos: [
      "Propostas pouco detalhadas — mais estilo do que substância",
      "Dependência excessiva de redes sociais",
      "Sem experiência legislativa anterior",
    ],
    riscosParaCampanha: [
      "Pode captar o público feminino antes de nós",
      "Crescimento rápido no TikTok — viraliza com facilidade",
    ],
    oportunidadesContra: [
      "Apresentar propostas mais detalhadas e técnicas no mesmo público",
      "Mostrar experiência e profundidade vs. estilo superficial",
    ],
    scoreAmeaca: 72,
    tendencia: "crescendo",
    seguidoresTotal: 120000,
    engajamentoMedio: 4.2,
  },
  {
    id: "c-marcos-reis",
    nome: "Marcos Antônio Reis",
    partido: "PT",
    cargo: "Deputado Federal",
    cidadeRegiao: "São Paulo — Zona Leste",
    instagram: "@marcosreis_zl",
    facebook: "marcosreisoficial",
    tiktok: "@marcosreis",
    site: "www.marcosreis.org.br",
    temasFortes: ["Moradia Popular", "Transporte Público", "Direitos Trabalhistas"],
    pontosFortes: [
      "Forte base comunitária na zona leste",
      "Histórico de atuação em movimentos sociais",
      "Capilaridade com lideranças de bairro",
    ],
    pontosFracos: [
      "Rejeição de eleitores moderados ao partido",
      "Discurso ideológico pode afastar indecisos",
      "Pouca presença em mídias digitais modernas",
    ],
    riscosParaCampanha: [
      "Domina a narrativa de moradia e transporte na ZL",
      "Rede de cabos eleitorais muito ativa",
    ],
    oportunidadesContra: [
      "Oferecer proposta pragmática de transporte sem viés ideológico",
      "Captar eleitores moderados insatisfeitos com polarização",
    ],
    scoreAmeaca: 85,
    tendencia: "estavel",
    seguidoresTotal: 68000,
    engajamentoMedio: 2.5,
  },
  {
    id: "c-pedro-almeida",
    nome: "Pedro Almeida",
    partido: "PP",
    cargo: "Deputado Federal",
    cidadeRegiao: "Maricá / RJ",
    instagram: "@pedroalmeida_rj",
    facebook: "pedroalmeidaoficial",
    tiktok: "",
    site: "www.pedroalmeida.com.br",
    temasFortes: ["Infraestrutura", "Turismo", "Segurança"],
    pontosFortes: [
      "Forte apoio do governo municipal",
      "Recursos de campanha significativos",
      "Presença constante em eventos locais",
    ],
    pontosFracos: [
      "Vinculado a grupo político com desgaste",
      "Ausência no TikTok — não alcança jovens",
      "Proposta genérica sem diferencial claro",
    ],
    riscosParaCampanha: [
      "Máquina governista pode dificultar nossa entrada no território",
      "Recursos de mídia muito superiores",
    ],
    oportunidadesContra: [
      "Posicionar-se como alternativa independente da máquina política",
      "Captar eleitores insatisfeitos com grupo político dominante",
    ],
    scoreAmeaca: 70,
    tendencia: "caindo",
    seguidoresTotal: 32000,
    engajamentoMedio: 1.5,
  },
  {
    id: "c-fernanda-lima",
    nome: "Fernanda Lima",
    partido: "PSOL",
    cargo: "Deputada Federal",
    cidadeRegiao: "Campinas / SP",
    instagram: "@fernandalima_sp",
    facebook: "fernandalima.psol",
    tiktok: "@fernandalima",
    site: "www.fernandalimapsol.com.br",
    temasFortes: ["Meio Ambiente", "Direitos Humanos", "Juventude"],
    pontosFortes: [
      "Forte identidade ideológica clara",
      "Muito ativa em universidades",
      "Discurso articulado e coerente",
    ],
    pontosFracos: [
      "Teto eleitoral baixo — partido com pouca penetração fora da base",
      "Pode polarizar e afastar eleitorado moderado",
      "Falta de estrutura partidária no interior",
    ],
    riscosParaCampanha: [
      "Pode dividir voto progressista e reduzir nosso potencial",
    ],
    oportunidadesContra: [
      "Nosso candidato tem proposta mais ampla e menos ideológica",
      "Atrair eleitores progressistas pragmáticos que buscam viabilidade",
    ],
    scoreAmeaca: 45,
    tendencia: "estavel",
    seguidoresTotal: 85000,
    engajamentoMedio: 3.8,
  },
];

// ── PLANO DE AÇÃO ──
export type StatusAcao = "pendente" | "em_producao" | "em_validacao" | "aprovado" | "publicado" | "monitorando";

export interface AcaoMock {
  id: string;
  titulo: string;
  prioridade: "alta" | "media" | "baixa";
  territorio: string;
  tema: string;
  canal: string;
  responsavel: string;
  status: StatusAcao;
  prazo: string;
  descricao: string;
  sinalVerdeStatus?: "nao_enviado" | "enviado" | "aprovado" | "atencao" | "risco";
}

export const ACOES_MOCK: AcaoMock[] = [
  {
    id: "a-001",
    titulo: "Produzir vídeo sobre saúde pública para Indaiatuba",
    prioridade: "alta",
    territorio: "Indaiatuba",
    tema: "Saúde",
    canal: "Instagram Reels",
    responsavel: "Equipe de Mídia",
    status: "pendente",
    prazo: "2026-06-15",
    descricao: "Gravar depoimentos de moradores sobre filas na UBS do Jardim Morada. Montar roteiro de 30s com proposta de solução.",
  },
  {
    id: "a-002",
    titulo: "Criar arte comparativa sobre mobilidade na Zona Leste",
    prioridade: "alta",
    territorio: "São Paulo — Zona Leste",
    tema: "Mobilidade",
    canal: "Instagram Feed",
    responsavel: "Designer",
    status: "em_producao",
    prazo: "2026-06-14",
    descricao: "Carrossel visual comparando tempo de deslocamento atual vs. proposta do candidato. Dados do IBGE e SPTrans.",
  },
  {
    id: "a-003",
    titulo: "Visitar bairro Jardim Morada com equipe de rua",
    prioridade: "alta",
    territorio: "Indaiatuba",
    tema: "Saúde",
    canal: "Ação de Rua",
    responsavel: "Coordenador Regional",
    status: "pendente",
    prazo: "2026-06-16",
    descricao: "Caminhada com candidato no Jardim Morada. Foco em escuta ativa dos moradores. Registrar em vídeo para conteúdo posterior.",
  },
  {
    id: "a-004",
    titulo: "Subir campanha de tráfego para público jovem em Campinas",
    prioridade: "media",
    territorio: "Campinas — Centro",
    tema: "Emprego",
    canal: "Meta Ads",
    responsavel: "Gestor de Tráfego",
    status: "em_validacao",
    prazo: "2026-06-17",
    descricao: "Campanha de tráfego no Instagram e Facebook. Segmentação: 18-30 anos, interesse em emprego e carreira, geolocalizado em Campinas.",
  },
  {
    id: "a-005",
    titulo: "Monitorar concorrente Ana Clara Mendes",
    prioridade: "media",
    territorio: "Campinas — Centro",
    tema: "Concorrência",
    canal: "Inteligência",
    responsavel: "Analista de Dados",
    status: "monitorando",
    prazo: "2026-06-20",
    descricao: "Acompanhar postagens, engajamento e narrativas da concorrente. Relatório semanal de movimentação.",
  },
  {
    id: "a-006",
    titulo: "Enviar criativos para validação no Sinal Verde",
    prioridade: "alta",
    territorio: "Todos",
    tema: "Compliance",
    canal: "Sinal Verde",
    responsavel: "Jurídico",
    status: "em_validacao",
    prazo: "2026-06-14",
    descricao: "Enviar os 3 criativos de Reels e 2 carrosseis produzidos esta semana para auditoria de compliance eleitoral.",
  },
  {
    id: "a-007",
    titulo: "Gravar podcast sobre educação emocional",
    prioridade: "baixa",
    territorio: "Maricá",
    tema: "Educação",
    canal: "YouTube",
    responsavel: "Equipe de Mídia",
    status: "pendente",
    prazo: "2026-06-19",
    descricao: "Episódio com candidato discutindo educação emocional nas escolas. Convidar educadores locais de Maricá.",
  },
  {
    id: "a-008",
    titulo: "Publicar nota de posicionamento sobre segurança",
    prioridade: "alta",
    territorio: "Indaiatuba",
    tema: "Segurança",
    canal: "WhatsApp",
    responsavel: "Assessoria de Comunicação",
    status: "aprovado",
    prazo: "2026-06-13",
    descricao: "Nota oficial sobre aumento de furtos na região central de Indaiatuba. Tom firme e propositivo.",
  },
];

// ── TIPOS DE NARRATIVA ──
export const TIPOS_NARRATIVA = [
  "Saúde", "Segurança", "Educação", "Emprego", "Mobilidade",
  "Corrupção", "Meio Ambiente", "Juventude", "Mulheres",
  "Famílias", "Servidores Públicos",
] as const;

export const CANAIS_NARRATIVA = [
  "Instagram Reels", "Instagram Feed", "Instagram Stories",
  "TikTok", "YouTube Shorts", "YouTube", "WhatsApp",
  "Facebook", "Twitter/X", "Ação de Rua", "Rádio",
] as const;

export const TONS_NARRATIVA = [
  "Empático e acolhedor", "Firme e propositivo", "Técnico e analítico",
  "Popular e próximo", "Urgente e mobilizador", "Inspirador e visionário",
] as const;

export const OBJETIVOS_NARRATIVA = [
  "Gerar engajamento", "Informar e educar", "Mobilizar para ação",
  "Contrapor concorrente", "Posicionar candidato", "Responder crise",
] as const;

// ── ALERTAS ESTRATÉGICOS ──
export interface AlertaMock {
  id: string;
  tipo: "oportunidade" | "risco" | "info";
  titulo: string;
  descricao: string;
  territorio: string;
  urgencia: number;
  timestamp: string;
}

export const ALERTAS_MOCK: AlertaMock[] = [
  {
    id: "al-001",
    tipo: "oportunidade",
    titulo: "Queda de popularidade do concorrente Roberto Silveira",
    descricao: "Pesquisa local indica queda de 8% na intenção de voto do concorrente após polêmica sobre licitações.",
    territorio: "Indaiatuba",
    urgencia: 8,
    timestamp: "2026-06-12T14:30:00Z",
  },
  {
    id: "al-002",
    tipo: "risco",
    titulo: "Viralização de vídeo crítico sobre saúde em Maricá",
    descricao: "Vídeo de morador reclamando da fila na UPA de Itaipuaçu alcançou 50k visualizações. Risco de associação negativa.",
    territorio: "Maricá",
    urgencia: 9,
    timestamp: "2026-06-13T08:15:00Z",
  },
  {
    id: "al-003",
    tipo: "info",
    titulo: "Nova pesquisa de intenção de voto disponível",
    descricao: "Instituto DataPovo liberou pesquisa regional para SP com recorte por zona eleitoral.",
    territorio: "São Paulo — Zona Leste",
    urgencia: 6,
    timestamp: "2026-06-12T20:00:00Z",
  },
  {
    id: "al-004",
    tipo: "oportunidade",
    titulo: "Evento municipal de emprego em Campinas",
    descricao: "Prefeitura organiza feira de emprego na próxima semana. Oportunidade de presença do candidato.",
    territorio: "Campinas — Centro",
    urgencia: 7,
    timestamp: "2026-06-11T16:45:00Z",
  },
];

// ── DNA DO CANDIDATO — COMPLEMENTOS ──
export const DNA_COMPLEMENTOS = {
  frasesChave: [
    "Saúde mental é prioridade, não luxo.",
    "Quem cuida da família, cuida do futuro.",
    "Educação emocional é a base de uma sociedade forte.",
    "Tecnologia a serviço das pessoas, não contra elas.",
    "Desenvolvimento humano acima de interesses partidários.",
  ],
  narrativasRecomendadas: [
    "A saúde começa pela cabeça: precisamos investir em saúde mental para todos.",
    "Família forte, sociedade forte: proteção social com responsabilidade.",
    "Educação emocional nas escolas: preparar crianças para a vida, não só para provas.",
    "IA e futuro do trabalho: capacitar o trabalhador brasileiro para a nova economia.",
    "Menos burocracia, mais resultado: gestão pública eficiente e transparente.",
  ],
  narrativasEvitar: [
    { tema: "Polarização ideológica", razao: "O eleitorado está cansado de extremos. Manter tom pragmático." },
    { tema: "Ataques pessoais a concorrentes", razao: "Pode gerar rejeição e processos. Focar em propostas." },
    { tema: "Promessas de resultado imediato", razao: "Falta de credibilidade. Preferir metas realistas com prazo." },
    { tema: "Discussão sobre armamento", razao: "Tema divisivo que pode afastar público feminino e idoso." },
  ],
  publicoAfinidade: [
    { perfil: "Mães 30-45 anos", afinidade: 92, justificativa: "Forte conexão com pautas de saúde, educação e família." },
    { perfil: "Profissionais liberais 35-50", afinidade: 85, justificativa: "Ressoam com pragmatismo e inovação." },
    { perfil: "Jovens universitários 18-25", afinidade: 78, justificativa: "Interesse em tecnologia e futuro do trabalho." },
    { perfil: "Idosos 60+ com família", afinidade: 75, justificativa: "Valores familiares e rede de proteção social." },
    { perfil: "Servidores públicos", afinidade: 68, justificativa: "Propostas de gestão eficiente sem precarização." },
  ],
  temasSensiveis: [
    { tema: "Privatizações", nivel: "alto", orientacao: "Evitar posicionamento radical. Defender eficiência sem dogma." },
    { tema: "Reforma tributária", nivel: "medio", orientacao: "Abordar com cautela. Focar em simplificação, não aumento." },
    { tema: "Imigração", nivel: "alto", orientacao: "Manter tom humanitário sem entrar em polêmica." },
  ],
};

// ── SCORES EXECUTIVOS ──
export const SCORES_EXECUTIVOS = {
  oportunidadeEleitoral: 76,
  riscoPolitico: 34,
  forcaNarrativa: 88,
  penetracaoDigital: 62,
  coberturaTerritorial: 71,
  complianceScore: 95,
};

// ── STATUS LABELS ──
export const STATUS_LABELS: Record<StatusAcao, { label: string; cor: string; bg: string }> = {
  pendente: { label: "PENDENTE", cor: "text-outline", bg: "bg-outline/10" },
  em_producao: { label: "EM PRODUÇÃO", cor: "text-warning", bg: "bg-warning/10" },
  em_validacao: { label: "EM VALIDAÇÃO", cor: "text-blue-400", bg: "bg-blue-400/10" },
  aprovado: { label: "APROVADO", cor: "text-primary", bg: "bg-primary/10" },
  publicado: { label: "PUBLICADO", cor: "text-positive", bg: "bg-positive/10" },
  monitorando: { label: "MONITORANDO", cor: "text-purple-400", bg: "bg-purple-400/10" },
};

export const PRIORIDADE_LABELS = {
  alta: { label: "ALTA", cor: "text-critical", bg: "bg-critical/10", border: "border-critical/30" },
  media: { label: "MÉDIA", cor: "text-warning", bg: "bg-warning/10", border: "border-warning/30" },
  baixa: { label: "BAIXA", cor: "text-outline", bg: "bg-outline/10", border: "border-outline/30" },
};
