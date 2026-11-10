-- ============================================================
-- Funcoes do RADAR 2.0 (rota isolada /radar2)
-- Expostas via PostgREST em /rpc/<nome>, entao o app chama com
-- supabase.rpc(...) exatamente como ja faz com as outras 5 RPCs.
-- Nao alteram nada do que ja existe.
-- 05/09/2026
-- ============================================================

-- 1) Resumo do candidato: total apurado, municipios e zonas alcancados
CREATE OR REPLACE FUNCTION public.fn_radar2_resumo_candidato(
  p_uf text, p_ano int, p_nr_candidato text
) RETURNS TABLE (
  total_votos bigint,
  municipios int,
  zonas int,
  secoes int,
  locais int
) LANGUAGE sql STABLE AS $$
  SELECT sum(qt_votos)::bigint,
         count(DISTINCT cd_municipio)::int,
         count(DISTINCT nr_zona)::int,
         count(DISTINCT (cd_municipio, nr_zona, nr_secao))::int,
         count(DISTINCT nm_local_votacao)::int
  FROM public.tse_votacao_secao
  WHERE ano_eleicao = p_ano
    AND sg_uf = upper(p_uf)
    AND nr_candidato = p_nr_candidato;
$$;

-- 2) Top urnas: onde o voto se concentra, por local de votacao
CREATE OR REPLACE FUNCTION public.fn_radar2_top_urnas(
  p_uf text, p_ano int, p_nr_candidato text, p_limit int DEFAULT 10
) RETURNS TABLE (
  local_votacao text,
  cd_municipio int,
  nr_zona smallint,
  votos bigint,
  secoes int,
  pct_do_total numeric
) LANGUAGE sql STABLE AS $$
  WITH base AS (
    SELECT nm_local_votacao, cd_municipio, nr_zona, nr_secao, qt_votos
    FROM public.tse_votacao_secao
    WHERE ano_eleicao = p_ano
      AND sg_uf = upper(p_uf)
      AND nr_candidato = p_nr_candidato
      AND nm_local_votacao IS NOT NULL
  ), total AS (SELECT NULLIF(sum(qt_votos),0) AS t FROM base)
  SELECT b.nm_local_votacao,
         b.cd_municipio,
         b.nr_zona,
         sum(b.qt_votos)::bigint,
         count(DISTINCT b.nr_secao)::int,
         round(100.0 * sum(b.qt_votos) / (SELECT t FROM total), 2)
  FROM base b
  GROUP BY 1,2,3
  ORDER BY 4 DESC
  LIMIT greatest(p_limit, 1);
$$;

-- 3) Pracas: distribuicao por municipio, com nome resolvido pelo IBGE
CREATE OR REPLACE FUNCTION public.fn_radar2_pracas(
  p_uf text, p_ano int, p_nr_candidato text
) RETURNS TABLE (
  cd_municipio int,
  municipio text,
  votos bigint,
  zonas int,
  pct_do_total numeric
) LANGUAGE sql STABLE AS $$
  WITH base AS (
    SELECT cd_municipio, nr_zona, qt_votos
    FROM public.tse_votacao_secao
    WHERE ano_eleicao = p_ano
      AND sg_uf = upper(p_uf)
      AND nr_candidato = p_nr_candidato
  ), total AS (SELECT NULLIF(sum(qt_votos),0) AS t FROM base)
  SELECT b.cd_municipio,
         COALESCE(m.nm_municipio, 'Municipio ' || b.cd_municipio::text),
         sum(b.qt_votos)::bigint,
         count(DISTINCT b.nr_zona)::int,
         round(100.0 * sum(b.qt_votos) / (SELECT t FROM total), 2)
  FROM base b
  LEFT JOIN public.municipios_correspondencia m ON m.cd_municipio_tse = b.cd_municipio
  GROUP BY 1,2
  ORDER BY 3 DESC;
$$;

GRANT EXECUTE ON FUNCTION
  public.fn_radar2_resumo_candidato(text,int,text),
  public.fn_radar2_top_urnas(text,int,text,int),
  public.fn_radar2_pracas(text,int,text)
TO anon, authenticated, service_role;
