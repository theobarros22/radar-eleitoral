-- ==========================================================
-- MIGRATION 029: Inteligência territorial — Campinas e região
-- Notícias e dores reais coletadas em junho/2026
-- Execute no Supabase Dashboard > SQL Editor
-- ==========================================================

DO $$
DECLARE
  v_campanha_id UUID;
BEGIN

  SELECT id INTO v_campanha_id
  FROM campanhas
  WHERE sg_uf = 'SP'
    AND sg_partido = 'SOLIDARIEDADE'
    AND UPPER(nome_candidato) LIKE '%NATTHALIA%'
  ORDER BY created_at DESC
  LIMIT 1;

  IF v_campanha_id IS NULL THEN
    RAISE EXCEPTION 'Campanha Natthalia não encontrada.';
  END IF;

  -- Limpar TODAS as notícias desta campanha antes de reinserir
  DELETE FROM inteligencia_territorial WHERE campanha_id = v_campanha_id;

  -- ─────────────────────────────────────────────────────────
  -- SAÚDE
  -- ─────────────────────────────────────────────────────────

  INSERT INTO inteligencia_territorial (
    campanha_id, titulo, resumo, fonte, url_fonte, data_publicacao,
    tema, sentimento, urgencia, palavras_chave,
    bairro, municipio, sg_uf, latitude, longitude
  ) VALUES

  (v_campanha_id,
   'Lista de espera na saúde de Indaiatuba mantém fila mesmo após mutirão de 24 mil exames',
   'Apesar de mutirão emergencial com mais de 24 mil exames de imagem e 2.550 endoscopias no 1º semestre, a Secretaria de Saúde de Indaiatuba implantou Consultório Digital na UPA para tentar reduzir o fluxo — sinal de que a demanda supera a capacidade instalada.',
   'Prefeitura de Indaiatuba / Radar Radar Eleitoral',
   'https://www.indaiatuba.sp.gov.br/comunicacao/imprensa/noticias/34988/',
   '2026-06-01',
   'saude', 'negativo', 8,
   ARRAY['UPA', 'fila de espera', 'saúde', 'exames', 'telemedicina'],
   'Jardim Morada do Sol', 'Indaiatuba', 'SP', -23.0902, -47.2181),

  (v_campanha_id,
   'Campinas investe R$ 1,55 bi em saneamento mas acesso universal ainda é meta distante',
   'O Plano Plurianual 2026-2029 de Campinas reserva R$ 1,55 bilhão para saneamento e R$ 658 mi para infraestrutura. Apesar do volume, moradores de periferias ainda reportam falta de esgoto tratado e pressão irregular de água.',
   'RAC Correio / Prefeitura de Campinas',
   'https://correio.rac.com.br/campinasermc/saneamento-e-infraestrutura-lideram-volume-de-investimentos-para-os-proximos-quatro-anos-1.1714734',
   '2026-05-20',
   'saneamento', 'negativo', 7,
   ARRAY['saneamento', 'esgoto', 'água', 'infraestrutura', 'investimento'],
   NULL, 'Campinas', 'SP', -22.9056, -47.0608),

  -- ─────────────────────────────────────────────────────────
  -- SEGURANÇA
  -- ─────────────────────────────────────────────────────────

  (v_campanha_id,
   'Atlas da Violência 2026 aponta alta de homicídios em 6 cidades da região de Campinas',
   'Dados do Atlas da Violência publicado em 2026 indicam crescimento nas taxas de homicídio em seis municípios da RMC. Campinas mantém taxa 17% acima da média estadual, com 2.158 ocorrências por 100 mil habitantes.',
   'A Cidade ON / Fórum Brasileiro de Segurança Pública',
   'https://acidadeon.com/campinas/cotidiano/atlas-da-violencia-aponta-alta-de-homicidios-em-cidades-da-regiao-de-campinas/',
   '2026-06-10',
   'seguranca', 'negativo', 9,
   ARRAY['homicídio', 'violência', 'segurança pública', 'Atlas da Violência', 'criminalidade'],
   NULL, 'Campinas', 'SP', -22.9056, -47.0608),

  (v_campanha_id,
   'Acidentes de trânsito nas principais avenidas de Indaiatuba motivam redução de velocidade',
   '96 acidentes registrados entre 2022 e 2026 nas avenidas Manoel Ruz Peres, Domingos Ferrarezi e Luiz Bruno Petrilli levaram a Prefeitura a reduzir o limite de velocidade de 60 para 50 km/h. Moradores cobram mais sinalização e faixas de pedestres.',
   'Prefeitura de Indaiatuba',
   'https://www.indaiatuba.sp.gov.br/comunicacao/imprensa/noticias/35432/',
   '2026-05-15',
   'seguranca', 'negativo', 7,
   ARRAY['acidente de trânsito', 'velocidade', 'avenida', 'sinalização', 'pedestre'],
   NULL, 'Indaiatuba', 'SP', -23.0902, -47.2181),

  -- ─────────────────────────────────────────────────────────
  -- INFRAESTRUTURA / MOBILIDADE
  -- ─────────────────────────────────────────────────────────

  (v_campanha_id,
   'Problemas em calçadas no centro de Campinas disparam e geram risco a pedestres',
   'Buracos, pedras soltas e falta de pavimentação no centro de Campinas aumentaram 26,8% as reclamações entre 2024 e 2025. Só no 1º trimestre de 2026 foram 1.331 pedidos via Canal 156. Idosos e pessoas com mobilidade reduzida são os mais afetados.',
   'CBN Campinas 99,1 FM',
   'https://cbncampinas.com.br/2026/04/problemas-em-calcadas-no-centro-de-campinas-disparam-e-geram-risco-a-pedestres/',
   '2026-04-20',
   'transporte', 'negativo', 8,
   ARRAY['calçada', 'acessibilidade', 'pedestre', 'centro', 'infraestrutura urbana'],
   'Centro', 'Campinas', 'SP', -22.9035, -47.0565),

  (v_campanha_id,
   'Sistema Cantareira opera em faixa de alerta desde março — região de Campinas em risco hídrico',
   'O Sistema Cantareira, que abastece parte de Campinas e municípios da RMC, passou a operar na Faixa 3 - Alerta a partir de março de 2026. Obras das barragens Pedreira e Duas Pontes prometem alívio somente no 2º semestre de 2026.',
   'Agência Nacional de Águas (ANA) / Agência SP',
   'https://www.gov.br/ana/pt-br/assuntos/noticias-e-eventos/noticias/sistema-cantareira-passara-a-operar-na-faixa-de-alerta-em-marco',
   '2026-03-01',
   'meio_ambiente', 'negativo', 9,
   ARRAY['Cantareira', 'seca', 'abastecimento de água', 'crise hídrica', 'barragem'],
   NULL, 'Campinas', 'SP', -22.9056, -47.0608),

  -- ─────────────────────────────────────────────────────────
  -- HABITAÇÃO
  -- ─────────────────────────────────────────────────────────

  (v_campanha_id,
   'Jundiaí suspende novos empreendimentos por 180 dias por colapso de infraestrutura',
   'Decreto municipal de 11/06/2026 suspende aprovação de novos projetos imobiliários em Jundiaí por 180 dias. Com 29 mil unidades aprovadas ou em processo, a cidade reconhece que a infraestrutura não acompanha o crescimento. Afeta a RMC inteira.',
   'Tribuna de Jundiaí',
   'https://tribunadejundiai.com.br/cidades/jundiai/suspensao-novos-empreendimentos-jundiai-180-dias',
   '2026-06-11',
   'habitacao', 'negativo', 8,
   ARRAY['habitação', 'crescimento urbano', 'infraestrutura', 'Jundiaí', 'decreto'],
   NULL, 'Jundiaí', 'SP', -23.1857, -46.8974),

  (v_campanha_id,
   'Campinas destina R$ 56,5 mi para auxílio habitacional emergencial mas déficit persiste',
   'O PPA 2026-2029 de Campinas prevê R$ 56,5 mi em Auxílio Habitação de Emergência e R$ 75,25 mi para regularização fundiária em 30 bairros. Apesar dos números, comunidades em área de risco ainda aguardam reassentamento.',
   'RAC Correio / Prefeitura de Campinas',
   'https://correio.rac.com.br/campinasermc/saneamento-e-infraestrutura-lideram-volume-de-investimentos-para-os-proximos-quatro-anos-1.1714734',
   '2026-05-20',
   'habitacao', 'negativo', 7,
   ARRAY['habitação', 'regularização fundiária', 'área de risco', 'auxílio emergencial'],
   NULL, 'Campinas', 'SP', -22.9056, -47.0608),

  -- ─────────────────────────────────────────────────────────
  -- MEIO AMBIENTE / ENCHENTES
  -- ─────────────────────────────────────────────────────────

  (v_campanha_id,
   'Operação Estiagem 2026 ativada em Campinas com risco de enchentes no período de chuvas',
   'Campinas ativou o Comitê da Operação Estiagem 2026, discutindo prevenção de enchentes e alagamentos. Obras de reservatórios de contenção estão em andamento mas parte dos bairros baixos ainda não tem proteção adequada contra as chuvas de verão.',
   'Prefeitura de Campinas',
   'https://www.campinas.sp.gov.br/noticias/comite-da-operacao-estiagem-2026-discute-acoes-integradas-de-prevencao-e-resposta-em-campinas-141544',
   '2026-06-05',
   'meio_ambiente', 'negativo', 8,
   ARRAY['enchente', 'alagamento', 'drenagem', 'chuvas', 'prevenção'],
   NULL, 'Campinas', 'SP', -22.9056, -47.0608),

  -- ─────────────────────────────────────────────────────────
  -- SANEAMENTO / DESCARTE IRREGULAR
  -- ─────────────────────────────────────────────────────────

  (v_campanha_id,
   'Descarte ilegal de lixo e entulho em área de proteção ambiental em Campinas gera denúncias',
   'Moradores do bairro São Bernardo denunciam acúmulo crônico de lixo doméstico, entulho, pneus e móveis em área de proteção ambiental (APA). A região apresenta alta susceptibilidade à erosão e intervenções irregulares no solo.',
   'Prefeitura de Campinas / Canal 156',
   'https://www.campinas.sp.gov.br/servico/denuncias',
   '2026-06-01',
   'meio_ambiente', 'negativo', 7,
   ARRAY['lixo', 'descarte irregular', 'APA', 'erosão', 'saneamento ambiental'],
   'São Bernardo', 'Campinas', 'SP', -22.9320, -47.0750),

  -- ─────────────────────────────────────────────────────────
  -- SANEAMENTO JUNDIAÍ
  -- ─────────────────────────────────────────────────────────

  (v_campanha_id,
   'Jundiaí planeja 116 km de intervenções em rede de água e esgoto até 2027',
   'O DAE de Jundiaí anunciou mais de 116 km de obras em redes de água e esgoto entre 2025 e 2027. Mais de 15 mil famílias serão beneficiadas — mas enquanto as obras não chegam, bairros periféricos convivem com falta de pressão e esgoto a céu aberto.',
   'Tribuna de Jundiaí / Prefeitura de Jundiaí',
   'https://tribunadejundiai.com.br/cidades/jundiai/obras-saneamento-jundiai-bairros-agua-esgoto',
   '2026-05-25',
   'saneamento', 'negativo', 7,
   ARRAY['saneamento', 'esgoto', 'água', 'DAE', 'Jundiaí', 'obras'],
   NULL, 'Jundiaí', 'SP', -23.1857, -46.8974);

  RAISE NOTICE 'Notícias inseridas com sucesso para campanha_id: %', v_campanha_id;
  RAISE NOTICE 'Total registros: %', (
    SELECT COUNT(*) FROM inteligencia_territorial
    WHERE campanha_id = v_campanha_id AND sg_uf = 'SP'
  );

END;
$$;

-- Verificação
SELECT tema, sentimento, urgencia, municipio, titulo
FROM inteligencia_territorial it
JOIN campanhas c ON c.id = it.campanha_id
WHERE c.sg_uf = 'SP' AND c.sg_partido = 'SOLIDARIEDADE'
ORDER BY urgencia DESC, municipio;
