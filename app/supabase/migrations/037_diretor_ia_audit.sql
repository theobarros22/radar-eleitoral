-- ============================================================
-- MIGRATION 037: trilha auditavel do Diretor IA
-- ============================================================

CREATE TABLE IF NOT EXISTS diretor_ia_queries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campanha_id UUID NOT NULL REFERENCES campanhas(id) ON DELETE CASCADE,
  user_id UUID,
  user_message TEXT NOT NULL,
  primary_intent TEXT NOT NULL,
  secondary_intents JSONB NOT NULL DEFAULT '[]'::jsonb,
  geography JSONB NOT NULL DEFAULT '{}'::jsonb,
  answer_mode TEXT NOT NULL,
  query_hash TEXT UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS diretor_ia_query_sources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  query_id UUID NOT NULL REFERENCES diretor_ia_queries(id) ON DELETE CASCADE,
  source_type TEXT NOT NULL,
  source_name TEXT NOT NULL,
  coverage_status TEXT NOT NULL,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS diretor_ia_responses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  query_id UUID NOT NULL REFERENCES diretor_ia_queries(id) ON DELETE CASCADE,
  executor_key TEXT NOT NULL,
  response_markdown TEXT NOT NULL,
  structured_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS diretor_ia_queries_campanha_idx
  ON diretor_ia_queries(campanha_id, created_at DESC);

CREATE INDEX IF NOT EXISTS diretor_ia_queries_hash_idx
  ON diretor_ia_queries(query_hash);

CREATE INDEX IF NOT EXISTS diretor_ia_sources_query_idx
  ON diretor_ia_query_sources(query_id);

CREATE INDEX IF NOT EXISTS diretor_ia_responses_query_idx
  ON diretor_ia_responses(query_id);

ALTER TABLE diretor_ia_queries ENABLE ROW LEVEL SECURITY;
ALTER TABLE diretor_ia_query_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE diretor_ia_responses ENABLE ROW LEVEL SECURITY;

CREATE POLICY "diretor_ia_queries_read_own"
  ON diretor_ia_queries FOR SELECT
  USING (
    campanha_id IN (
      SELECT id FROM campanhas WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "diretor_ia_queries_insert_own"
  ON diretor_ia_queries FOR INSERT
  WITH CHECK (
    campanha_id IN (
      SELECT id FROM campanhas WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "diretor_ia_query_sources_read_own"
  ON diretor_ia_query_sources FOR SELECT
  USING (
    query_id IN (
      SELECT q.id
      FROM diretor_ia_queries q
      JOIN campanhas c ON c.id = q.campanha_id
      WHERE c.user_id = auth.uid()
    )
  );

CREATE POLICY "diretor_ia_query_sources_insert_own"
  ON diretor_ia_query_sources FOR INSERT
  WITH CHECK (
    query_id IN (
      SELECT q.id
      FROM diretor_ia_queries q
      JOIN campanhas c ON c.id = q.campanha_id
      WHERE c.user_id = auth.uid()
    )
  );

CREATE POLICY "diretor_ia_responses_read_own"
  ON diretor_ia_responses FOR SELECT
  USING (
    query_id IN (
      SELECT q.id
      FROM diretor_ia_queries q
      JOIN campanhas c ON c.id = q.campanha_id
      WHERE c.user_id = auth.uid()
    )
  );

CREATE POLICY "diretor_ia_responses_insert_own"
  ON diretor_ia_responses FOR INSERT
  WITH CHECK (
    query_id IN (
      SELECT q.id
      FROM diretor_ia_queries q
      JOIN campanhas c ON c.id = q.campanha_id
      WHERE c.user_id = auth.uid()
    )
  );

NOTIFY pgrst, 'reload schema';
