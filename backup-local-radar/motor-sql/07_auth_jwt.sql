CREATE OR REPLACE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $f$
  SELECT coalesce(
    nullif(current_setting('request.jwt.claims', true), '')::jsonb,
    jsonb_build_object(
      'sub','03b69e55-f52f-4d46-8307-f7c770327407',
      'email','theobarrosfotografo@gmail.com',
      'role','authenticated'
    )
  );
$f$;
CREATE OR REPLACE FUNCTION auth.email() RETURNS text LANGUAGE sql STABLE AS $f$
  SELECT auth.jwt() ->> 'email';
$f$;