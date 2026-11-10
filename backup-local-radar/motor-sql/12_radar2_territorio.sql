-- ============================================================
-- RADAR 2.0 — INTELIGENCIA TERRITORIAL
--
-- Principio: a eleicao de 2026 e a eleicao de 2026. O candidato e
-- de 2026. A base historica NAO e usada para atribuir voto passado
-- ao candidato atual (numero de urna e reaproveitado entre pleitos:
-- o 7744 em 2022 era de outra pessoa). A base historica serve para
-- CONSULTA e CRUZAMENTO estatistico do territorio.
--
-- O que estas funcoes entregam: onde estao os eleitores, como e o
-- perfil deles, e onde ficam os colegios — nao "quantos votos ele teve".
-- ============================================================

-- 1) Pracas por tamanho de eleitorado (nao por voto do candidato)
CREATE OR REPLACE FUNCTION public.fn_radar2_pracas_eleitorado(
  p_uf text, p_ano int DEFAULT 2024
) RETURNS TABLE (
  cd_municipio int, municipio text, eleitores bigint, zonas int,
  locais int, secoes bigint, pct_uf numeric, latitude double precision, longitude double precision
) LANGUAGE sql STABLE AS $$
  WITH el AS (
    SELECT cd_municipio, sum(qt_eleitores)::bigint AS eleitores, count(DISTINCT nr_zona)::int AS zonas
    FROM public.tse_perfil_eleitorado
    WHERE sg_uf = upper(p_uf) AND ano_eleicao = p_ano
    GROUP BY 1
  ), lv AS (
    SELECT cd_municipio,
           max(nm_municipio) AS municipio,
           count(DISTINCT nm_local)::int AS locais,
           sum(qtd_secoes)::bigint AS secoes,
           avg(latitude) AS lat, avg(longitude) AS lon
    FROM public.tse_locais_votacao
    WHERE sg_uf = upper(p_uf) AND latitude IS NOT NULL
    GROUP BY 1
  ), tot AS (SELECT NULLIF(sum(eleitores),0) AS t FROM el)
  SELECT el.cd_municipio,
         COALESCE(lv.municipio, mc.nm_municipio, 'Municipio ' || el.cd_municipio::text),
         el.eleitores, el.zonas,
         COALESCE(lv.locais, 0), COALESCE(lv.secoes, 0),
         round(100.0 * el.eleitores / (SELECT t FROM tot), 2),
         lv.lat, lv.lon
  FROM el
  LEFT JOIN lv ON lv.cd_municipio = el.cd_municipio
  LEFT JOIN public.municipios_correspondencia mc ON mc.cd_municipio_tse = el.cd_municipio
  ORDER BY el.eleitores DESC;
$$;

-- 2) Maiores colegios eleitorais: onde a densidade de eleitor esta
CREATE OR REPLACE FUNCTION public.fn_radar2_maiores_locais(
  p_uf text, p_cd_municipio int DEFAULT NULL, p_limit int DEFAULT 12
) RETURNS TABLE (
  local_votacao text, municipio text, bairro text, nr_zona smallint,
  secoes bigint, endereco text, latitude double precision, longitude double precision
) LANGUAGE sql STABLE AS $$
  SELECT nm_local, max(nm_municipio), max(nm_bairro), min(nr_zona),
         sum(qtd_secoes)::bigint, max(ds_endereco),
         avg(latitude), avg(longitude)
  FROM public.tse_locais_votacao
  WHERE sg_uf = upper(p_uf)
    AND (p_cd_municipio IS NULL OR cd_municipio = p_cd_municipio)
    AND latitude IS NOT NULL
  GROUP BY nm_local, cd_municipio
  ORDER BY 5 DESC
  LIMIT greatest(p_limit, 1);
$$;

-- 3) Perfil demografico da praca — insumo de segmentacao de campanha
CREATE OR REPLACE FUNCTION public.fn_radar2_perfil_praca(
  p_uf text, p_cd_municipio int DEFAULT NULL, p_ano int DEFAULT 2024
) RETURNS TABLE (dimensao text, categoria text, eleitores bigint, pct numeric)
LANGUAGE sql STABLE AS $$
  WITH base AS (
    SELECT ds_faixa_etaria, ds_genero, ds_grau_escolaridade, qt_eleitores
    FROM public.tse_perfil_eleitorado
    WHERE sg_uf = upper(p_uf) AND ano_eleicao = p_ano
      AND (p_cd_municipio IS NULL OR cd_municipio = p_cd_municipio)
  ), tot AS (SELECT NULLIF(sum(qt_eleitores),0) AS t FROM base)
  SELECT 'faixa_etaria', ds_faixa_etaria, sum(qt_eleitores)::bigint,
         round(100.0*sum(qt_eleitores)/(SELECT t FROM tot),2)
  FROM base GROUP BY 2
  UNION ALL
  SELECT 'genero', ds_genero, sum(qt_eleitores)::bigint,
         round(100.0*sum(qt_eleitores)/(SELECT t FROM tot),2)
  FROM base GROUP BY 2
  UNION ALL
  SELECT 'escolaridade', ds_grau_escolaridade, sum(qt_eleitores)::bigint,
         round(100.0*sum(qt_eleitores)/(SELECT t FROM tot),2)
  FROM base GROUP BY 2
  ORDER BY 1, 3 DESC;
$$;

-- 4) Comparecimento e abstencao por municipio — onde o voto escapa
CREATE OR REPLACE FUNCTION public.fn_radar2_comparecimento(
  p_uf text, p_ano int DEFAULT 2022
) RETURNS TABLE (
  cd_municipio int, municipio text, aptos bigint, compareceram bigint,
  abstencoes bigint, pct_abstencao numeric
) LANGUAGE sql STABLE AS $$
  SELECT cd_municipio, max(nm_municipio),
         sum(qt_aptos)::bigint, sum(qt_comparecimento)::bigint, sum(qt_abstencoes)::bigint,
         round(100.0*sum(qt_abstencoes)/NULLIF(sum(qt_aptos),0), 2)
  FROM public.tse_comparecimento_zona
  WHERE sg_uf = upper(p_uf) AND ano_eleicao = p_ano
  GROUP BY 1 ORDER BY 3 DESC;
$$;

-- 5) Candidaturas 2026 registradas — a eleicao corrente, fonte propria
CREATE OR REPLACE FUNCTION public.fn_radar2_candidatos_2026(
  p_uf text, p_cargo text DEFAULT NULL, p_busca text DEFAULT NULL, p_limit int DEFAULT 50
) RETURNS TABLE (
  sq_candidato bigint, nome text, nome_urna text, numero text,
  cargo text, partido text, situacao text
) LANGUAGE sql STABLE AS $$
  SELECT sq_candidato, nm_candidato, nm_urna_candidato, nr_candidato,
         ds_cargo, sg_partido, ds_situacao_candidatura
  FROM public.tse_candidatos_2026
  WHERE sg_uf = upper(p_uf)
    AND (p_cargo IS NULL OR ds_cargo ILIKE '%'||p_cargo||'%')
    AND (p_busca IS NULL OR nm_urna_candidato ILIKE '%'||p_busca||'%'
         OR nm_candidato ILIKE '%'||p_busca||'%' OR nr_candidato = p_busca)
  ORDER BY nm_urna_candidato
  LIMIT greatest(p_limit,1);
$$;

GRANT EXECUTE ON FUNCTION
  public.fn_radar2_pracas_eleitorado(text,int),
  public.fn_radar2_maiores_locais(text,int,int),
  public.fn_radar2_perfil_praca(text,int,int),
  public.fn_radar2_comparecimento(text,int),
  public.fn_radar2_candidatos_2026(text,text,text,int)
TO anon, authenticated, service_role;
