-- Historico eleitoral POR NOME, nunca por numero.
-- O numero de urna e reaproveitado entre eleicoes: cruzar por numero
-- atribui a votacao de outra pessoa ao candidato atual. A pessoa e o nome.
-- O filtro fino (todos os nomes fortes) e feito no cliente; aqui e a
-- primeira peneira por sobrenome, para nao trazer a base inteira.
CREATE OR REPLACE FUNCTION public.fn_radar2_historico_por_nome(
  p_uf text, p_nome text
) RETURNS TABLE (ano smallint, cargo text, nome text, numero text, partido text, votos bigint)
LANGUAGE plpgsql STABLE AS $$
DECLARE
  termos text[];
  filtro text;
BEGIN
  -- pega os dois nomes mais longos: sobrenomes raros discriminam melhor
  SELECT array_agg(p ORDER BY length(p) DESC)
    INTO termos
  FROM unnest(string_to_array(upper(unaccent_simples(p_nome)), ' ')) AS p
  WHERE length(p) > 3
    AND p NOT IN ('DOS','DAS','JUNIOR','FILHO','NETO','SOBRINHO');

  IF termos IS NULL OR array_length(termos, 1) = 0 THEN RETURN; END IF;
  filtro := '%' || termos[1] || '%';

  RETURN QUERY
  SELECT v.ano_eleicao, v.ds_cargo, max(v.nm_candidato), max(v.nr_candidato),
         max(v.sg_partido), sum(v.qt_votos)::bigint
  FROM public.tse_votacao_secao v
  WHERE v.sg_uf = upper(p_uf)
    AND upper(unaccent_simples(v.nm_candidato)) LIKE filtro
  GROUP BY v.ano_eleicao, v.ds_cargo, v.nm_candidato
  ORDER BY 1 DESC;
END $$;

-- remove acento sem depender da extensao unaccent
CREATE OR REPLACE FUNCTION public.unaccent_simples(t text)
RETURNS text LANGUAGE sql IMMUTABLE AS $$
  SELECT translate($1,
    'áàâãäéèêëíìîïóòôõöúùûüçÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇ',
    'aaaaaeeeeiiiiooooouuuucAAAAAEEEEIIIIOOOOOUUUUC');
$$;

GRANT EXECUTE ON FUNCTION public.fn_radar2_historico_por_nome(text,text),
                          public.unaccent_simples(text)
TO anon, authenticated, service_role;
