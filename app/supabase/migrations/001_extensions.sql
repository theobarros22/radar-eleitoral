-- ============================================
-- MIGRATION 001: Extensões necessárias
-- Radar Eleitoral — Supabase
-- ============================================

-- PostGIS para queries geoespaciais
CREATE EXTENSION IF NOT EXISTS postgis;

-- pg_cron para jobs agendados
CREATE EXTENSION IF NOT EXISTS pg_cron;

-- pg_net para HTTP requests de dentro do banco
CREATE EXTENSION IF NOT EXISTS pg_net;

-- UUID v4
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
