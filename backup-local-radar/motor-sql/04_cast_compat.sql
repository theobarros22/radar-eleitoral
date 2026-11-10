CREATE OR REPLACE FUNCTION public.jsonb_para_text_array(j jsonb) RETURNS text[]
LANGUAGE sql IMMUTABLE AS $f$
  SELECT CASE WHEN j IS NULL THEN NULL
              WHEN jsonb_typeof(j) = 'array' THEN ARRAY(SELECT jsonb_array_elements_text(j))
              ELSE ARRAY[j #>> '{}'] END;
$f$;
DROP CAST IF EXISTS (jsonb AS text[]);
CREATE CAST (jsonb AS text[]) WITH FUNCTION public.jsonb_para_text_array(jsonb) AS ASSIGNMENT;