-- Task de melhorias (2026-09-24), item D "cache das consultas pesadas".
-- Duas RPCs viravam gargalo no carregamento de cada candidato:
--   fn_radar2_historico_por_nome            ~7-10s  (varre tse_votacao_secao inteira)
--   fn_radar2_cruzamento_trafego_avancado   ~7-10s  (cruza TSE + Instagram + geo por municipio)
-- Medido em C:\RadarEleitoral\operacao\tempo_rpcs.js antes desta mudanca:
--   Sargento Martins total 22.5s | Dr. Beny Balabram 10.1s | Natthalia 17.4s
--
-- Estrategia: as duas funcoes originais viram "_live" (renomeadas, mantendo o
-- corpo intacto) e deixam de ser chamadas diretamente pelo PostgREST. No lugar
-- delas, uma funcao-wrapper de mesmo nome/assinatura le de uma tabela de cache;
-- se a chave nao estiver em cache (ainda nao rodou o refresh, ou campanha nova),
-- ela cai para a versao "_live", devolve a resposta na hora E grava em cache
-- para a proxima chamada (write-through). O painel nao muda uma linha de codigo:
-- continua chamando o mesmo endpoint /rpc/<nome>, so fica mais rapido.
--
-- O cache e recalculado 2x/dia por fn_radar2_refresh_cache_pesadas(), chamada
-- ao final de C:\RadarEleitoral\modulo_midia\coleta_diaria.ps1 (07:00 e 19:00),
-- logo depois da coleta -- assim o cache reflete sempre a coleta mais recente.
--
-- Sem mudanca de layout. Sem soma/heranca de votos entre candidatos: a funcao
-- _live por tras do cache e byte-a-byte a mesma que ja existia (nome, nao
-- numero, como fonte de cruzamento -- ver 13_historico_por_nome.sql).
--
-- Rollback: motor\sql\rollback_26_cache_rpcs_pesadas_20260924.sql

\set ON_ERROR_STOP on
BEGIN;

-- 1) Tabelas de cache -------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.cache_historico_por_nome (
  chave_uf      text NOT NULL,
  chave_nome    text NOT NULL,
  ano           smallint NOT NULL,
  cargo         text NOT NULL,
  nome          text NOT NULL,
  numero        text,
  partido       text,
  votos         bigint,
  atualizado_em timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (chave_uf, chave_nome, ano, cargo, nome)
);
COMMENT ON TABLE public.cache_historico_por_nome IS
  'Cache write-through de fn_radar2_historico_por_nome_live. Repovoada por fn_radar2_refresh_cache_pesadas().';

CREATE TABLE IF NOT EXISTS public.cache_cruzamento_trafego_avancado (
  campanha_id               uuid NOT NULL,
  municipio                 text NOT NULL,
  uf                        text,
  seguidores_ig             integer,
  pct_audiencia_ig          numeric,
  eleitoras_tse_alvo        bigint,
  taxa_penetracao_pct       numeric,
  votos_concorrentes_nicho  integer,
  principal_concorrente     text,
  lat_centroide             numeric,
  lon_centroide             numeric,
  raio_meta_ads_km          numeric,
  orcamento_recomendado     numeric,
  meta_votos                integer,
  cpv_alvo                  numeric,
  acao_trafego_recomendada  text,
  atualizado_em             timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (campanha_id, municipio)
);
COMMENT ON TABLE public.cache_cruzamento_trafego_avancado IS
  'Cache write-through de fn_radar2_cruzamento_trafego_avancado_live. Repovoada por fn_radar2_refresh_cache_pesadas().';

-- Cache e tabela interna de leitura -> nao expor via REST.
REVOKE ALL ON public.cache_historico_por_nome FROM anon, authenticated;
REVOKE ALL ON public.cache_cruzamento_trafego_avancado FROM anon, authenticated;
GRANT ALL ON public.cache_historico_por_nome TO service_role;
GRANT ALL ON public.cache_cruzamento_trafego_avancado TO service_role;

-- 2) Renomeia as originais para "_live" (mesmo corpo, viram o motor de calculo) --

ALTER FUNCTION public.fn_radar2_historico_por_nome(text, text)
  RENAME TO fn_radar2_historico_por_nome_live;
ALTER FUNCTION public.fn_radar2_cruzamento_trafego_avancado(uuid)
  RENAME TO fn_radar2_cruzamento_trafego_avancado_live;

-- fecha o acesso direto anon/authenticated as versoes "_live": elas continuam
-- existindo e utilizaveis (pelo wrapper e pelo refresh, que rodam como dono),
-- mas nao devem virar um segundo endpoint publico que sempre recalcula na hora.
REVOKE EXECUTE ON FUNCTION public.fn_radar2_historico_por_nome_live(text, text)
  FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.fn_radar2_cruzamento_trafego_avancado_live(uuid)
  FROM anon, authenticated;

-- 3) Wrappers com o nome/assinatura originais --------------------------------

CREATE OR REPLACE FUNCTION public.fn_radar2_historico_por_nome(p_uf text, p_nome text)
RETURNS TABLE(ano smallint, cargo text, nome text, numero text, partido text, votos bigint)
LANGUAGE plpgsql
VOLATILE SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  RETURN QUERY
  SELECT c.ano, c.cargo, c.nome, c.numero, c.partido, c.votos
  FROM public.cache_historico_por_nome c
  WHERE c.chave_uf = upper(p_uf) AND c.chave_nome = upper(unaccent_simples(p_nome))
  ORDER BY c.ano DESC;

  IF FOUND THEN
    RETURN;
  END IF;

  -- cache-miss (candidato novo ou ainda nao passou pelo refresh): calcula ao
  -- vivo, devolve agora e grava para a proxima chamada ja vir rapida.
  RETURN QUERY
  WITH calc AS (
    SELECT * FROM public.fn_radar2_historico_por_nome_live(p_uf, p_nome)
  ), grava AS (
    INSERT INTO public.cache_historico_por_nome
      (chave_uf, chave_nome, ano, cargo, nome, numero, partido, votos, atualizado_em)
    SELECT upper(p_uf), upper(unaccent_simples(p_nome)),
           calc.ano, calc.cargo, calc.nome, calc.numero, calc.partido, calc.votos, now()
    FROM calc
    ON CONFLICT (chave_uf, chave_nome, ano, cargo, nome) DO UPDATE
      SET numero = excluded.numero, partido = excluded.partido,
          votos = excluded.votos, atualizado_em = excluded.atualizado_em
  )
  SELECT ano, cargo, nome, numero, partido, votos FROM calc;
END;
$function$;

CREATE OR REPLACE FUNCTION public.fn_radar2_cruzamento_trafego_avancado(p_campanha_id uuid)
RETURNS TABLE(municipio text, uf text, seguidores_ig integer, pct_audiencia_ig numeric,
  eleitoras_tse_alvo bigint, taxa_penetracao_pct numeric, votos_concorrentes_nicho integer,
  principal_concorrente text, lat_centroide numeric, lon_centroide numeric,
  raio_meta_ads_km numeric, orcamento_recomendado numeric, meta_votos integer,
  cpv_alvo numeric, acao_trafego_recomendada text)
LANGUAGE plpgsql
VOLATILE SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  RETURN QUERY
  SELECT c.municipio, c.uf, c.seguidores_ig, c.pct_audiencia_ig, c.eleitoras_tse_alvo,
         c.taxa_penetracao_pct, c.votos_concorrentes_nicho, c.principal_concorrente,
         c.lat_centroide, c.lon_centroide, c.raio_meta_ads_km, c.orcamento_recomendado,
         c.meta_votos, c.cpv_alvo, c.acao_trafego_recomendada
  FROM public.cache_cruzamento_trafego_avancado c
  WHERE c.campanha_id = p_campanha_id
  ORDER BY c.orcamento_recomendado DESC NULLS LAST;

  IF FOUND THEN
    RETURN;
  END IF;

  RETURN QUERY
  WITH calc AS (
    SELECT * FROM public.fn_radar2_cruzamento_trafego_avancado_live(p_campanha_id)
  ), grava AS (
    INSERT INTO public.cache_cruzamento_trafego_avancado
      (campanha_id, municipio, uf, seguidores_ig, pct_audiencia_ig, eleitoras_tse_alvo,
       taxa_penetracao_pct, votos_concorrentes_nicho, principal_concorrente,
       lat_centroide, lon_centroide, raio_meta_ads_km, orcamento_recomendado,
       meta_votos, cpv_alvo, acao_trafego_recomendada, atualizado_em)
    SELECT p_campanha_id, calc.municipio, calc.uf, calc.seguidores_ig, calc.pct_audiencia_ig,
           calc.eleitoras_tse_alvo, calc.taxa_penetracao_pct, calc.votos_concorrentes_nicho,
           calc.principal_concorrente, calc.lat_centroide, calc.lon_centroide,
           calc.raio_meta_ads_km, calc.orcamento_recomendado, calc.meta_votos,
           calc.cpv_alvo, calc.acao_trafego_recomendada, now()
    FROM calc
    ON CONFLICT (campanha_id, municipio) DO UPDATE SET
      uf = excluded.uf, seguidores_ig = excluded.seguidores_ig,
      pct_audiencia_ig = excluded.pct_audiencia_ig, eleitoras_tse_alvo = excluded.eleitoras_tse_alvo,
      taxa_penetracao_pct = excluded.taxa_penetracao_pct,
      votos_concorrentes_nicho = excluded.votos_concorrentes_nicho,
      principal_concorrente = excluded.principal_concorrente,
      lat_centroide = excluded.lat_centroide, lon_centroide = excluded.lon_centroide,
      raio_meta_ads_km = excluded.raio_meta_ads_km,
      orcamento_recomendado = excluded.orcamento_recomendado, meta_votos = excluded.meta_votos,
      cpv_alvo = excluded.cpv_alvo, acao_trafego_recomendada = excluded.acao_trafego_recomendada,
      atualizado_em = excluded.atualizado_em
  )
  SELECT municipio, uf, seguidores_ig, pct_audiencia_ig, eleitoras_tse_alvo,
         taxa_penetracao_pct, votos_concorrentes_nicho, principal_concorrente,
         lat_centroide, lon_centroide, raio_meta_ads_km, orcamento_recomendado,
         meta_votos, cpv_alvo, acao_trafego_recomendada
  FROM calc;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.fn_radar2_historico_por_nome(text, text)
  TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.fn_radar2_cruzamento_trafego_avancado(uuid)
  TO anon, authenticated, service_role;

-- 4) Funcao de repovoamento, chamada pelo coletor diario ---------------------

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
  -- IMPORTANTE: o painel chama fn_radar2_historico_por_nome com p_nome =
  -- camp.nome, que vem de fn_radar2_campanhas().nome = nome_candidato (nome
  -- legal completo) -- NUNCA nome_urna, mesmo quando existe. A chave do cache
  -- tem que usar exatamente o mesmo valor, senao o refresh precalcula uma
  -- chave que a tela nunca pede e o cache-hit nunca acontece.
  FOR r IN
    SELECT DISTINCT sg_uf AS uf, nome_candidato AS nome
    FROM public.campanhas
    WHERE status = 'ativa' AND sg_uf IS NOT NULL AND nome_candidato IS NOT NULL
  LOOP
    DELETE FROM public.cache_historico_por_nome
      WHERE chave_uf = upper(r.uf) AND chave_nome = upper(unaccent_simples(r.nome));
    INSERT INTO public.cache_historico_por_nome
      (chave_uf, chave_nome, ano, cargo, nome, numero, partido, votos, atualizado_em)
    SELECT upper(r.uf), upper(unaccent_simples(r.nome)),
           h.ano, h.cargo, h.nome, h.numero, h.partido, h.votos, now()
    FROM public.fn_radar2_historico_por_nome_live(r.uf, r.nome) h;
    GET DIAGNOSTICS v_rc = ROW_COUNT;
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

-- so o coletor (que roda como postgres/service_role) precisa chamar isso.
REVOKE EXECUTE ON FUNCTION public.fn_radar2_refresh_cache_pesadas() FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fn_radar2_refresh_cache_pesadas() TO service_role;

COMMIT;

NOTIFY pgrst, 'reload schema';
