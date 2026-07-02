-- ============================================================
-- SEED DEMONSTRAÇÃO — DEPUTADO FEDERAL RJ
-- Dados 100% fictícios, sem dados pessoais reais
-- SOMENTE territórios do RJ
-- ============================================================

-- ============================================
-- 1. USUÁRIO DE TESTE (via auth, mas insert direto para demo)
-- ============================================

-- Nota: Em produção, o user vem do Supabase Auth.
-- Para demo, usar o user_id fixo abaixo.
-- Se não existir em auth.users, criar via Supabase Dashboard > Authentication.

DO $$
DECLARE
  v_user_id UUID := 'a0000000-0000-0000-0000-000000000001';
  v_campanha_id UUID := 'c0000000-0000-0000-0000-000000000001';
BEGIN

-- ============================================
-- 2. CAMPANHA
-- ============================================

INSERT INTO campanhas (
  id, user_id, nome_candidato, cargo, sg_uf, sg_partido,
  nr_candidato, orcamento, status, cargo_enum,
  cd_municipio_base, nm_municipio_base, domicilio_eleitoral,
  regiao_atuacao, onboarding_completo, uf_lock, municipio_lock
) VALUES (
  v_campanha_id,
  v_user_id,
  'Rafael Mendes',
  'Deputado Federal',
  'RJ',
  'PSD',
  '5577',
  500000.00,
  'ativa',
  'deputado_federal',
  3302403, -- cd_municipio Niterói (IBGE)
  'Niterói',
  'Niterói',
  'Região Metropolitana e Leste Fluminense',
  TRUE,
  'RJ',
  NULL -- NULL porque deputado federal = UF inteira
) ON CONFLICT (id) DO UPDATE SET
  nome_candidato = EXCLUDED.nome_candidato,
  status = 'ativa',
  uf_lock = 'RJ';

-- ============================================
-- 3. CAMPAIGN MEMBER (admin)
-- ============================================

INSERT INTO campaign_members (campanha_id, user_id, role, nome_exibicao, email)
VALUES (v_campanha_id, v_user_id, 'admin', 'Rafael Mendes', 'rafael@demo.radar.br')
ON CONFLICT (campanha_id, user_id) DO NOTHING;

-- ============================================
-- 4. CANDIDATO PERFIL (DNA)
-- ============================================

INSERT INTO candidato_perfil (
  campanha_id, arquetipo, temas_principais, temas_secundarios,
  tom_comunicacao, forca_narrativa, riscos_imagem,
  oportunidades_tematicas, publico_ideal, resumo_executivo,
  espectro_ideologico, modelo_ia
) VALUES (
  v_campanha_id,
  'Construtor Local',
  '["saude", "educacao", "saneamento"]',
  '["transporte", "economia"]',
  'empatico',
  0.72,
  '["pouca experiência legislativa federal", "pouco conhecido fora de Niterói"]',
  '["saúde pública municipal como bandeira", "saneamento na Região dos Lagos", "educação técnica"]',
  '{"faixa_etaria": "25-54", "genero": "equilibrado", "escolaridade": "médio e superior", "renda": "2-5 salários mínimos"}',
  'Candidato com forte base em Niterói, perfil técnico-empático. Potencial de expansão para São Gonçalo e Maricá via agenda de saúde e saneamento. Risco principal: baixa visibilidade na capital.',
  'centro-esquerda',
  'gemini-2.5-flash'
) ON CONFLICT (campanha_id) DO NOTHING;

-- ============================================
-- 5. SOCIAL PROFILES
-- ============================================

INSERT INTO social_profiles (campanha_id, plataforma, handle, url, tipo_perfil, principal, status) VALUES
  (v_campanha_id, 'instagram', '@rafaelmendesrj', 'https://instagram.com/rafaelmendesrj', 'candidato', TRUE, 'ativo'),
  (v_campanha_id, 'instagram', '@rafaelmendes.niteroi', 'https://instagram.com/rafaelmendes.niteroi', 'mandato', FALSE, 'ativo'),
  (v_campanha_id, 'facebook', 'Rafael Mendes RJ', 'https://facebook.com/rafaelmendesrj', 'candidato', TRUE, 'ativo'),
  (v_campanha_id, 'facebook', 'Gabinete Rafael Mendes', 'https://facebook.com/gabinete.rafael', 'mandato', FALSE, 'ativo'),
  (v_campanha_id, 'tiktok', '@rafaelmendesrj', 'https://tiktok.com/@rafaelmendesrj', 'candidato', TRUE, 'ativo'),
  (v_campanha_id, 'youtube', 'Rafael Mendes', 'https://youtube.com/@rafaelmendesrj', 'candidato', TRUE, 'ativo'),
  (v_campanha_id, 'site', NULL, 'https://rafaelmendes.com.br', 'oficial', TRUE, 'ativo'),
  (v_campanha_id, 'landing_page', NULL, 'https://votemrafael5577.com.br', 'campanha', TRUE, 'ativo');

-- ============================================
-- 6. CONCORRENTES (somente RJ)
-- ============================================

INSERT INTO competitors (campanha_id, nome, nome_urna, sg_partido, nr_candidato, cargo, sg_uf, base_eleitoral, espectro_ideologico, nivel_ameaca) VALUES
  (v_campanha_id, 'Ana Clara Figueiredo', 'ANA CLARA', 'PL', '2222', 'Deputado Federal', 'RJ', 'Zona Sul do Rio de Janeiro', 'direita', 'alto'),
  (v_campanha_id, 'Marcos Paulo Vieira', 'MARCOS PAULO', 'PT', '1355', 'Deputado Federal', 'RJ', 'Baixada Fluminense', 'esquerda', 'medio'),
  (v_campanha_id, 'Fernanda Lima Costa', 'FERNANDA LIMA', 'MDB', '1500', 'Deputado Federal', 'RJ', 'Niterói e São Gonçalo', 'centro', 'alto'),
  (v_campanha_id, 'Bruno Azevedo', 'BRUNO AZEVEDO', 'PSOL', '5050', 'Deputado Federal', 'RJ', 'Centro e Zona Norte do Rio', 'esquerda', 'baixo'),
  (v_campanha_id, 'Ricardo Gomes Neto', 'RICARDO GOMES', 'UNIÃO', '4488', 'Deputado Federal', 'RJ', 'Campos dos Goytacazes e Norte Fluminense', 'centro-direita', 'medio');

-- ============================================
-- 7. TERRITÓRIOS (somente RJ)
-- ============================================

INSERT INTO campanha_territorios (campanha_id, cd_municipio, sg_uf, prioridade, relacao, nm_municipio, meta_votos, votos_atuais) VALUES
  (v_campanha_id, 3302403, 'RJ', 'maxima', 'base_eleitoral', 'Niterói', 45000, 12000),
  (v_campanha_id, 3304904, 'RJ', 'alta', 'expansao', 'São Gonçalo', 35000, 5000),
  (v_campanha_id, 3302601, 'RJ', 'alta', 'expansao', 'Maricá', 20000, 8000),
  (v_campanha_id, 3301900, 'RJ', 'media', 'expansao', 'Itaboraí', 12000, 2000),
  (v_campanha_id, 3304557, 'RJ', 'media', 'oportunidade_emergente', 'Rio de Janeiro', 80000, 3000),
  (v_campanha_id, 3301702, 'RJ', 'media', 'expansao', 'Duque de Caxias', 18000, 1500),
  (v_campanha_id, 3303500, 'RJ', 'media', 'expansao', 'Nova Iguaçu', 15000, 1000),
  (v_campanha_id, 3300803, 'RJ', 'baixa', 'oportunidade_emergente', 'Campos dos Goytacazes', 10000, 500),
  (v_campanha_id, 3306305, 'RJ', 'baixa', 'defesa', 'Volta Redonda', 8000, 800),
  (v_campanha_id, 3303906, 'RJ', 'baixa', 'oportunidade_emergente', 'Petrópolis', 7000, 300),
  (v_campanha_id, 3300704, 'RJ', 'baixa', 'expansao', 'Cabo Frio', 6000, 200),
  (v_campanha_id, 3302502, 'RJ', 'baixa', 'oportunidade_emergente', 'Macaé', 5000, 150)
ON CONFLICT (campanha_id, cd_municipio) DO UPDATE SET
  relacao = EXCLUDED.relacao,
  nm_municipio = EXCLUDED.nm_municipio,
  meta_votos = EXCLUDED.meta_votos;

-- ============================================
-- 8. SCORES TERRITORIAIS (somente RJ)
-- ============================================

INSERT INTO scores_territoriais (campanha_id, cd_municipio, sg_uf, ioc, iat, cvp, risco, concorrencia, score_prioridade, classificacao, explicacao) VALUES
  (v_campanha_id, 3302403, 'RJ', 88, 82, 3.20, 12, 25, 92, 'OURO', '{"motivo": "Base eleitoral consolidada, alta afinidade temática"}'),
  (v_campanha_id, 3304904, 'RJ', 75, 60, 4.50, 28, 45, 68, 'PRATA', '{"motivo": "Grande eleitorado, concorrência forte, potencial de crescimento"}'),
  (v_campanha_id, 3302601, 'RJ', 85, 78, 3.00, 15, 20, 88, 'OURO', '{"motivo": "Forte presença local, agenda de saneamento ressoa"}'),
  (v_campanha_id, 3301900, 'RJ', 62, 48, 5.80, 35, 38, 52, 'BRONZE', '{"motivo": "Baixa visibilidade, mas público receptivo a saúde"}'),
  (v_campanha_id, 3304557, 'RJ', 45, 30, 8.50, 55, 80, 28, 'OBSERVAR', '{"motivo": "Capital altamente competitiva, custo por voto alto"}'),
  (v_campanha_id, 3301702, 'RJ', 58, 42, 6.20, 40, 52, 45, 'BRONZE', '{"motivo": "Baixada competitiva, necessita presença de campo"}'),
  (v_campanha_id, 3303500, 'RJ', 55, 40, 6.80, 42, 55, 42, 'OBSERVAR', '{"motivo": "Similar a Duque de Caxias, investimento alto para retorno incerto"}'),
  (v_campanha_id, 3300803, 'RJ', 50, 35, 7.50, 48, 35, 38, 'OBSERVAR', '{"motivo": "Distante da base, concorrente forte local"}'),
  (v_campanha_id, 3306305, 'RJ', 60, 52, 5.50, 32, 30, 58, 'PRATA', '{"motivo": "Presença sindical favorável, agenda econômica ressoa"}'),
  (v_campanha_id, 3303906, 'RJ', 52, 38, 7.00, 45, 42, 40, 'OBSERVAR', '{"motivo": "Perfil demográfico diferente, necessita adaptação"}'),
  (v_campanha_id, 3300704, 'RJ', 65, 55, 5.00, 28, 32, 62, 'PRATA', '{"motivo": "Região dos Lagos receptiva, agenda de saneamento forte"}'),
  (v_campanha_id, 3302502, 'RJ', 48, 32, 8.00, 50, 40, 35, 'OBSERVAR', '{"motivo": "Economia do petróleo domina, difícil penetração"}')
ON CONFLICT DO NOTHING;

-- ============================================
-- 9. INTELIGÊNCIA TERRITORIAL (somente RJ)
-- ============================================

INSERT INTO inteligencia_territorial (
  campanha_id, titulo, resumo, fonte, url_fonte, tema, sentimento,
  urgencia, bairro, municipio, sg_uf, latitude, longitude
) VALUES
  (v_campanha_id, 'UBS de Icaraí opera com 40% dos médicos', 'Moradores de Niterói reclamam da falta de médicos na UBS de Icaraí. Filas de espera chegam a 3 horas.', 'O Fluminense', 'https://ofluminense.com.br/noticias/saude-niteroi', 'saude', 'negativo', 9, 'Icaraí', 'Niterói', 'RJ', -22.8985, -43.1072),
  (v_campanha_id, 'Obra de esgoto em Itaipu parada há 6 meses', 'Obra de saneamento em Itaipu foi paralisada por falta de verba estadual. Esgoto a céu aberto afeta 3 mil moradores.', 'A Tribuna', 'https://atribuna.com.br/niteroi/saneamento', 'saneamento', 'negativo', 8, 'Itaipu', 'Niterói', 'RJ', -22.9555, -43.0430),
  (v_campanha_id, 'Escola municipal em São Gonçalo recebe reforma completa', 'Prefeitura de São Gonçalo entrega reforma de escola no Jardim Catarina. Beneficia 1.200 alunos.', 'São Gonçalo Online', 'https://sgonline.com.br/educacao/reforma', 'educacao', 'positivo', 4, 'Jardim Catarina', 'São Gonçalo', 'RJ', -22.8270, -43.0530),
  (v_campanha_id, 'Assaltos aumentam 30% no Centro de Maricá', 'Dados da PM mostram aumento de 30% nos assaltos no Centro de Maricá nos últimos 3 meses.', 'Maricá Info', 'https://maricainfo.com.br/seguranca', 'seguranca', 'negativo', 8, 'Centro', 'Maricá', 'RJ', -22.9190, -42.8185),
  (v_campanha_id, 'Novo BRT liga Niterói a São Gonçalo em 25 minutos', 'Projeto do BRT Transoceânica prevê conexão rápida entre as duas cidades. Licitação prevista para outubro.', 'Diário do Rio', 'https://diariodorio.com/transporte-niteroi-sg', 'transporte', 'positivo', 5, 'Centro', 'Niterói', 'RJ', -22.8833, -43.1036),
  (v_campanha_id, 'Moradores de Itaboraí protestam contra falta de água', 'Protesto na BR-101 bloqueou trânsito por 2 horas. Bairro Ampliação sem água há 5 dias.', 'G1 RJ', 'https://g1.globo.com/rj/itaborai/agua', 'saneamento', 'negativo', 9, 'Ampliação', 'Itaboraí', 'RJ', -22.7445, -42.8594),
  (v_campanha_id, 'Hospital de Caxias inaugura ala pediátrica', 'Nova ala pediátrica do Hospital Moacyr do Carmo atende demanda represada de 8 mil consultas.', 'Duque de Caxias Online', 'https://dcxonline.com.br/hospital', 'saude', 'positivo', 3, 'Centenário', 'Duque de Caxias', 'RJ', -22.4856, -43.3117),
  (v_campanha_id, 'Creche em Nova Iguaçu fecha por infiltração no teto', 'Creche municipal no bairro da Luz fecha por risco estrutural. 180 crianças sem aula.', 'Hora H', 'https://horah.com.br/nova-iguacu-creche', 'educacao', 'negativo', 7, 'Luz', 'Nova Iguaçu', 'RJ', -22.7590, -43.4510),
  (v_campanha_id, 'Campos inicia programa de economia solidária', 'Prefeitura lança programa com microcrédito para 500 famílias de baixa renda no Norte Fluminense.', 'Folha da Manhã', 'https://folhadamanha.com.br/campos/economia', 'economia', 'positivo', 4, 'Centro', 'Campos dos Goytacazes', 'RJ', -21.7628, -41.3181),
  (v_campanha_id, 'Poluição na Baía de Guanabara atinge níveis recordes', 'Relatório do INEA aponta que poluição na Baía de Guanabara atingiu pior nível em 10 anos.', 'O Globo', 'https://oglobo.com.br/rj/baia-guanabara', 'meio_ambiente', 'negativo', 7, 'São Francisco', 'Niterói', 'RJ', -22.8930, -43.1280),
  (v_campanha_id, 'Cabo Frio lidera turismo de inverno no estado', 'Ocupação hoteleira em Cabo Frio chega a 85% no feriado. Setor pede melhorias em infraestrutura.', 'Cabo Frio News', 'https://cabofrio.news/turismo', 'economia', 'positivo', 3, 'Centro', 'Cabo Frio', 'RJ', -22.8792, -42.0186),
  (v_campanha_id, 'Petrópolis: deslizamento deixa 15 famílias desabrigadas', 'Chuvas fortes provocam deslizamento no Quitandinha. Defesa Civil remove 15 famílias.', 'Tribuna de Petrópolis', 'https://tribuna.petropolis/deslizamento', 'habitacao', 'negativo', 9, 'Quitandinha', 'Petrópolis', 'RJ', -22.5210, -43.1770),
  (v_campanha_id, 'Volta Redonda reabre centro cultural após 3 anos', 'Centro Cultural Fundição reabre com programação gratuita. Espaço atende 5 mil pessoas por mês.', 'Diário do Vale', 'https://diariodovale.com.br/cultura-vr', 'cultura_lazer', 'positivo', 2, 'Centro', 'Volta Redonda', 'RJ', -22.5230, -44.1040),
  (v_campanha_id, 'Macaé: demissões na Petrobras afetam comércio local', 'Rodada de demissões na Petrobras em Macaé impacta 2 mil postos de trabalho indiretos.', 'Jornal O Debate', 'https://odebate.com.br/macae/petrobras', 'economia', 'negativo', 8, 'Centro', 'Macaé', 'RJ', -22.3708, -41.7869),
  (v_campanha_id, 'Programa Rua Limpa reduz lixo em 60% em Maricá', 'Iniciativa da prefeitura reduziu acúmulo de lixo nas ruas do Centro de Maricá em 60% nos últimos 6 meses.', 'Maricá Info', 'https://maricainfo.com.br/rua-limpa', 'meio_ambiente', 'positivo', 3, 'Centro', 'Maricá', 'RJ', -22.9190, -42.8185);

-- ============================================
-- 10. MONITORED TERMS
-- ============================================

INSERT INTO monitored_terms (campanha_id, termo, tipo) VALUES
  (v_campanha_id, 'Rafael Mendes', 'candidato'),
  (v_campanha_id, 'Rafael Mendes deputado', 'candidato'),
  (v_campanha_id, 'PSD Niterói', 'partido'),
  (v_campanha_id, 'PSD Rio de Janeiro', 'partido'),
  (v_campanha_id, 'Ana Clara Figueiredo', 'adversario'),
  (v_campanha_id, 'Fernanda Lima deputada', 'adversario'),
  (v_campanha_id, 'saúde pública Niterói', 'tema'),
  (v_campanha_id, 'saneamento Maricá', 'tema')
ON CONFLICT (campanha_id, termo) DO NOTHING;

-- ============================================
-- 11. LIBRARY ASSETS (exemplos salvos)
-- ============================================

INSERT INTO library_assets (campanha_id, titulo, tipo, tema, territorio, sg_uf, conteudo, origem, compliance_status) VALUES
  (v_campanha_id, 'Post sobre UBS Icaraí', 'legenda_instagram', 'saude', 'Niterói', 'RJ', 'Niterói merece saúde de qualidade. A UBS de Icaraí precisa de mais médicos — e vamos lutar por isso. #SaúdePública #Niterói #5577', 'narrativas', 'aprovado'),
  (v_campanha_id, 'Nota sobre saneamento Itaipu', 'nota_oficial', 'saneamento', 'Niterói', 'RJ', 'Como candidato a Deputado Federal pelo RJ, acompanho com preocupação a paralisação das obras de saneamento em Itaipu. É inadmissível que 3 mil moradores convivam com esgoto a céu aberto.', 'narrativas', 'aprovado'),
  (v_campanha_id, 'Roteiro Reels - Segurança Maricá', 'roteiro_reels', 'seguranca', 'Maricá', 'RJ', 'CENA 1: Dados na tela — "+30% de assaltos em Maricá"\nCENA 2: Rafael caminhando no Centro\nCENA 3: "Segurança não é luxo. É direito."\nCENA 4: CTA — "Me acompanhe para saber mais"', 'narrativas', 'atencao');

-- ============================================
-- 12. RECOMENDAÇÕES
-- ============================================

INSERT INTO recomendacoes (campanha_id, cd_municipio, sg_uf, tipo, titulo, conteudo, score_confianca, status) VALUES
  (v_campanha_id, 3302403, 'RJ', 'acao_campo', 'Visitar UBS Icaraí com equipe', '{"acao": "Agendar visita com equipe de comunicação à UBS de Icaraí", "prazo": "7 dias", "impacto_esperado": "Gerar conteúdo real + mostrar presença", "justificativa": "Tema saúde com urgência 9 em Niterói"}', 0.88, 'pendente'),
  (v_campanha_id, 3302601, 'RJ', 'conteudo_digital', 'Criar série sobre saneamento em Maricá', '{"acao": "Produzir 3 reels sobre problemas de saneamento", "prazo": "14 dias", "impacto_esperado": "Engajamento + awareness na região", "justificativa": "Saneamento é tema forte com oportunidade"}', 0.82, 'pendente'),
  (v_campanha_id, 3304904, 'RJ', 'trafego_pago', 'Campanha de awareness em São Gonçalo', '{"acao": "Investir R$5.000 em Meta Ads para São Gonçalo", "prazo": "30 dias", "impacto_esperado": "20k impressões, 3k engajamentos", "justificativa": "Território de expansão prioritário, baixa visibilidade atual"}', 0.75, 'pendente'),
  (v_campanha_id, 3302403, 'RJ', 'alianca', 'Articular apoio de lideranças de Icaraí', '{"acao": "Reunião com associação de moradores", "prazo": "10 dias", "impacto_esperado": "Apoio formal de liderança comunitária", "justificativa": "Base eleitoral precisa de consolidação"}', 0.80, 'pendente');

END $$;

-- ============================================
-- VALIDAÇÃO: Nenhum dado fora do RJ
-- ============================================
-- SELECT DISTINCT sg_uf FROM campanha_territorios WHERE campanha_id = 'c0000000-0000-0000-0000-000000000001';
-- Resultado esperado: somente 'RJ'
--
-- SELECT DISTINCT sg_uf FROM scores_territoriais WHERE campanha_id = 'c0000000-0000-0000-0000-000000000001';
-- Resultado esperado: somente 'RJ'
--
-- SELECT DISTINCT sg_uf FROM inteligencia_territorial WHERE campanha_id = 'c0000000-0000-0000-0000-000000000001';
-- Resultado esperado: somente 'RJ'
--
-- SELECT DISTINCT sg_uf FROM competitors WHERE campanha_id = 'c0000000-0000-0000-0000-000000000001';
-- Resultado esperado: somente 'RJ'

-- ============================================
-- FIM DO SEED DEMO RJ
-- ============================================
