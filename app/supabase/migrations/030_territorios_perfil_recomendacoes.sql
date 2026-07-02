-- ==========================================================
-- MIGRATION 030: Territórios, Perfil e Recomendações — Natthalia
-- Execute no Supabase Dashboard > SQL Editor
-- ==========================================================

DO $$
DECLARE
  v_id UUID := 'da2be10c-39b1-4f10-91cc-c6df67db32d3';
BEGIN

-- ─────────────────────────────────────────────────────────
-- 1. CAMPANHA_TERRITORIOS — top 50 municípios SP por score
-- ─────────────────────────────────────────────────────────

DELETE FROM campanha_territorios WHERE campanha_id = v_id;

INSERT INTO campanha_territorios (campanha_id, cd_municipio, sg_uf, prioridade, ativo)
SELECT
  v_id,
  r.cd_municipio,
  'SP',
  CASE
    WHEN r.classificacao = 'ALTO'  THEN 'alta'
    WHEN r.classificacao = 'MEDIO' THEN 'media'
    ELSE 'baixa'
  END,
  true
FROM vw_receptividade_ranking_sp r
WHERE r.score_medio > 0
ORDER BY r.score_medio DESC
LIMIT 50
ON CONFLICT (campanha_id, cd_municipio) DO UPDATE
  SET prioridade = EXCLUDED.prioridade;

RAISE NOTICE 'Territórios vinculados: %', (SELECT COUNT(*) FROM campanha_territorios WHERE campanha_id = v_id);

-- ─────────────────────────────────────────────────────────
-- 2. CANDIDATO_PERFIL — DNA da Natthalia
-- ─────────────────────────────────────────────────────────

INSERT INTO candidato_perfil (
  campanha_id,
  arquetipo,
  temas_principais,
  temas_secundarios,
  tom_comunicacao,
  forca_narrativa,
  riscos_imagem,
  oportunidades_tematicas,
  publico_ideal,
  resumo_executivo,
  espectro_ideologico,
  modelo_ia
) VALUES (
  v_id,
  'Representante Popular / Defensora de Direitos',
  '["saude", "seguranca_publica", "infraestrutura", "mulher", "familia"]'::jsonb,
  '["transporte", "habitacao", "economia_local", "educacao", "empreendedorismo"]'::jsonb,
  'próximo, direto, empático',
  0.78,
  '["pouca_visibilidade_nacional", "primeiro_mandato_federal", "eleitorado_disperso_pelo_estado"]'::jsonb,
  '["crise_hidrica_sp", "seguranca_rmc", "saude_publica_indaiatuba", "crescimento_jundiai", "demanda_habitacional"]'::jsonb,
  '{
    "faixa_etaria": "25-55 anos",
    "genero": "predominantemente feminino e homens de centro",
    "renda": "classes C e B",
    "perfil": "trabalhadores, mães, pequenos empreendedores, profissionais da saúde",
    "regiao_foco": "Indaiatuba, RMC, interior SP"
  }'::jsonb,
  'Natthalia Paccola é candidata a Deputada Federal pelo Solidariedade (77) por São Paulo em 2026. Com base no interior paulista, especialmente na Região Metropolitana de Campinas e Indaiatuba, busca representar trabalhadores, famílias e profissionais da saúde. Seu perfil centro-direita a posiciona bem para capturar votos de eleitorados que apoiaram Solidariedade, Podemos, Republicanos e MDB em 2024. As principais dores da região — fila na UPA, segurança pública, infraestrutura urbana e crise hídrica — são oportunidades táticas de posicionamento. Meta eleitoral: 7.711 votos de referência, com potencial de alcançar a cota para cadeira via eleitorado difuso pelo interior SP.',
  'centro_direita',
  'radar-eleitoral-v1'
)
ON CONFLICT (campanha_id) DO UPDATE SET
  arquetipo              = EXCLUDED.arquetipo,
  temas_principais       = EXCLUDED.temas_principais,
  temas_secundarios      = EXCLUDED.temas_secundarios,
  tom_comunicacao        = EXCLUDED.tom_comunicacao,
  forca_narrativa        = EXCLUDED.forca_narrativa,
  riscos_imagem          = EXCLUDED.riscos_imagem,
  oportunidades_tematicas = EXCLUDED.oportunidades_tematicas,
  publico_ideal          = EXCLUDED.publico_ideal,
  resumo_executivo       = EXCLUDED.resumo_executivo,
  espectro_ideologico    = EXCLUDED.espectro_ideologico,
  gerado_em              = NOW();

RAISE NOTICE 'Perfil candidata inserido.';

-- ─────────────────────────────────────────────────────────
-- 3. RECOMENDAÇÕES ESTRATÉGICAS INICIAIS
-- ─────────────────────────────────────────────────────────

DELETE FROM recomendacoes WHERE campanha_id = v_id;

INSERT INTO recomendacoes (campanha_id, cd_municipio, sg_uf, tipo, titulo, conteudo, score_confianca, status) VALUES

-- Indaiatuba (cd 65110) — ALTO
(v_id, 65110, 'SP', 'territorio_prioritario',
 'Indaiatuba: território #1 — presença obrigatória',
 '{"acao_recomendada": "Programar pelo menos 2 caminhadas mensais em Indaiatuba. Focar nas regiões próximas à UPA e nas avenidas com histórico de acidentes (Av. Manoel Ruz Peres). Gravar vídeo sobre fila de espera na saúde.", "justificativa": "Score de receptividade 94/100. Base eleitoral mais forte de SP para o perfil Solidariedade/centro-direita.", "canal_recomendado": "presença_fisica,trafego_pago_local,reels"}'::jsonb,
 0.95, 'pendente'),

-- Guarulhos (64777) — ALTO
(v_id, 64777, 'SP', 'territorio_prioritario',
 'Guarulhos: 3º maior colégio eleitoral do estado — atacar com tráfego pago',
 '{"acao_recomendada": "Investir em Meta Ads geolocalizado em Guarulhos. Tema: segurança pública (taxa de criminalidade acima da média SP). Público: 30-50 anos, homens e mulheres.", "justificativa": "Score 76/100. Alta densidade eleitoral. Parceiros do Solidariedade local podem abrir portas.", "canal_recomendado": "meta_ads,google_ads"}'::jsonb,
 0.88, 'pendente'),

-- Limeira (66397) — ALTO
(v_id, 66397, 'SP', 'territorio_prioritario',
 'Limeira: alto potencial, baixa concorrência federal — campo aberto',
 '{"acao_recomendada": "Visita com agenda de saúde e infraestrutura. Parceria com lideranças locais do Solidariedade ou Podemos. Gravar material de rua.", "justificativa": "Score 86/100. Interior SP com forte presença de candidatos proxy similares em 2024.", "canal_recomendado": "presenca_fisica,whatsapp_grupos"}'::jsonb,
 0.85, 'pendente'),

-- Campinas (cd 61612) — região base
(v_id, 61612, 'SP', 'oportunidade_tematica',
 'Campinas: pauta calçadas e infraestrutura urbana — 1.331 reclamações em 2026',
 '{"acao_recomendada": "Gravar vídeo no centro de Campinas mostrando as calçadas em estado crítico. Propor PL de acessibilidade urbana. Distribuir no TikTok e Reels.", "justificativa": "Problema documentado com crescimento de 26,8% nas reclamações. Alta visibilidade e viralização potencial.", "canal_recomendado": "tiktok,reels,twitter"}'::jsonb,
 0.90, 'pendente'),

-- Crise hídrica SP — pauta estadual
(v_id, NULL, 'SP', 'oportunidade_tematica',
 'Crise hídrica SP: Cantareira em alerta — pauta estadual de alto impacto',
 '{"acao_recomendada": "Posicionar como voz da crise hídrica SP. Visitar Sistema Cantareira e Barragem Pedreira. Cobrar cronograma das obras. Enviar nota para imprensa regional.", "justificativa": "Sistema Cantareira em Faixa de Alerta desde março/2026. Afeta toda a RMC — público amplo e urgência real.", "canal_recomendado": "imprensa,youtube,instagram"}'::jsonb,
 0.87, 'pendente'),

-- Jundiaí — habitação
(v_id, 65188, 'SP', 'oportunidade_tematica',
 'Jundiaí: decreto de suspensão de empreendimentos — pauta habitação e crescimento',
 '{"acao_recomendada": "Propor audiência pública em Jundiaí sobre déficit de infraestrutura urbana. Posicionar como candidata que entende o crescimento do interior.", "justificativa": "Decreto de 11/06/2026 suspendeu novos empreendimentos por 180 dias. Tema que mobiliza proprietários, construtoras e moradores.", "canal_recomendado": "presenca_fisica,linkedin,whatsapp"}'::jsonb,
 0.82, 'pendente'),

-- Meta eleitoral
(v_id, NULL, 'SP', 'meta_eleitoral',
 'Meta: 7.711 votos base — estratégia de dispersão geográfica',
 '{"acao_recomendada": "Focar nos 20 municípios de maior receptividade. Alocar 60% do orçamento de mídia nos 5 municípios ALTO. Fazer 1 visita semanal em cada território prioritário nos últimos 60 dias de campanha.", "meta_votos": 7711, "votos_por_municipio_top5": 1542, "justificativa": "Deputado Federal SP precisa de média de 80-100k votos para cadeira. Estratégia de dispersão inteligente maximiza cada real investido.", "canal_recomendado": "todos"}'::jsonb,
 0.92, 'pendente');

RAISE NOTICE 'Recomendações inseridas: %', (SELECT COUNT(*) FROM recomendacoes WHERE campanha_id = v_id);

END;
$$;

-- Verificação final
SELECT 'campanha_territorios' as tabela, COUNT(*) as registros FROM campanha_territorios WHERE campanha_id = 'da2be10c-39b1-4f10-91cc-c6df67db32d3'
UNION ALL
SELECT 'candidato_perfil', COUNT(*) FROM candidato_perfil WHERE campanha_id = 'da2be10c-39b1-4f10-91cc-c6df67db32d3'
UNION ALL
SELECT 'recomendacoes', COUNT(*) FROM recomendacoes WHERE campanha_id = 'da2be10c-39b1-4f10-91cc-c6df67db32d3';
