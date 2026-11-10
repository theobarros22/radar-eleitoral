-- ========================================================
-- CANDIDATA: Natthalia Paccola (Deputada Federal - SP 2026)
-- Partido: Solidariedade (77 / 7711)
-- Base: Indaiatuba e Região Metropolitana de Campinas
-- ========================================================

-- 1. Inserir ou atualizar na tabela campanhas
INSERT INTO public.campanhas (
    id,
    user_id,
    nome_candidato,
    nome_urna,
    cargo,
    sg_uf,
    sg_partido,
    nr_candidato,
    orcamento,
    periodo_inicio,
    status,
    plano,
    nm_municipio,
    links_redes
) VALUES (
    'da2be10c-39b1-4f10-91cc-c6df67db32d3',
    'cae20f11-3d0e-4f10-9a5b-85385fee4357',
    'Natthalia Paccola',
    'Natthalia Paccola',
    'Deputada Federal',
    'SP',
    'SOLIDARIEDADE',
    '7711',
    300000.00,
    '2026-06-26',
    'ativa',
    'pro',
    'Indaiatuba',
    '{"instagram": [{"url": "@fasdapsicanalise", "tipo": "Pessoal", "principal": true}]}'::jsonb
) ON CONFLICT (id) DO UPDATE SET
    nome_candidato = EXCLUDED.nome_candidato,
    nome_urna = EXCLUDED.nome_urna,
    cargo = EXCLUDED.cargo,
    sg_uf = EXCLUDED.sg_uf,
    sg_partido = EXCLUDED.sg_partido,
    nr_candidato = EXCLUDED.nr_candidato,
    status = 'ativa',
    nm_municipio = EXCLUDED.nm_municipio,
    links_redes = EXCLUDED.links_redes,
    orcamento = EXCLUDED.orcamento;

-- 2. Inserir ou atualizar perfil analítico (DNA do Candidato)
INSERT INTO public.candidato_perfil (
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
    'da2be10c-39b1-4f10-91cc-c6df67db32d3',
    'Especialista / Defensora da Saúde Mental e Mulher',
    '["Saúde Mental", "Direitos da Mulher", "Educação Emocional", "Acolhimento Familiar"]'::jsonb,
    '["Desenvolvimento Regional", "Empreendedorismo Feminino", "Inovação Social"]'::jsonb,
    'Empático, técnico, acolhedor e propositivo',
    0.88,
    '["Desalinhamento entre público de tráfego pago (homens mais velhos) e público orgânico (mulheres 30-49)", "Conversão de seguidores digitais em votos geolocalizados"]'::jsonb,
    '["Campanhas focadas em mulheres 30-49 anos no interior paulista", "Expansão no eixo Indaiatuba-Campinas-Jundiaí-Sorocaba", "Mobilização de rede de psicanálise e saúde mental"]'::jsonb,
    '{"genero_dominante": "Feminino (85,1%)", "faixa_etaria_principal": "35-44 anos (32,6%)", "regioes": ["Indaiatuba", "Campinas", "Salto", "Itu", "Sorocaba", "Jundiaí", "São Paulo"]}'::jsonb,
    'Candidatura forte com enorme tração digital (@fasdapsicanalise) e base no interior paulista. O desafio tático central é a territorialização de sua audiência digital e o ajuste da segmentação de tráfego pago para foco em mulheres 30-49 anos na Região Metropolitana de Campinas e cidades vizinhas.',
    'CENTRO',
    'Gemini 2.5 Flash'
) ON CONFLICT (campanha_id) DO UPDATE SET
    arquetipo = EXCLUDED.arquetipo,
    temas_principais = EXCLUDED.temas_principais,
    temas_secundarios = EXCLUDED.temas_secundarios,
    tom_comunicacao = EXCLUDED.tom_comunicacao,
    forca_narrativa = EXCLUDED.forca_narrativa,
    riscos_imagem = EXCLUDED.riscos_imagem,
    oportunidades_tematicas = EXCLUDED.oportunidades_tematicas,
    publico_ideal = EXCLUDED.publico_ideal,
    resumo_executivo = EXCLUDED.resumo_executivo,
    espectro_ideologico = EXCLUDED.espectro_ideologico,
    gerado_em = now();

-- 3. Inserir Métricas de Social Analytics (Instagram Orgânico)
INSERT INTO public.social_analytics (
    campanha_id,
    plataforma,
    periodo_inicio,
    periodo_fim,
    alcance_total,
    impressoes,
    engajamento_total,
    taxa_engajamento,
    cliques,
    custo_total,
    cpm,
    cpc,
    ctr,
    demograficos,
    dados_brutos,
    arquivo_tipo
) VALUES (
    'da2be10c-39b1-4f10-91cc-c6df67db32d3',
    'instagram',
    '2026-04-26',
    '2026-05-23',
    2950000,
    532000,
    22944,
    0.0431,
    2,
    0.00,
    0.00,
    0.00,
    0.00,
    '{"mulheres_pct": 85.1, "homens_pct": 14.9, "faixas": {"F 35-44": 32.6, "F 45-54": 25.0, "F 25-34": 14.1, "F 55-64": 8.8}, "top_cidades": ["São Paulo 9.2%", "Rio de Janeiro 4.6%", "Belo Horizonte 2.3%", "Fortaleza 1.7%", "Campinas 1.3%"]}'::jsonb,
    '{"visitas_perfil": 1586, "novos_seguidores": 635, "posts_publicados": 171}'::jsonb,
    'outro'
);

-- 4. Inserir Métricas de Social Analytics (Meta Ads - Tráfego Pago)
INSERT INTO public.social_analytics (
    campanha_id,
    plataforma,
    periodo_inicio,
    periodo_fim,
    alcance_total,
    impressoes,
    engajamento_total,
    taxa_engajamento,
    cliques,
    custo_total,
    cpm,
    cpc,
    ctr,
    demograficos,
    dados_brutos,
    arquivo_tipo
) VALUES (
    'da2be10c-39b1-4f10-91cc-c6df67db32d3',
    'facebook',
    '2026-04-26',
    '2026-05-23',
    296000,
    402560,
    14800,
    0.0368,
    303,
    1524.73,
    5.02,
    5.03,
    0.0008,
    '{"homens_pct": 72.6, "mulheres_pct": 27.4, "faixa_dominante": "H 45-54"}'::jsonb,
    '{"anuncio_candidatura_gasto": 926.87, "anuncio_partido_gasto": 447.03, "anuncio_violencia_mulher_gasto": 3.24, "alerta": "Desalinhamento crítico entre público pago e público orgânico"}'::jsonb,
    'outro'
);
