CREATE SCHEMA IF NOT EXISTS auth;
CREATE TABLE IF NOT EXISTS auth.users (
  id uuid PRIMARY KEY,
  email text,
  created_at timestamptz DEFAULT now()
);
INSERT INTO auth.users (id, email) VALUES
  ('ce32b3d1-4a51-4a42-971e-4fc855409ade','admin@sinalverde.ia.br'),
  ('03b69e55-f52f-4d46-8307-f7c770327407','theobarrosfotografo@gmail.com'),
  ('78edf169-1b7d-4697-b9a7-4bb2b0d6c3f4','listendusty@gmail.com'),
  ('9e9ad5ea-9baa-4863-8cbe-f70126e1e19b','contato@sinalverde.ia.br'),
  ('2773e783-1bef-4260-ac54-60b62486eaa6','biltamaspo@necub.com'),
  ('61549b8c-f928-4e0c-ac93-c7dd090a957a','teste@radareleitoral.dev'),
  ('e7d3749e-58a1-4917-967d-5c75f5ef25d5','thionebarros@gmail.com'),
  ('cae20f11-3d0e-4f10-9a5b-85385fee4357','natthaliapaccola2026@gmail.com'),
  ('2f1b0fc2-f453-4c7b-aa2a-fee6308fe3de','catarino_alexandre@yahoo.com'),
  ('aa61c856-20be-4cf5-be2e-abac2e431ef4','teste.radar@theobarros.dev')
ON CONFLICT (id) DO NOTHING;
CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid AS $$
  SELECT '03b69e55-f52f-4d46-8307-f7c770327407'::uuid;
$$ LANGUAGE sql STABLE;
CREATE OR REPLACE FUNCTION auth.role() RETURNS text AS $$
  SELECT 'service_role'::text;
$$ LANGUAGE sql STABLE;
