-- 30b (24/09/2026): mapa mostra so conjunto que esta rodando agora (ativo e antes do termino).
-- Rollback: rollback_30_mapa_trafego_real_20260924.sql (restaura a versao anterior a 30).

\set ON_ERROR_STOP on
BEGIN;
CREATE OR REPLACE FUNCTION public.fn_radar2_midia_geo_pago(p_campanha_id uuid, p_uf character DEFAULT 'SP'::bpchar)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
WITH contas AS (
  SELECT mc.id FROM public.midia_conta mc WHERE mc.campanha_id = p_campanha_id
),
gasto AS (   -- gasto real por conjunto, últimos 7 dias (hoje parcial incluso)
  SELECT f.conta_id, f.conjunto_id_ext, sum(f.gasto) AS g7
  FROM public.midia_fato_dia f
  JOIN contas c ON c.id = f.conta_id
  WHERE f.grao = 'posicionamento' AND f.data >= current_date - 6
  GROUP BY 1, 2
  HAVING sum(f.gasto) > 0
),
conj AS (
  SELECT a.*, g.g7,
         (SELECT count(*) FROM jsonb_array_elements(COALESCE(a.alvo->'geo_locations'->'cities', '[]'::jsonb)))
       + (SELECT count(*) FROM jsonb_array_elements(COALESCE(a.alvo->'geo_locations'->'custom_locations', '[]'::jsonb))) AS n_locais
  FROM public.midia_conjunto_alvo a
  JOIN gasto g ON g.conta_id = a.conta_id AND g.conjunto_id_ext = a.conjunto_id_ext
  WHERE a.status_efetivo = 'ACTIVE' AND (a.fim IS NULL OR a.fim > now())   -- so o que esta rodando agora (30b)
),
alvo_cidade AS (
  SELECT c.conjunto_id_ext, 'cidade'::text AS tipo,
         x->>'name' AS nome_meta,
         public.fn_radar2_uf_meta(x->>'region', p_uf::text) AS uf,
         CASE WHEN x ? 'radius'
              THEN round((x->>'radius')::numeric * CASE WHEN x->>'distance_unit' = 'mile' THEN 1.609344 ELSE 1 END, 1) END AS raio_km,
         NULL::numeric AS lat, NULL::numeric AS lon
  FROM conj c, jsonb_array_elements(COALESCE(c.alvo->'geo_locations'->'cities', '[]'::jsonb)) x
),
alvo_ponto AS (
  SELECT c.conjunto_id_ext, 'ponto'::text AS tipo, NULL::text AS nome_meta, NULL::text AS uf,
         round((x->>'radius')::numeric * CASE WHEN x->>'distance_unit' = 'mile' THEN 1.609344 ELSE 1 END, 1) AS raio_km,
         (x->>'latitude')::numeric AS lat, (x->>'longitude')::numeric AS lon
  FROM conj c, jsonb_array_elements(COALESCE(c.alvo->'geo_locations'->'custom_locations', '[]'::jsonb)) x
),
locais AS (
  SELECT ac.conjunto_id_ext, ac.tipo, ac.raio_km,
         COALESCE(ib.nm_municipio, ac.nome_meta) AS municipio,
         ib.latitude AS lat, ib.longitude AS lon
  FROM alvo_cidade ac
  LEFT JOIN public.ibge_municipios ib
    ON ib.sg_uf = ac.uf AND ib.nm_municipio_norm = public.fn_radar2_norm_municipio(ac.nome_meta)
  UNION ALL
  SELECT ap.conjunto_id_ext, ap.tipo, ap.raio_km,
         'Ponto ' || to_char(ap.raio_km, 'FM990D0') || ' km perto de ' ||
           COALESCE((SELECT ib.nm_municipio FROM public.ibge_municipios ib
                     WHERE ib.latitude IS NOT NULL
                     ORDER BY (ib.latitude - ap.lat)^2 + (ib.longitude - ap.lon)^2 LIMIT 1), '?'),
         ap.lat, ap.lon
  FROM alvo_ponto ap
),
lanc AS (
  SELECT l.municipio, l.lat, l.lon, l.tipo, l.raio_km, c.conjunto_id_ext, c.g7,
         jsonb_build_object(
           'valor', round(c.g7, 2),
           'campanha', c.campanha_nome,
           'conjunto', c.conjunto_nome,
           'raioKm', l.raio_km,
           'compartilhadoCom', GREATEST(c.n_locais - 1, 0),
           'fim', c.fim,
           'observacao',
             'Campanha ' || COALESCE(c.campanha_nome, '?') || ' · conjunto ' || COALESCE(c.conjunto_nome, '?') ||
             ' · alvo: ' || CASE WHEN l.tipo = 'ponto' THEN 'raio de ' || to_char(l.raio_km, 'FM990D0') || ' km'
                                 WHEN l.raio_km IS NOT NULL THEN 'cidade + ' || to_char(l.raio_km, 'FM990D0') || ' km'
                                 ELSE 'cidade' END ||
             CASE WHEN c.n_locais > 1 THEN ' · verba do conjunto dividida com mais ' || (c.n_locais - 1) || ' local(is), sem separação por cidade no Meta' ELSE ' · conjunto exclusivo deste local' END ||
             ' · ' || CASE WHEN c.fim IS NULL THEN 'SEM data de término'
                           WHEN c.fim < now() THEN 'encerrado em ' || to_char(c.fim AT TIME ZONE 'America/Sao_Paulo', 'DD/MM HH24:MI')
                           ELSE 'roda até ' || to_char(c.fim AT TIME ZONE 'America/Sao_Paulo', 'DD/MM HH24:MI') END ||
             ' · gasto 7 dias do conjunto'
         ) AS item
  FROM locais l
  JOIN conj c ON c.conjunto_id_ext = l.conjunto_id_ext
),
por_local AS (
  SELECT municipio,
         max(lat) AS lat, max(lon) AS lon,
         sum(g7) AS total_bruto,
         array_remove(array_agg(DISTINCT raio_km), NULL) AS raios,
         jsonb_agg(item ORDER BY g7 DESC) AS lancamentos
  FROM lanc
  GROUP BY municipio
),
amplo AS (   -- estado inteiro / Brasil inteiro: não vira ponto no mapa
  SELECT CASE WHEN c.alvo->'geo_locations' ? 'countries' THEN 'nacional' ELSE 'estadual' END AS escopo,
         CASE WHEN c.alvo->'geo_locations' ? 'countries' THEN 'Brasil inteiro'
              ELSE 'Estado de ' || COALESCE((SELECT string_agg(public.fn_radar2_uf_meta(rg->>'name', p_uf::text), ', ')
                                          FROM jsonb_array_elements(c.alvo->'geo_locations'->'regions') rg), '?') || ' (inteiro)' END AS nome,
         c.g7,
         jsonb_build_object('valor', round(c.g7, 2), 'campanha', c.campanha_nome, 'conjunto', c.conjunto_nome,
                            'fim', c.fim,
                            'observacao', 'Campanha ' || COALESCE(c.campanha_nome, '?') || ' · conjunto ' || COALESCE(c.conjunto_nome, '?') ||
                                          ' · alvo amplo, sem ponto no mapa · gasto 7 dias do conjunto') AS item
  FROM conj c
  WHERE c.n_locais = 0
    AND (c.alvo->'geo_locations' ? 'regions' OR c.alvo->'geo_locations' ? 'countries')
)
SELECT COALESCE(jsonb_agg(o ORDER BY (o->>'totalBruto')::numeric DESC), '[]'::jsonb)
FROM (
  SELECT jsonb_build_object(
           'municipio', municipio,
           'coords', CASE WHEN lat IS NOT NULL THEN jsonb_build_array(lat, lon) END,
           'raiosKm', to_jsonb(raios),
           'totalBruto', round(total_bruto, 2),
           'totalBrutoNota', 'Soma do gasto de 7 dias dos conjuntos que miram este local -- conjunto com várias cidades conta inteiro em cada uma',
           'lancamentos', lancamentos,
           'semCoordenada', lat IS NULL,
           'escopo', 'local',
           'fonte', 'segmentacao_meta') AS o
  FROM por_local
  UNION ALL
  SELECT jsonb_build_object(
           'municipio', nome, 'coords', NULL, 'raiosKm', '[]'::jsonb,
           'totalBruto', round(sum(g7), 2),
           'lancamentos', jsonb_agg(item ORDER BY g7 DESC),
           'semCoordenada', false, 'escopo', escopo, 'fonte', 'segmentacao_meta')
  FROM amplo
  GROUP BY escopo, nome
) s;
$function$;
REVOKE ALL ON FUNCTION public.fn_radar2_midia_geo_pago(uuid, character) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.fn_radar2_midia_geo_pago(uuid, character) TO anon, authenticated, service_role;
COMMIT;
