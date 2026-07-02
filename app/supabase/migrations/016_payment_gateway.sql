-- Gateway de pagamentos do Radar Eleitoral.
-- Checkout externo + webhook confirmado antes de liberar acesso.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

ALTER TABLE access_keys
  ADD COLUMN IF NOT EXISTS campaign_id UUID REFERENCES campanhas(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'admin';

CREATE TABLE IF NOT EXISTS payment_customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL,
  name TEXT,
  phone TEXT,
  provider TEXT NOT NULL DEFAULT 'asaas',
  provider_customer_id TEXT,
  raw_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (provider, provider_customer_id),
  UNIQUE (provider, email)
);

CREATE TABLE IF NOT EXISTS payment_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID REFERENCES payment_customers(id) ON DELETE SET NULL,
  email TEXT NOT NULL,
  product TEXT NOT NULL DEFAULT 'radar_eleitoral',
  plan_code TEXT NOT NULL,
  billing_type TEXT NOT NULL DEFAULT 'UNDEFINED',
  provider TEXT NOT NULL DEFAULT 'asaas',
  provider_customer_id TEXT,
  provider_payment_id TEXT,
  provider_subscription_id TEXT,
  checkout_url TEXT,
  amount_cents INTEGER NOT NULL CHECK (amount_cents >= 0),
  currency TEXT NOT NULL DEFAULT 'BRL',
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'created', 'confirmed', 'received', 'overdue', 'refunded', 'chargeback', 'cancelled', 'failed')),
  paid_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  raw_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (provider, provider_payment_id)
);

CREATE TABLE IF NOT EXISTS payment_webhook_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider TEXT NOT NULL DEFAULT 'asaas',
  event_type TEXT NOT NULL,
  provider_event_id TEXT,
  provider_payment_id TEXT,
  provider_subscription_id TEXT,
  payload JSONB NOT NULL,
  processed BOOLEAN NOT NULL DEFAULT FALSE,
  processing_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  processed_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS payment_entitlements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID REFERENCES payment_orders(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  product TEXT NOT NULL DEFAULT 'radar_eleitoral',
  plan_code TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'active', 'cancelled', 'expired')),
  access_key_id UUID REFERENCES access_keys(id) ON DELETE SET NULL,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  starts_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ends_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payment_orders_email_status
  ON payment_orders(email, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_payment_orders_provider_payment
  ON payment_orders(provider, provider_payment_id);

CREATE INDEX IF NOT EXISTS idx_payment_webhook_events_payment
  ON payment_webhook_events(provider, provider_payment_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_payment_entitlements_email_status
  ON payment_entitlements(email, status, created_at DESC);

ALTER TABLE payment_customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_customers FORCE ROW LEVEL SECURITY;
ALTER TABLE payment_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_orders FORCE ROW LEVEL SECURITY;
ALTER TABLE payment_webhook_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_webhook_events FORCE ROW LEVEL SECURITY;
ALTER TABLE payment_entitlements ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_entitlements FORCE ROW LEVEL SECURITY;

REVOKE ALL ON payment_customers, payment_orders, payment_webhook_events, payment_entitlements
  FROM anon, authenticated;

-- Escrita e leitura operacional ficam restritas ao service role via Edge Functions.
