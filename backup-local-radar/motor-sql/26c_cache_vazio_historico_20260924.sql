-- Complemento de 26_/26b_ (mesmo dia): cobre o ultimo caso que ainda ficava
-- lento -- candidato SEM nenhum historico eleitoral sob esse nome (ex.:
-- Dr. Beny Balabram, Natthalia Paccola). Como a varredura nao acha nada,
-- nunca havia linha pra guardar em cache_historico_por_nome, e a RPC
-- recalculava do zero -- varrendo tse_votacao_secao inteira -- TODA vez que
-- o painel carregava esses dois candidatos (~10s medidos, ainda mais lento
-- com o cache de disco frio depois de um reboot).
--
-- Correcao: uma segunda tabelinha so com a CHAVE (uf, nome), marcando "ja
-- verificamos, nao tem nada". O wrapper confere essa marca antes de
-- recalcular ao vivo de novo. Se um dia esse candidato passar a ter
-- historico de fato (nao deveria acontecer nesta eleicao -- TSE nao reabre
-- pleitos passados), o proximo refresh diario apaga a marca automaticamente.
--
-- Rollback: motor\sql\rollback_26_cache_rpcs_pesadas_20260924.sql (atualizado
-- para tambem derrubar esta tabela nova).

\set ON_ERROR_STOP on
BEGIN;

CREATE TABLE IF NOT EXISTS public.cache_historico_por_nome_vazio (
  chave_uf      text NOT NULL,
  chave_nome    text NOT NULL,
  atualizado_em timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (chave_uf, chave_nome)
);
COMMENT ON TABLE public.cache_historico_por_nome_vazio IS
  'Marca "ja verificado, sem historico sob esse nome" para nao repetir a varredura pesada. Ver cache_historico_por_nome.';

REVOKE ALL ON public.cache_historico_por_nome_vazio FROM anon, authenticated;
GRANT ALL ON public.cache_historico_por_nome_vazio TO service_role;

CREATE OR REPLACE FUNCTION public.fn_radar2_historico_por_nome(p_uf text, p_nome text)
RETURNS TABLE(ano smallint, cargo text, nome text, numero text, partido text, votos bigint)
LANGUAGE plpgsql
VOLATILE SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
#variable_conflict use_column
DECLARE
  v_uf   text := upper(p_uf);
  v_nome text := upper(unaccent_simples(p_nome));
BEGIN
  RETURN QUERY
  SELECT c.ano, c.cargo, c.nome, c.numero, c.partido, c.votos
  FROM public.cache_historico_por_nome c
  WHERE c.chave_uf = v_uf AND c.chave_nome = v_nome
  ORDER BY c.ano DESC;

  IF FOUND THEN
    RETURN;
  END IF;

  -- ja sabemos (checagem anterior) que este candidato nao tem historico sob
  -- esse nome: nao refaz a varredura pesada so pra confirmar de novo.
  IF EXISTS (
    SELECT 1 FROM public.cache_historico_por_nome_vazio v
    WHERE v.chave_uf = v_uf AND v.chave_nome = v_nome
  ) THEN
    RETURN;
  END IF;

  RETURN QUERY
  WITH calc AS (
    SELECT * FROM public.fn_radar2_historico_por_nome_live(p_uf, p_nome)
  ), grava AS (
    INSERT INTO public.cache_historico_por_nome
      (chave_uf, chave_nome, ano, cargo, nome, numero, partido, votos, atualizado_em)
    SELECT v_uf, v_nome, calc.ano, calc.cargo, calc.nome, calc.numero, calc.partido, calc.votos, now()
    FROM calc
    ON CONFLICT (chave_uf, chave_nome, ano, cargo, nome) DO UPDATE
      SET numero = excluded.numero, partido = excluded.partido,
          votos = excluded.votos, atualizado_em = excluded.atualizado_em
  ), marca_vazio AS (
    INSERT INTO public.cache_historico_por_nome_vazio (chave_uf, chave_nome, atualizado_em)
    SELECT v_uf, v_nome, now()
    WHERE NOT EXISTS (SELECT 1 FROM calc)
    ON CONFLICT (chave_uf, chave_nome) DO UPDATE SET atualizado_em = excluded.atualizado_em
  )
  SELECT ano, cargo, nome, numero, partido, votos FROM calc;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.fn_radar2_historico_por_nome(text, text)
  TO anon, authenticated, service_role;

-- refresh diario tambem passa a marcar/desmarcar o vazio
CREATE OR REPLACE FUNCTION public.fn_radar2_refresh_cache_pesadas()
RETURNS TABLE(item text, linhas integer, ms integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  r      record;
  t0     timestamptz;
  v_rc   integer;
  n_hist integer := 0;
  n_cruz integer := 0;
BEGIN
  t0 := clock_timestamp();
  FOR r IN
    SELECT DISTINCT sg_uf AS uf, nome_candidato AS nome
    FROM public.campanhas
    WHERE status = 'ativa' AND sg_uf IS NOT NULL AND nome_candidato IS NOT NULL
  LOOP
    DELETE FROM public.cache_historico_por_nome
      WHERE chave_uf = upper(r.uf) AND chave_nome = upper(unaccent_simples(r.nome));
    DELETE FROM public.cache_historico_por_nome_vazio
      WHERE chave_uf = upper(r.uf) AND chave_nome = upper(unaccent_simples(r.nome));
    INSERT INTO public.cache_historico_por_nome
      (chave_uf, chave_nome, ano, cargo, nome, numero, partido, votos, atualizado_em)
    SELECT upper(r.uf), upper(unaccent_simples(r.nome)),
           h.ano, h.cargo, h.nome, h.numero, h.partido, h.votos, now()
    FROM public.fn_radar2_historico_por_nome_live(r.uf, r.nome) h;
    GET DIAGNOSTICS v_rc = ROW_COUNT;
    IF v_rc = 0 THEN
      INSERT INTO public.cache_historico_por_nome_vazio (chave_uf, chave_nome, atualizado_em)
      VALUES (upper(r.uf), upper(unaccent_simples(r.nome)), now());
    END IF;
    n_hist := n_hist + v_rc;
  END LOOP;
  item := 'historico_por_nome';
  linhas := n_hist;
  ms := extract(milliseconds FROM clock_timestamp() - t0)::integer;
  RETURN NEXT;

  t0 := clock_timestamp();
  FOR r IN SELECT id FROM public.campanhas WHERE status = 'ativa' LOOP
    DELETE FROM public.cache_cruzamento_trafego_avancado WHERE campanha_id = r.id;
    INSERT INTO public.cache_cruzamento_trafego_avancado
      (campanha_id, municipio, uf, seguidores_ig, pct_audiencia_ig, eleitoras_tse_alvo,
       taxa_penetracao_pct, votos_concorrentes_nicho, principal_concorrente,
       lat_centroide, lon_centroide, raio_meta_ads_km, orcamento_recomendado,
       meta_votos, cpv_alvo, acao_trafego_recomendada, atualizado_em)
    SELECT r.id, c.municipio, c.uf, c.seguidores_ig, c.pct_audiencia_ig, c.eleitoras_tse_alvo,
           c.taxa_penetracao_pct, c.votos_concorrentes_nicho, c.principal_concorrente,
           c.lat_centroide, c.lon_centroide, c.raio_meta_ads_km, c.orcamento_recomendado,
           c.meta_votos, c.cpv_alvo, c.acao_trafego_recomendada, now()
    FROM public.fn_radar2_cruzamento_trafego_avancado_live(r.id) c;
    GET DIAGNOSTICS v_rc = ROW_COUNT;
    n_cruz := n_cruz + v_rc;
  END LOOP;
  item := 'cruzamento_trafego_avancado';
  linhas := n_cruz;
  ms := extract(milliseconds FROM clock_timestamp() - t0)::integer;
  RETURN NEXT;
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.fn_radar2_refresh_cache_pesadas() FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fn_radar2_refresh_cache_pesadas() TO service_role;

COMMIT;

NOTIFY pgrst, 'reload schema';
