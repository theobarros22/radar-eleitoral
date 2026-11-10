-- Funcoes extras do RADAR 2.0 desktop.

-- Historico eleitoral do numero, por ano e cargo
CREATE OR REPLACE FUNCTION public.fn_radar2_historico(
  p_uf text, p_nr_candidato text
) RETURNS TABLE (ano smallint, cargo text, nome text, partido text, votos bigint)
LANGUAGE sql STABLE AS $$
  SELECT ano_eleicao, ds_cargo, max(nm_candidato), max(sg_partido), sum(qt_votos)::bigint
  FROM public.tse_votacao_secao
  WHERE sg_uf = upper(p_uf) AND nr_candidato = p_nr_candidato
  GROUP BY 1,2
  ORDER BY 1 DESC;
$$;

-- Campanhas disponiveis para o seletor do programa
CREATE OR REPLACE FUNCTION public.fn_radar2_campanhas()
RETURNS TABLE (id uuid, nome text, nome_urna text, numero text, cargo text, uf text, partido text, status text)
LANGUAGE sql STABLE AS $$
  SELECT id, nome_candidato, nome_urna, nr_candidato, cargo, sg_uf, sg_partido, status
  FROM public.campanhas
  ORDER BY (status = 'ativa') DESC, nome_candidato;
$$;

GRANT EXECUTE ON FUNCTION
  public.fn_radar2_historico(text,text),
  public.fn_radar2_campanhas()
TO anon, authenticated, service_role;
