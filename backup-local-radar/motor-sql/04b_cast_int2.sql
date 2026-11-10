CREATE OR REPLACE FUNCTION public.jsonb_para_int2_array(j jsonb) RETURNS smallint[]
LANGUAGE sql IMMUTABLE AS $f$
  SELECT CASE WHEN j IS NULL THEN NULL
              WHEN jsonb_typeof(j) = 'array' THEN ARRAY(SELECT (jsonb_array_elements_text(j))::smallint)
              ELSE ARRAY[(j #>> '{}')::smallint] END;
$f$;
DROP CAST IF EXISTS (jsonb AS smallint[]);
CREATE CAST (jsonb AS smallint[]) WITH FUNCTION public.jsonb_para_int2_array(jsonb) AS ASSIGNMENT;