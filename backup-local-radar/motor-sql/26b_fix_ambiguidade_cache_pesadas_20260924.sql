-- Hotfix de 26_cache_rpcs_pesadas_20260924.sql, mesmo dia.
--
-- Bug encontrado em teste, antes de qualquer uso real pelo painel:
-- as duas funcoes-wrapper usam RETURNS TABLE(ano ..., cargo ..., nome ..., ...)
-- / RETURNS TABLE(municipio ..., ...) -- em PL/pgSQL essas colunas de saida
-- viram variaveis implicitas com o MESMO NOME dentro do corpo da funcao.
-- Quando o caminho de cache-miss monta "ON CONFLICT (ano, cargo, nome)" /
-- "ON CONFLICT (campanha_id, municipio)", o Postgres nao consegue decidir se
-- "ano"/"municipio" ali e a coluna da TABELA de cache ou a variavel de saida
-- da funcao, e aborta com "referencia a coluna ... e ambigua".
--
-- Na pratica isso so aparece quando a chave NAO esta em cache ainda (primeira
-- chamada de uma campanha nova, ou -- como foi pego aqui -- um candidato sem
-- nenhum historico eleitoral sob esse nome, ex.: Dr. Beny Balabram e Natthalia
-- Paccola, cujo cache-hit nunca acontece porque a busca por sobrenome nao
-- encontra nada). Para esses casos a RPC quebrava (erro 500) em vez de so
-- devolver lento, uma regressao em relacao ao comportamento anterior.
--
-- Correcao padrao do Postgres para esse conflito: a diretiva
-- "#variable_conflict use_column", que manda o PL/pgSQL preferir a coluna da
-- tabela sobre a variavel de mesmo nome nos comandos SQL embutidos.
--
-- Rollback: o mesmo rollback_26_cache_rpcs_pesadas_20260924.sql ja cobre isto
-- (ele restaura as duas funcoes originais por completo).

\set ON_ERROR_STOP on
BEGIN;

CREATE OR REPLACE FUNCTION public.fn_radar2_historico_por_nome(p_uf text, p_nome text)
RETURNS TABLE(ano smallint, cargo text, nome text, numero text, partido text, votos bigint)
LANGUAGE plpgsql
VOLATILE SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
#variable_conflict use_column
BEGIN
  RETURN QUERY
  SELECT c.ano, c.cargo, c.nome, c.numero, c.partido, c.votos
  FROM public.cache_historico_por_nome c
  WHERE c.chave_uf = upper(p_uf) AND c.chave_nome = upper(unaccent_simples(p_nome))
  ORDER BY c.ano DESC;

  IF FOUND THEN
    RETURN;
  END IF;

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
#variable_conflict use_column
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

COMMIT;

NOTIFY pgrst, 'reload schema';
