-- ============================================================================
-- FIGURA ERP — Super Admin HQ Schema Sync (2026-12-09)
-- Garantiza idempotentemente la existencia de public.organizations.require_mfa
-- para compatibilidad total con middleware, RLS AAL2 y SaaS HQ.
-- 100% Idempotente y No-Destructiva.
-- ============================================================================

ALTER TABLE public.organizations
  ADD COLUMN IF NOT EXISTS require_mfa BOOLEAN NOT NULL DEFAULT false;
